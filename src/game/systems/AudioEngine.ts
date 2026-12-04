import { compileScore, firstEventAt, ScoreSynth, type TrackData } from '../audio/synth';
export type { NoteData, TrackData } from '../audio/synth';

type EffectNote = [start: number, frequency: number, seconds: number, wave: OscillatorType, volume: number];
const arpeggio = (pitches: number[], step: number, length: number): EffectNote[] =>
  pitches.map((pitch, i) => [i * step, pitch, length, 'square', .32]);
const EFFECTS: Record<string, EffectNote[]> = {
  jump: [[0, 200, .08, 'square', .27], [.04, 400, .08, 'square', .27]],
  shoot: [[0, 800, .05, 'sawtooth', .32], [.03, 600, .05, 'sawtooth', .32]],
  collect: [[0, 523, .08, 'square', .28], [.06, 659, .08, 'square', .28], [.12, 784, .10, 'square', .32]],
  hit: [[0, 150, .15, 'sawtooth', .36], [0, 100, .20, 'square', .28]],
  death: [[0, 400, .15, 'square', .32], [.15, 300, .15, 'square', .32], [.30, 200, .15, 'square', .28], [.45, 100, .30, 'square', .25]],
  powerup: arpeggio([523, 659, 784, 1047], .08, .10),
  powerdown: arpeggio([784, 659, 523, 392], .08, .10),
  boss: [[0, 100, .30, 'sawtooth', .34], [.20, 80, .40, 'sawtooth', .30]],
  victory: arpeggio([523, 659, 784, 1047, 784, 1047, 1319], .10, .15),
  checkpoint: [[0, 523, .13, 'triangle', .39], [.08, 784, .18, 'triangle', .39]],
};

type Score = ReturnType<typeof compileScore>;
type Playback = {
  track: TrackData;
  score: Score;
  volume: number;
  origin: number;
  rendered: number;
  elapsed: number;
  bus?: GainNode;
  channels: AudioNode[];
  voices: Set<AudioScheduledSourceNode>;
};
const LOOK_AHEAD = .125;
const MASTER_VOLUME = .54;
const PANS = [-.08, .24, 0, -.30, .04, .19];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private synth: ScoreSynth | null = null;
  private muted = false;
  private paused = false;
  private timer: number | undefined;
  private playback: Playback | null = null;
  private cued: { track: TrackData; at: number } | null = null;
  private compiled = new WeakMap<TrackData, Score>();
  private effects = new Set<AudioScheduledSourceNode>();

  get unlocked(): boolean { return this.ctx?.state === 'running'; }

  init(): void {
    if (this.ctx) return;
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      const ctx = new Audio();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.master.connect(ctx.destination);
      this.synth = new ScoreSynth(ctx);
      // A scene may be entered using a key, a touch, or a saved-game deep link.
      // A blocked first attempt stays queued until the browser grants audio.
      const unlock = () => {
        if (ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) void ctx.resume().catch(() => {});
      };
      for (const event of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(event, unlock, { capture: true, passive: true });
      ctx.addEventListener('statechange', () => this.syncTransport());
      document.addEventListener('visibilitychange', () => this.syncTransport());
      if (navigator.userActivation?.hasBeenActive) unlock();
    } catch { /* Audio is optional when a browser has no output device. */ }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, this.ctx.currentTime, .008);
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playSFX(name: string): void {
    this.playEffect(EFFECTS[name] ?? []);
  }

  playNote(freq: number, seconds: number, wave: OscillatorType = 'square', volume = .4): void {
    if (freq > 0 && seconds > 0 && volume > 0) this.playEffect([[0, freq, seconds, wave, volume]]);
  }

  private playEffect(notes: EffectNote[]): void {
    this.init();
    if (!this.ctx || !this.synth || !this.master || this.muted || document.hidden || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (const [delay, freq, length, type, volume] of notes) {
      const voice = this.synth.play({ freq, duration: length, type, volume, instrument: 'pluck' },
        now + delay, length, this.master, ended => this.effects.delete(ended));
      this.effects.add(voice);
    }
  }

  private makePlayback(track: TrackData, volume = 1): Playback {
    let score = this.compiled.get(track);
    if (!score) {
      score = compileScore(track);
      this.compiled.set(track, score);
    }
    return { track, score, volume, origin: 0, rendered: 0, elapsed: 0, channels: [], voices: new Set() };
  }

  playTrack(track: TrackData, options: { volume?: number; followWith?: TrackData } = {}): void {
    this.init();
    this.stopTrack();
    this.playback = this.makePlayback(track, options.volume);
    if (options.followWith) this.cued = { track: options.followWith, at: this.playback.score.length };
    this.syncTransport();
  }

  /** The next downbeat carries straight into a new arrangement at the same pulse. */
  cueTrack(track: TrackData): void {
    const cur = this.playback;
    if (!cur?.bus || !this.ctx) { this.playTrack(track); return; }
    if (cur.track === track || this.cued?.track === track) return;
    const beat = 60 / cur.track.bpm;
    this.cued = { track, at: Math.ceil(Math.max(cur.rendered, this.ctx.currentTime - cur.origin + .025) / beat) * beat };
  }

  pauseTrack(): void { this.paused = true; this.syncTransport(); }
  resumeTrack(): void { this.paused = false; this.syncTransport(); }

  private startVoices(state: Playback, when: number): void {
    const ctx = this.ctx!;
    state.origin = when - state.elapsed;
    state.rendered = state.elapsed;
    const bus = ctx.createGain();
    bus.gain.value = state.volume;
    bus.connect(this.master!);
    state.bus = bus;
    state.channels = state.track.notes.map((_, i) => {
      if (typeof ctx.createStereoPanner !== 'function') return bus;
      const pan = ctx.createStereoPanner();
      pan.pan.value = PANS[i % PANS.length];
      pan.connect(bus);
      return pan;
    });
  }

  private retireVoices(state: Playback, when: number): void {
    const bus = state.bus;
    if (!bus) return;
    state.bus = undefined;
    const channels = state.channels;
    const voices = state.voices;
    state.channels = [];
    state.voices = new Set();
    bus.gain.setValueAtTime(state.volume, when);
    bus.gain.linearRampToValueAtTime(0, when + .012);
    const disconnect = () => { channels.forEach(channel => channel.disconnect()); bus.disconnect(); };
    if (voices.size === 0) { disconnect(); return; }
    for (const source of voices) {
      const previous = source.onended;
      source.onended = event => {
        previous?.call(source, event);
        voices.delete(source);
        if (!voices.size) disconnect();
      };
      try { source.stop(when + .013); } catch { /* Already stopped. */ }
    }
  }

  private clearTimer(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private syncTransport(): void {
    const state = this.playback;
    const ctx = this.ctx;
    if (!state || !ctx || !this.synth || !this.master) return;
    if (this.paused || document.hidden || ctx.state !== 'running') {
      this.clearTimer();
      if (state.bus) {
        state.elapsed = Math.max(0, ctx.currentTime - state.origin);
        this.retireVoices(state, ctx.currentTime);
      }
      return;
    }
    if (!state.bus) this.startVoices(state, ctx.currentTime + .018);
    if (this.timer === undefined) this.timer = window.setInterval(() => this.pump(), 32);
    this.pump();
  }

  private renderUntil(state: Playback, from: number, to: number, now: number): void {
    const { events, length } = state.score;
    if (!events.length || length <= 0 || !this.synth) return;
    const last = state.track.loop === false ? 0 : Math.floor(to / length);
    for (let cycle = Math.floor(from / length); cycle <= last; cycle++) {
      const offset = cycle * length;
      const low = Math.max(0, from - offset);
      for (let index = firstEventAt(events, low); index < events.length; index++) {
        const e = events[index];
        if (offset + e.time >= to) break;
        const start = Math.max(now, state.origin + offset + e.time);
        const voices = state.voices;
        const output = e.note.pan === undefined ? state.channels[e.channel] : state.bus!;
        voices.add(this.synth.play(e.note, start, e.length, output, voice => voices.delete(voice)));
      }
    }
    state.rendered = to;
  }

  private pump(): void {
    const state = this.playback;
    const ctx = this.ctx;
    if (!ctx || !state?.bus) return;
    const now = ctx.currentTime;
    const position = now - state.origin;
    if (state.score.length <= 0 || (state.track.loop === false && position >= state.score.length && !this.cued)) {
      this.stopTrack();
      return;
    }
    // After a stalled frame, start at the current beat instead of playing the missed notes in a burst.
    const from = Math.max(0, state.rendered, position - .003);
    const to = position + LOOK_AHEAD;
    const cue = this.cued;
    if (cue && cue.at <= to) {
      this.renderUntil(state, from, cue.at, now);
      const change = Math.max(now, state.origin + cue.at);
      this.retireVoices(state, change);
      this.cued = null;
      this.playback = this.makePlayback(cue.track);
      this.startVoices(this.playback, change);
      this.renderUntil(this.playback, 0, now + LOOK_AHEAD - change, now);
    } else {
      this.renderUntil(state, from, to, now);
    }
  }

  stopTrack(): void {
    this.clearTimer();
    if (this.playback && this.ctx) this.retireVoices(this.playback, this.ctx.currentTime);
    this.cued = null;
    this.playback = null;
    this.paused = false;
  }

  stopAll(): void {
    this.stopTrack();
    for (const source of this.effects) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
    this.effects.clear();
  }
}

export const audioEngine = new AudioEngine();
