// The score and sound effects share these instruments. A step's duration controls
// the beat clock; gate controls how long its sound rings before the next step.
type Drum = 'kick' | 'snare' | 'hat' | 'tom' | 'crash';
type BandVoice = 'brass' | 'guitar' | 'bass';
export type Instrument = Drum | BandVoice | 'pulse' | 'reed' | 'pluck' | 'bell';

export interface NoteData {
  freq: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  instrument?: Instrument;
  gate?: number;
  /** Glide from the written pitch to this many semitones above or below it. */
  bend?: number;
  /** Width of a held note's vibrato in cents. */
  vibrato?: number;
  /** Stereo position between -1 (left) and 1 (right). */
  pan?: number;
}

export interface TrackData {
  bpm: number;
  notes: NoteData[][];
  loop?: boolean;
}

export interface ScoreEvent {
  time: number;
  length: number;
  channel: number;
  note: NoteData;
}

export function compileScore(track: TrackData): { events: ScoreEvent[]; length: number } {
  const beat = 60 / track.bpm;
  const events: ScoreEvent[] = [];
  let length = 0;
  track.notes.forEach((notes, channel) => {
    let beats = 0;
    for (const note of notes) {
      const gate = note.gate ?? .88;
      if (note.freq > 0 && (note.volume ?? 1) > 0 && note.duration > 0 && gate > 0) {
        events.push({ time: beats * beat, length: note.duration * beat * gate, channel, note });
      }
      beats += note.duration;
    }
    length = Math.max(length, beats * beat);
  });
  events.sort((a, b) => a.time - b.time || a.channel - b.channel);
  return { events, length };
}

export function firstEventAt(events: ScoreEvent[], time: number): number {
  let low = 0;
  let high = events.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (events[mid].time < time) low = mid + 1;
    else high = mid;
  }
  return low;
}

const tau = 2 * Math.PI;
const tomPitch = 138;
const isDrum = (instrument?: Instrument): instrument is Drum =>
  instrument === 'kick' || instrument === 'snare' || instrument === 'hat' || instrument === 'tom' || instrument === 'crash';

interface Envelope {
  attack: number;
  decay: number;
  sustain: number;
  tail: number;
  release: number;
}
const plainEnvelope = { attack: .005, decay: .055, sustain: .75, tail: .62, release: .035 };
const pluckEnvelope = { attack: .004, decay: .095, sustain: .33, tail: .014, release: .029 };
const envelopes: Partial<Record<Instrument, Envelope>> = {
  reed: { ...plainEnvelope, attack: .015 },
  pluck: pluckEnvelope,
  bell: { ...pluckEnvelope, decay: .17, sustain: .41, tail: .065 },
  brass: { attack: .014, decay: .082, sustain: .80, tail: .72, release: .049 },
  guitar: { attack: .003, decay: .102, sustain: .46, tail: .047, release: .041 },
  bass: { attack: .004, decay: .082, sustain: .65, tail: .42, release: .032 },
};

function amplitude(parameter: AudioParam, envelope: Envelope, volume: number, start: number, seconds: number): void {
  if (volume <= 0) { parameter.value = 0; return; }
  const attack = Math.min(envelope.attack, seconds * .18);
  const decay = Math.min(envelope.decay, seconds * .38);
  const release = Math.min(envelope.release, seconds * .22);
  const floor = Math.min(.0001, volume * .001);
  parameter.setValueAtTime(floor, start);
  parameter.linearRampToValueAtTime(volume, start + attack);
  parameter.exponentialRampToValueAtTime(volume * envelope.sustain, start + attack + decay);
  parameter.exponentialRampToValueAtTime(volume * envelope.tail, start + seconds - release);
  parameter.exponentialRampToValueAtTime(floor, start + seconds);
}

function bendPitch(parameter: AudioParam, initial: number, semitones: number | undefined, start: number, seconds: number): void {
  parameter.value = initial;
  if (!semitones || initial <= 0) return;
  parameter.setValueAtTime(initial, start);
  parameter.exponentialRampToValueAtTime(initial * 2 ** (semitones / 12), start + .80 * seconds);
}

function vibrato(detune: AudioParam, cents: number, start: number, seconds: number): void {
  // Let the attack state the pitch. Automate the held portion without another oscillator.
  const delay = .105;
  if (seconds < delay + .10) return;
  const span = seconds - delay;
  const curve = new Float32Array(Math.max(3, Math.ceil(span * 80) + 1));
  for (let i = 0; i < curve.length; i++) {
    const time = span * i / (curve.length - 1);
    curve[i] = cents * Math.sin(tau * 5.75 * time) * Math.min(1, time / .12);
  }
  detune.setValueCurveAtTime(curve, start + delay, span);
}

export class ScoreSynth {
  private readonly drums: Record<Drum, AudioBuffer>;
  private readonly waves: Partial<Record<Instrument, PeriodicWave>>;

  constructor(private ctx: BaseAudioContext) {
    this.drums = { kick: this.drum('kick'), snare: this.drum('snare'), hat: this.drum('hat'), tom: this.drum('tom'), crash: this.drum('crash') };
    const wave = (partials: number[]) => ctx.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials));
    const partials = (fn: (harmonic: number) => number) => [0, ...Array.from({ length: 31 }, (_, i) => fn(i + 1))];
    this.waves = {
      pulse: wave(partials(h => Math.sin(Math.PI * h * .29) * Math.exp(-h / 11) / h)),
      reed: wave([0, 1, .37, .31, .08, .12, .04, .03, .015]),
      brass: wave(partials(h => (1 + .75 * Math.exp(-((h - 5) ** 2) / 5)) * Math.exp(-h / 20) / h ** .84)),
      // A pick roughly one fifth of the way along the string leaves audible notches in its overtones.
      guitar: wave(partials(h => Math.sin(Math.PI * .196 * h) * Math.exp(-h / 20) / h ** .91)),
      bass: wave([0, 1, .39, .30, .11, .10, .045, .042, .019, .014]),
    };
  }

  private drum(kind: Drum): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const seconds = { kick: .22, snare: .19, hat: .066, tom: .32, crash: .72 }[kind];
    const buffer = this.ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const samples = buffer.getChannelData(0);
    let seed = 9173;
    let slow = 0, fast = 0, peak = 0;
    const low = 1 - Math.exp(-tau * 1120 / rate), high = 1 - Math.exp(-tau * 6950 / rate);
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      slow += low * (white - slow);
      fast += high * (white - fast);
      const snap = white - slow;
      let sample: number;
      switch (kind) {
        case 'kick': {
          const phase = tau * (49 * t + 2.8 * (1 - Math.exp(-49 * t)));
          sample = .93 * Math.sin(phase) * Math.exp(-22 * t) + .15 * snap * Math.exp(-175 * t);
          break;
        }
        case 'snare':
          sample = 1.25 * (fast - slow) * Math.exp(-22 * t)
            + (.39 * Math.sin(tau * 178 * t) + .19 * Math.sin(tau * 333 * t)) * Math.exp(-36 * t);
          break;
        case 'tom': {
          const phase = tau * (tomPitch * t + .93 * (1 - Math.exp(-58 * t)));
          sample = Math.sin(phase) * Math.exp(-15 * t)
            + .37 * Math.sin(1.56 * phase) * Math.exp(-25 * t) + .09 * snap * Math.exp(-95 * t);
          break;
        }
        case 'hat':
        case 'crash': {
          // Inharmonic ringing under the noise gives the cymbals a metallic edge at phone-speaker pitches.
          const metal = Math.sin(tau * 2460 * t + 2.7 * Math.sin(tau * 1240 * t))
            + .62 * Math.sin(tau * 3850 * t + 1.8 * Math.sin(tau * 1770 * t));
          sample = kind === 'hat' ? (.75 * snap + .20 * metal) * Math.exp(-69 * t)
            : .71 * snap * Math.exp(-6.4 * t) + .35 * metal * Math.exp(-10 * t) + .49 * (fast - slow) * Math.exp(-4.8 * t);
          break;
        }
      }
      samples[i] = sample * Math.min(1, t * 1150, (seconds - t) * 430);
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    const ceiling = { kick: .95, snare: .88, hat: .63, tom: .9, crash: .80 }[kind];
    const gain = ceiling / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= gain;
    return buffer;
  }

  private toneFilter(instrument: BandVoice, pitch: number, volume: number, start: number, seconds: number): BiquadFilterNode {
    const filter = this.ctx.createBiquadFilter();
    const brightness = Math.min(1.16, .57 + 1.1 * volume);
    const cut = (hz: number) => Math.min(hz * brightness, this.ctx.sampleRate * .46);
    filter.type = 'lowpass';
    filter.Q.value = instrument === 'brass' ? 1.12 : .65;
    const frequency = filter.frequency;
    if (instrument === 'brass') {
      frequency.setValueAtTime(cut(570 + 2.6 * pitch), start);
      frequency.exponentialRampToValueAtTime(cut(1580 + 10 * pitch), start + Math.min(.034, seconds * .28));
      frequency.exponentialRampToValueAtTime(cut(920 + 5.1 * pitch), start + Math.min(.15, seconds * .77));
    } else {
      const guitar = instrument === 'guitar';
      frequency.setValueAtTime(cut(guitar ? 2800 + 10 * pitch : 950 + 9 * pitch), start);
      frequency.exponentialRampToValueAtTime(cut(guitar ? 610 + 3.7 * pitch : 280 + 3.7 * pitch),
        start + Math.min(guitar ? .21 : .11, seconds * .82));
    }
    return filter;
  }

  play(note: NoteData, start: number, length: number, target: AudioNode, onEnd?: (source: AudioScheduledSourceNode) => void): AudioScheduledSourceNode {
    const { ctx } = this;
    const gain = ctx.createGain();
    const instrument = note.instrument;
    const volume = note.freq > 0 && length > 0 ? Math.max(0, note.volume ?? .33) : 0;
    const seconds = Math.max(.017, length);
    let filter: BiquadFilterNode | undefined;
    let pan: StereoPannerNode | undefined;
    if (note.pan && typeof ctx.createStereoPanner === 'function') {
      pan = ctx.createStereoPanner();
      pan.pan.value = Math.min(1, Math.max(-1, note.pan));
      gain.connect(pan);
      pan.connect(target);
    } else gain.connect(target);
    let source: AudioScheduledSourceNode;
    const drum = isDrum(instrument) ? instrument : undefined;
    if (drum) {
      const sample = ctx.createBufferSource();
      sample.buffer = this.drums[drum];
      if (drum === 'tom') {
        const rate = note.freq > 1 ? Math.min(3.4, Math.max(.44, note.freq / tomPitch)) : 1;
        bendPitch(sample.playbackRate, rate, note.bend, start, sample.buffer.duration / rate);
      } else if (drum === 'snare' || drum === 'hat') {
        // A ghost stroke sounds less taut than an accented backbeat.
        sample.playbackRate.value = .90 + Math.min(.45, volume) * .44;
      }
      source = sample;
      gain.gain.value = volume;
    } else {
      const osc = ctx.createOscillator();
      const wave = instrument && this.waves[instrument];
      if (wave) osc.setPeriodicWave(wave);
      else osc.type = note.type ?? (instrument === 'bell' ? 'sine' : 'square');
      bendPitch(osc.frequency, note.freq, note.bend, start, seconds);
      if (note.vibrato) vibrato(osc.detune, note.vibrato, start, seconds);
      if (instrument === 'guitar' || instrument === 'bass' || instrument === 'brass') {
        filter = this.toneFilter(instrument, note.freq, volume, start, seconds);
        filter.connect(gain);
      }
      const envelope = (instrument && envelopes[instrument]) || plainEnvelope;
      amplitude(gain.gain, envelope, volume, start, seconds);
      source = osc;
    }
    source.connect(filter ?? gain);
    source.onended = () => {
      source.onended = null;
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      pan?.disconnect();
      onEnd?.(source);
    };
    source.start(start);
    if (!drum) source.stop(start + seconds);
    return source;
  }
}
