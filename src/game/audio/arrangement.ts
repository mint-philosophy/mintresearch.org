import type { Instrument, NoteData, TrackData } from './synth';

export const scales = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};

type Groove = {
  swing: number; bass: string[]; counter: string; arps: string[];
  drums: string[]; hats: string;
};

const grooves = {
  stride:    { swing: 0,   bass: ['1--5.358', '1-5-8-53'], counter: '..3-.5-8', arps: ['.3.5.8.5', '.53..358'], drums: ['k...s.k.', 'k.ks..s.'], hats: '..h.h.hh' },
  backbeat:  { swing: 0,   bass: ['1-.55.81', '1-5.86.5'], counter: '3--..5-8', arps: ['.5..38.5', '.3.58.35'], drums: ['k.s..ks.', 'k.sk..s.'], hats: '.h.h.hhh' },
  bush:      { swing: .10, bass: ['1-.5.35.', '1.5.8-56'], counter: '..5.3-85', arps: ['.35..835', '.358.5.3'], drums: ['k..ts..t', 'k.ts..st'], hats: '...h.h.h' },
  water:     { swing: .04, bass: ['1---.5--', '1--.3-5-'], counter: '..5--.3-', arps: ['..3.5..8', '.5...3.8'], drums: ['k.....t.', 'k..t..s.'], hats: '...h...h' },
  swing:     { swing: .13, bass: ['1-3-5-6-', '1-5-3-2-'], counter: '.3-.5--8', arps: ['.3.5..85', '..5.3.85'], drums: ['k..ts.kt', 'k..ts.ts'], hats: '.h...h.h' },
  crooked:   { swing: 0,   bass: ['1-.5-.8-', '1-35-.5.'], counter: '.5-.3-8.', arps: ['1.53.58.', '.853.58.'], drums: ['k..s..k.', 'k..s.ks.'], hats: 'h..h..hh' },
  drive:     { swing: 0,   bass: ['1.181.58', '1.5.83.5'], counter: '..3.5-3.', arps: ['.53.858.', '1.5.8535'], drums: ['k.sk.ks.', 'k.s.kks.'], hats: '.h.hhhhh' },
  undertow:  { swing: .06, bass: ['1--1.5-2', '1-.8.5-3'], counter: '5---.3-.', arps: ['..8.5.3.', '.5..3..1'], drums: ['k...s..k', 'k..k.s.s'], hats: '...h..hh' },
  machine:   { swing: 0,   bass: ['1.115.1.', '1.1.81.5'], counter: '1-.3..5-', arps: ['.1.5.1.8', '.5.3..58'], drums: ['k.skk.s.', 'kks.k.s.'], hats: 'h.h..hhh' },
} satisfies Record<string, Groove>;

export type GrooveName = keyof typeof grooves;
export type CourseSection = 'field' | 'boss' | 'finish';
type Role = 'verse' | 'bridge' | 'chorus' | 'boss';
export type Tune = {
  tonic: number; mode: keyof typeof scales; bpm: number; groove: GrooveName;
  lead: 'pulse' | 'reed' | 'pluck' | 'bell';
  verse: string; bridge: string; chorus: string;
};

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const midiOf = (freq: number): number => Math.round(69 + 12 * Math.log2(freq / 440));
const degreeOf = (c: string): number => 'tuv123456789abcd'.indexOf(c) - 2;
export const scalePitch = (tonic: number, scale: number[], degree: number): number => {
  const n = degree - 1;
  return tonic + 12 * Math.floor(n / 7) + scale[((n % 7) + 7) % 7];
};

type Sound = Pick<NoteData, 'freq' | 'volume' | 'type' | 'instrument' | 'gate'>;
const rest: Sound = { freq: 0, volume: 0 };
const note = (midi: number, instrument: Instrument, volume: number, gate = .86): Sound => ({
  freq: hz(midi), type: instrument === 'bell' ? 'sine' : 'triangle', instrument, volume, gate,
});

function grid(cells: string, swing: number, voice: (token: string, step: number) => Sound): NoteData[] {
  const notes: NoteData[] = [];
  for (let i = 0; i < cells.length; i++) {
    const duration = .5 + (i % 2 === 0 ? swing : -swing);
    const token = cells[i];
    if (token === '-' && notes.length) notes[notes.length - 1].duration += duration;
    else notes.push({ ...(token === '.' || token === '-' ? rest : voice(token, i)), duration });
  }
  return notes;
}

function unpack(phrase: string): { root: number; melody: string }[] {
  return phrase.trim().split(/\s+/).map(bar => ({ root: Number(bar[0]), melody: bar.slice(2) }));
}

function percussion(pattern: string, swing: number, volume: number): NoteData[] {
  return grid(pattern, swing, token => ({
    instrument: token === 'k' ? 'kick' : token === 'h' ? 'hat' : 'snare', freq: 1,
    volume: volume * ({ k: 1.1, s: 1.24, t: .55, h: .60 }[token] ?? 1),
  }));
}

function addRhythm(channels: NoteData[][], g: Groove, bar: number, role: Role): void {
  const fill = bar % 4 === 3;
  const quiet = role === 'bridge' && bar % 4 === 0;
  const main = quiet ? 'k.......' : g.drums[bar % 2];
  const drumPattern = fill ? main.slice(0, 6) + (role === 'boss' ? 'ss' : 'st') : main;
  channels[4].push(...percussion(drumPattern, g.swing, role === 'boss' ? .34 : .28));
  channels[5].push(...percussion(quiet ? '.......h' : g.hats, g.swing, role === 'chorus' ? .19 : .15));
}

export function scoreTune(tune: Tune, section: CourseSection): TrackData {
  const fieldGroove = grooves[tune.groove];
  const g = section === 'boss' && ['water', 'stride', 'swing'].includes(tune.groove) ? grooves.crooked : fieldGroove;
  const scale = scales[tune.mode];
  const pitch = (degree: number) => scalePitch(tune.tonic, scale, degree);
  const verse = unpack(tune.verse);
  const middle = unpack(tune.bridge);
  const refrain = unpack(tune.chorus);
  if (section === 'finish') return finishPhrase(tune.tonic, tune.bpm, pitch(degreeOf(refrain[0].melody.replace(/[.-]/g, '')[0])));

  // Opening call, answering bridge, full-ensemble refrain, then a four-bar tag.
  // An arena opens on the refrain with a low counter-riff and trades fours with the verse.
  const form: [typeof verse, Role][] = section === 'field'
    ? [[verse, 'verse'], [middle, 'bridge'], [refrain, 'chorus'], [[...verse.slice(0, 2), ...refrain.slice(2)], 'chorus']]
    : [[refrain, 'boss'], [[...middle.slice(2), ...verse.slice(2)], 'bridge'], [[...verse.slice(0, 2), ...refrain.slice(2)], 'boss']];
  const channels: NoteData[][] = Array.from({ length: 6 }, () => []);
  let bar = 0;
  for (const [phrase, role] of form) {
    for (const { root, melody } of phrase) {
      const lift = role === 'chorus' || role === 'boss';
      const leadTone = role === 'bridge' ? 'reed' : tune.lead;
      channels[0].push(...grid(melody, g.swing, token =>
        note(pitch(degreeOf(token)), leadTone, role === 'bridge' ? .32 : .40, lift ? .92 : .83)));

      if (lift && bar % 2 === 0) {
        channels[1].push(...grid(melody, g.swing, token =>
          note(pitch(degreeOf(token) - 2), tune.lead === 'reed' ? 'pulse' : 'reed', .20, .81)));
      } else {
        channels[1].push(...grid(g.counter, g.swing, token =>
          note(pitch(root + degreeOf(token) - 1) - 12, 'reed', role === 'bridge' ? .30 : .21, .87)));
      }

      const lowerOctave = pitch(root) > 79 ? 36 : 24;
      const bassLine = role === 'bridge' && bar % 2 === 0 ? '1---5---' : g.bass[bar % 2];
      channels[2].push(...grid(bassLine, g.swing, (token, step) => ({
        freq: hz(pitch(root + degreeOf(token) - 1) - lowerOctave), type: 'triangle',
        volume: step === 0 ? .42 : .34, gate: role === 'boss' ? .68 : .85,
      })));
      const arps = role === 'bridge' && bar % 2 === 0 ? '....3.5.' : g.arps[bar % 2];
      channels[3].push(...grid(arps, g.swing, token => note(pitch(root + degreeOf(token) - 1) - 12,
        leadTone === 'pluck' ? 'bell' : 'pluck', lift ? .20 : .15, .61)));
      addRhythm(channels, g, bar++, role);
    }
  }
  return { bpm: tune.bpm + (section === 'boss' ? 9 : 0), notes: channels, loop: true };
}

function finishPhrase(tonic: number, bpm: number, pickup: number): TrackData {
  const voice = (pitches: number[], lengths: number[], instrument: Instrument, volume: number) =>
    pitches.map((p, i) => ({ ...note(p, instrument, volume, .94), duration: lengths[i] }));
  const rhythm = [.5, .25, .25, .5, .5, 2];
  const lead = voice([pickup, tonic + 7, tonic + 9, tonic + 12, tonic + 16, tonic + 12], rhythm, 'pulse', .40);
  const answer = voice([pickup - 12, tonic + 4, tonic + 5, tonic + 9, tonic + 12, tonic + 7], rhythm, 'reed', .27);
  const bass = voice([tonic - 24, tonic - 17, tonic - 12], [1, 1, 2], 'reed', .34);
  const chime = voice([tonic + 7, tonic + 12, tonic + 16], [1, 1, 2], 'bell', .19);
  return { bpm, notes: [lead, answer, bass, chime, percussion('k.ts...h', 0, .25)], loop: false };
}

function repeatToLength(notes: NoteData[], length: number): NoteData[] {
  if (!notes.length) return [{ ...rest, duration: length }];
  const result: NoteData[] = [];
  let used = 0;
  for (let i = 0; used < length - .0001; i++) {
    const original = notes[i % notes.length];
    const duration = Math.min(length - used, original.duration);
    result.push({ ...original, duration });
    used += duration;
  }
  return result;
}

function pitchAt(notes: NoteData[], beat: number): number {
  let end = 0;
  let pitch = 131;
  for (const note of notes) {
    end += note.duration;
    if (note.freq > 0) pitch = note.freq;
    if (end > beat + .0001) break;
  }
  return midiOf(pitch);
}

/** Keep each familiar course melody as the A strain, then give the answer
 * to a second instrument and bring both voices into the final refrain. */
export function arrangeClassic(original: TrackData, groove: GrooveName, section: CourseSection): TrackData {
  const originalBass = original.notes[1] ?? original.notes[0];
  const span = Math.ceil(Math.max(...original.notes.map(part => part.reduce((sum, n) => sum + n.duration, 0))) / 4) * 4;
  const hook = repeatToLength(original.notes[0], span);
  const bass = repeatToLength(originalBass, span);
  const tonic = pitchAt(bass, 0) + 24;
  if (section === 'finish') return finishPhrase(tonic, original.bpm, pitchAt(hook, 0));
  const g = grooves[groove];
  const channels: NoteData[][] = Array.from({ length: 6 }, () => []);
  const bars = span / 4;
  // The first four-bar phrase keeps any extra voices from the original score.
  for (const [pass, role] of (['verse', 'bridge', section === 'boss' ? 'boss' : 'chorus'] as Role[]).entries()) {
    for (const n of hook) {
      channels[0].push({
        ...n, instrument: pass === 1 ? 'reed' : pass === 2 ? 'pulse' : n.type === 'triangle' || n.type === 'sine' ? 'bell' : 'pulse',
        volume: n.freq ? (n.volume ?? .48) * (pass === 1 ? .66 : .84) : 0, gate: pass === 1 ? .62 : .90,
      });
    }
    for (let bar = 0; bar < bars; bar++) {
      const root = pitchAt(bass, 4 * bar);
      const next = pitchAt(bass, (4 * bar + 2) % span);
      const sample = (token: string, step: number) => {
        const base = step >= 4 ? next : root;
        return base + ({ '1': 0, '2': 2, '3': 12, '5': 7, '6': 14, '7': 10, '8': 12 }[token] ?? 0);
      };
      const answer = pass === 1 ? '5--.8.5-' : g.counter;
      channels[1].push(...grid(answer, g.swing, (token, step) =>
        note(sample(token, step) + 12, pass === 1 ? 'bell' : 'reed', pass === 1 ? .33 : .21)));
      channels[2].push(...grid(pass ? g.bass[bar % 2] : '1---1---', g.swing, (token, step) =>
        ({ freq: hz(sample(token, step)), type: 'triangle', volume: .37, gate: .88 })));
      channels[3].push(...grid(pass === 1 && bar % 2 === 0 ? '....5..8' : g.arps[bar % 2], g.swing, (token, step) =>
        note(sample(token, step) + 12, 'pluck', pass === 2 ? .20 : .14, .62)));
      addRhythm(channels, g, bar, role);
    }
  }
  for (const part of original.notes.slice(2)) {
    const phrase = repeatToLength(part, span);
    channels.push([...phrase, { ...rest, duration: span }, ...phrase]);
  }
  return { bpm: original.bpm, notes: channels, loop: true };
}
