import type { Instrument, NoteData } from './synth';

export const scales = {
  major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10], harmonic: [0,2,3,5,7,8,11],
  dorian: [0,2,3,5,7,9,10], mixolydian: [0,2,4,5,7,9,10], lydian: [0,2,4,6,7,9,11],
};
export type Mode = keyof typeof scales;
export type Pitched = 'brass' | 'guitar' | 'bass' | 'pulse' | 'reed' | 'pluck' | 'bell';
export type Sound = Omit<NoteData,'duration'>;
export const rest: Sound = {freq:0,volume:0};
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function pitched(midi: number, instrument: Pitched, volume: number, gate = .88): Sound {
  return {freq:hz(midi), instrument, volume, gate, type:instrument === 'bell' ? 'sine' : 'triangle'};
}

// Slashes divide beats. Within one beat, two notes are eighths, three are
// triplets and four are sixteenths. Ties can cross a beat. A dot leaves air.
// The scale degrees below 1 are t,u,v. A–D extend the upper register past 9.
// ^ marks a scoop into the written pitch; # and b are semitone inflections.
const pitchTokens = /\^?[b#]?[tuv1-9ABCD]|[.-]/g;
export function degree(token: string): number {
  return 'tuv123456789ABCD'.indexOf(token.at(-1)!) - 2;
}
export function pitch(tonic: number, mode: Mode, n: number): number {
  const step = n - 1;
  return tonic + 12 * Math.floor(step / 7) + scales[mode][(step % 7 + 7) % 7];
}

export function playBar(
  pattern: string,
  sound: (token: string, beat: number, subdivision: number) => Sound,
  swing = 0, pitchedNotation = false,
): NoteData[] {
  const bar: NoteData[] = [];
  const groups = pattern.split('/');
  if (groups.length !== 4) throw new Error('Four beats required in ' + pattern);
  groups.forEach((group, beat) => {
    const symbols = pitchedNotation ? group.match(pitchTokens) || [] : [...group];
    if (!symbols.length || symbols.join('') !== group) throw new Error('Unknown figure ' + group);
    symbols.forEach((token, subdivision) => {
      const duration = 1 / symbols.length + (symbols.length === 2 ? (subdivision === 0 ? swing : -swing) : 0);
      if (token === '-' && bar.length) {
        bar[bar.length - 1].duration += duration;
      } else {
        const voice = token === '.' || token === '-' ? rest : sound(token, beat, subdivision);
        bar.push({...voice, duration});
      }
    });
  });
  return bar;
}

export function melody(
  pattern: string, tonic: number, mode: Mode, instrument: Pitched, volume: number,
  swing = 0, harmonize = 0, gate = .91,
): NoteData[] {
  const bar = playBar(pattern, (token, beat, division) => {
    const accidental = token.includes('#') ? 1 : token.includes('b') ? -1 : 0;
    const scoop = token.startsWith('^') && !harmonize;
    const midi = pitch(tonic, mode, degree(token) + harmonize) + accidental;
    // The second half of a quick run is lighter than the note it leans into.
    const accent = division === 0 ? (beat === 0 ? 1 : .95) : .83;
    const note = pitched(midi - (scoop ? 2 : 0), instrument, volume * accent, gate);
    return scoop ? {...note, bend:2} : note;
  }, swing, true);
  for (const note of bar) {
    if (note.freq && note.duration >= 1.25 && instrument !== 'bell' && instrument !== 'pluck') note.vibrato = 13;
  }
  return bar;
}

const chordIntervals: Record<string, number[]> = {
  M:[0,4,7,11], m:[0,3,7,10], D:[0,4,7,10], S:[0,5,7,10], o:[0,3,6,9], '6':[0,4,7,9],
};
export type Chord = {root: number; bass: number; tones: number[]};
export type Bar = {chord: Chord; line: string};

// Chord numerals refer to major-scale roots, so b7M is a major flat-seven
// chord in any mode. A slash-bass inversion is written @ to leave / for beats.
export function bars(phrase: string, tonic: number): Bar[] {
  const root = (symbol: string) => {
    const n = Number(symbol.at(-1));
    return pitch(tonic, 'major', n) + (symbol[0] === 'b' ? -1 : symbol[0] === '#' ? 1 : 0);
  };
  return phrase.trim().split(/\s+/).map(text => {
    const [symbol, line] = text.split(':');
    const match = /^([b#]?[1-7])([MmDSo6])(?:@([b#]?[1-7]))?$/.exec(symbol);
    if (!match || !line) throw new Error('Invalid bar ' + text);
    return {chord:{root:root(match[1]), bass:root(match[3] || match[1]), tones:chordIntervals[match[2]]}, line};
  });
}

// The whole band observes this rest together. If a note is tied through it,
// cut that note at the stop and give the remaining beat back to the clock.
export function stopAfter(notes: NoteData[], cut: number): NoteData[] {
  let used = 0;
  const result: NoteData[] = [];
  for (const note of notes) {
    if (used >= cut - .00001) break;
    const duration = Math.min(note.duration, cut - used);
    result.push({...note, duration});
    used += duration;
  }
  result.push({...rest, duration:4 - cut});
  return result;
}
export const silentBar = (): NoteData[] => [{...rest, duration:4}];

export function drum(instrument: Instrument, volume: number, freq = 1): Sound {
  return {instrument, freq, volume};
}
