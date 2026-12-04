// The score and sound effects share these instruments. A step's duration controls
// the beat clock; gate controls how long its sound rings before the next step.
export type Instrument = 'pulse' | 'reed' | 'pluck' | 'bell' | 'kick' | 'snare' | 'hat';

export interface NoteData {
  freq: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  instrument?: Instrument;
  gate?: number;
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
      if (note.freq > 0 && note.volume !== 0 && note.duration > 0) {
        events.push({ time: beats * beat, length: note.duration * beat * (note.gate ?? 0.88), channel, note });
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

type Drum = 'kick' | 'snare' | 'hat';

export class ScoreSynth {
  private drums: Record<Drum, AudioBuffer>;
  private pulse: PeriodicWave;
  private reed: PeriodicWave;

  constructor(private ctx: BaseAudioContext) {
    this.drums = { kick: this.drum('kick'), snare: this.drum('snare'), hat: this.drum('hat') };
    const pulseHarmonics = new Float32Array(33);
    // A narrow, round-edged pulse leaves space around the independent second voice.
    for (let h = 1; h < pulseHarmonics.length; h++) {
      pulseHarmonics[h] = Math.sin(Math.PI * h * 0.29) / h * Math.exp(-h / 11);
    }
    this.pulse = ctx.createPeriodicWave(new Float32Array(33), pulseHarmonics);
    this.reed = ctx.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, .37, .31, .08, .12, .04, .03, .015]));
  }

  private drum(kind: Drum): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const seconds = { kick: .18, snare: .14, hat: .054 }[kind];
    const buffer = this.ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const samples = buffer.getChannelData(0);
    let seed = 9173;
    let previous = 0;
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      smooth += .39 * (white - smooth);
      if (kind === 'kick') {
        const phase = 2 * Math.PI * (49 * t + 2.6 * (1 - Math.exp(-44 * t)));
        samples[i] = Math.sin(phase) * Math.exp(-29 * t);
      } else if (kind === 'snare') {
        samples[i] = (.7 * smooth + .25 * Math.sin(2 * Math.PI * 183 * t) * Math.exp(-22 * t)) * Math.exp(-29 * t);
      } else {
        samples[i] = (white - previous) * .5 * Math.exp(-72 * t);
      }
      previous = white;
      samples[i] *= Math.min(1, t * 1100, (seconds - t) * 400);
    }
    return buffer;
  }

  play(note: NoteData, start: number, length: number, target: AudioNode, onEnd?: (source: AudioScheduledSourceNode) => void): AudioScheduledSourceNode {
    const { ctx } = this;
    const gain = ctx.createGain();
    gain.connect(target);
    const instrument = note.instrument;
    const volume = note.volume ?? .33;
    let source: AudioScheduledSourceNode;
    let end: number;
    if (instrument === 'kick' || instrument === 'snare' || instrument === 'hat') {
      const sample = ctx.createBufferSource();
      sample.buffer = this.drums[instrument];
      source = sample;
      end = start + sample.buffer.duration;
      gain.gain.value = volume;
    } else {
      const osc = ctx.createOscillator();
      if (instrument === 'pulse' || instrument === 'reed') osc.setPeriodicWave(instrument === 'pulse' ? this.pulse : this.reed);
      else osc.type = note.type ?? 'square';
      osc.frequency.value = note.freq;
      source = osc;
      const seconds = Math.max(.017, length);
      end = start + seconds;
      const attack = Math.min(instrument === 'reed' ? .015 : .005, seconds * .18);
      const plucked = instrument === 'pluck' || instrument === 'bell';
      const decay = Math.min(plucked ? .106 : .055, seconds * .41);
      const sustain = volume * (plucked ? .33 : .75);
      const g = gain.gain;
      g.setValueAtTime(.0001, start);
      g.linearRampToValueAtTime(volume, start + attack);
      g.exponentialRampToValueAtTime(sustain, start + attack + decay);
      g.exponentialRampToValueAtTime(plucked ? .003 : sustain * .82, end - Math.min(.035, seconds * .2));
      g.exponentialRampToValueAtTime(.0001, end);
    }
    source.connect(gain);
    source.onended = () => { source.disconnect(); gain.disconnect(); onEnd?.(source); };
    source.start(start);
    source.stop(end);
    return source;
  }
}
