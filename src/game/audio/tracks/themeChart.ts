// A score in sixteenth notes. G4/6 is a dotted quarter, C4+E4 is a double stop,
// and a dash is a rest. A dot clips the articulation, ! accents, ~ bends down.
import type { Instrument, NoteData, TrackData } from '../synth';

export type Kit = readonly [kick: string, snare: string, cymbalsAndToms: string];
export type Bar = readonly [lead: string, answer: string, bass: string, chords: string, drums: Kit];
export type Voice = { instrument: Instrument; volume: number; gate: number; pan?: number; vibrato?: number };
export type Band = { lead: Voice; answer: Voice; bass: Voice; chords: Voice };
export type Section = { beats: 3 | 4; band: Band; bars: Bar[] };

const chromatic: Record<string,number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function frequency(note: string): number {
  const match = /^([A-G])([#b]?)([0-8])$/.exec(note);
  if (!match) throw new Error('Invalid written note ' + note);
  const alteration = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  const midi = (Number(match[3]) + 1) * 12 + chromatic[match[1]] + alteration;
  return 440 * 2 ** ((midi - 69) / 12);
}

function rest(part: NoteData[], duration: number): void {
  const previous = part[part.length - 1];
  if (previous?.freq === 0) previous.duration += duration;
  else part.push({ freq: 0, duration, volume: 0 });
}

function writeLine(parts: NoteData[][], bar: string, voice: Voice, ticks: number): void {
  if (!bar) {
    for (const part of parts) rest(part, ticks / 4);
    return;
  }
  let used = 0;
  for (const symbol of bar.trim().split(/\s+/)) {
    const [written, value] = symbol.split('/');
    const count = value === undefined ? 4 : Number(value);
    const duration = count / 4;
    const suffix = written.slice(-1);
    const notes = ('.!~'.includes(suffix) ? written.slice(0, -1) : written).split('+');
    if (!Number.isInteger(count) || count < 1 || notes.length > parts.length) throw new Error('Invalid score token ' + symbol);
    for (const [i, part] of parts.entries()) {
      const name = notes[i];
      if (!name || name === '-') rest(part, duration);
      else part.push({
        ...voice, freq: frequency(name), duration,
        volume: voice.volume * (suffix === '!' ? 1.18 : 1),
        gate: suffix === '.' ? .43 : voice.gate,
        ...(suffix === '~' ? { bend: -2 } : {}),
      });
    }
    used += count;
  }
  if (used !== ticks) throw new Error('Written ' + used + ' of ' + ticks + ' sixteenths in ' + bar);
}

type Hit = [Instrument, number, number, number];
const hits: Record<string, Hit> = {
  K: ['kick', 1, .38, 0], k: ['kick', 1, .24, 0], S: ['snare', 1, .38, .06], s: ['snare', 1, .16, .06],
  H: ['hat', 1, .20, .25], h: ['hat', 1, .105, .25], X: ['crash', 1, .28, -.19], x: ['crash', 1, .18, -.19],
  '1': ['tom', 201, .30, -.27], '2': ['tom', 156, .32, .08], '3': ['tom', 116, .34, .30], '4': ['tom', 88, .34, .26],
};

function writeKit(part: NoteData[], grid: string, ticks: number): void {
  if (!grid) { rest(part, ticks / 4); return; }
  const cells = grid.replace(/\s/g, '');
  if (cells.length !== ticks) throw new Error('Wrong percussion bar length in ' + grid);
  for (const token of cells) {
    if (token === '.') { rest(part, .25); continue; }
    const hit = hits[token];
    if (!hit) throw new Error('Unknown percussion sound ' + token);
    const [instrument, freq, volume, pan] = hit;
    part.push({instrument, freq, volume, pan, duration: .25});
  }
}

export function theme(bpm: number, sections: Section[]): TrackData {
  const lead: NoteData[] = [], answer: NoteData[] = [], bass: NoteData[] = [];
  const chords: NoteData[][] = [[], [], []], kit: NoteData[][] = [[], [], []];
  for (const { beats, band, bars } of sections) for (const bar of bars) {
    writeLine([lead], bar[0], band.lead, beats * 4);
    writeLine([answer], bar[1], band.answer, beats * 4);
    writeLine([bass], bar[2], band.bass, beats * 4);
    writeLine(chords, bar[3], band.chords, beats * 4);
    bar[4].forEach((grid, i) => writeKit(kit[i], grid, beats * 4));
  }
  return { bpm, loop: true, notes: [lead, answer, bass, ...chords, ...kit] };
}
