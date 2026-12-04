import type { NoteData, TrackData } from './synth';
import { bars, drum, melody, pitched, playBar, silentBar, stopAfter, type Bar, type Mode, type Pitched } from './courseNotation';
import { chordPitch, counterPattern, rhythmBar, swingFor, type Feel, type Section } from './courseBand';

export type CourseSection = 'field' | 'boss' | 'finish';
type Form = 'rally' | 'conversation' | 'spiral' | 'gallop';
export interface Tune {
  title: string; tonic: number; mode: Mode; bpm: number; feel: Feel; lead: Pitched; form: Form;
  verse: string; bridge: string; chorus: string; rival: string; answer: string;
  lift?: number;
}

type Strain = 'verse' | 'bridge' | 'chorus' | 'rival';
type Passage = {strain: Strain; part: Section; start?: number; count?: number; lift?: boolean; cut?: number};
const fieldForms: Record<Form,Passage[]> = {
  rally: [
    {strain:'verse',part:'call'}, {strain:'bridge',part:'hush',cut:3},
    {strain:'chorus',part:'chorus'}, {strain:'rival',part:'echo'},
    {strain:'chorus',part:'chorus',lift:true}, {strain:'verse',part:'tag',start:2},
  ],
  conversation: [
    {strain:'verse',part:'call'}, {strain:'bridge',part:'echo'}, {strain:'verse',part:'hush',count:2,cut:3.5},
    {strain:'chorus',part:'chorus'}, {strain:'bridge',part:'build'}, {strain:'chorus',part:'tag',start:2},
  ],
  spiral: [
    {strain:'verse',part:'call'}, {strain:'rival',part:'build',cut:3.25}, {strain:'chorus',part:'chorus'},
    {strain:'bridge',part:'hush'}, {strain:'verse',part:'echo',count:2,lift:true}, {strain:'chorus',part:'chorus',start:2,lift:true},
    {strain:'rival',part:'tag'},
  ],
  gallop: [
    {strain:'verse',part:'call'}, {strain:'verse',part:'echo',count:2}, {strain:'bridge',part:'build',cut:3.5},
    {strain:'chorus',part:'chorus'}, {strain:'bridge',part:'hush'}, {strain:'chorus',part:'chorus',start:2,lift:true},
    {strain:'verse',part:'tag',start:2},
  ],
};
const fight: Passage[] = [
  {strain:'rival',part:'duel'}, {strain:'verse',part:'echo',start:2},
  {strain:'bridge',part:'hush',cut:3}, {strain:'rival',part:'build'}, {strain:'chorus',part:'duel',lift:true},
  {strain:'rival',part:'tag'},
];

function secondVoice(tune: Tune): Pitched {
  if (tune.lead === 'brass' || tune.lead === 'guitar') return 'reed';
  if (tune.lead === 'bell' || tune.feel === 'swell') return 'pluck';
  return 'brass';
}

type ScoredBar = { bar: Bar; passage: Passage; i: number; last: boolean; key: number };
function roadmap(tune: Tune, form: Passage[]): ScoredBar[] {
  return form.flatMap(passage => {
    const key = tune.tonic + (passage.lift ? tune.lift || 0 : 0);
    const start = passage.start || 0;
    const phrase = bars(tune[passage.strain], key).slice(start, passage.count ? start + passage.count : undefined);
    return phrase.map((bar,i) => ({bar,passage,i,last:i === phrase.length - 1,key}));
  });
}

export function scoreTune(tune: Tune, section: CourseSection): TrackData {
  if (section === 'finish') return cadence(tune);
  const roadmapBars = roadmap(tune,section === 'boss' ? fight : fieldForms[tune.form]);
  const swing = swingFor(tune.feel), answers = tune.answer.split(' ');
  const channels: NoteData[][] = Array.from({length:8}, () => []);
  for (const [index,{bar,passage,i,last,key}] of roadmapBars.entries()) {
    const next = roadmapBars[(index + 1) % roadmapBars.length].bar.chord;
    const part = passage.part, hushed = part === 'hush', heavy = part === 'duel';
    const full = part === 'chorus' || heavy;
    const leadVoice = heavy && i % 2 ? 'guitar' : part === 'echo' ? secondVoice(tune) : hushed ? 'reed' : tune.lead;
    const line = melody(bar.line,key,tune.mode,leadVoice,hushed ? .32 : full ? .45 : .42,swing,0,heavy ? .84 : .94);
    const response = i < 2 && ['call','echo','hush'].includes(part)
      ? melody(answers[i],key - 12,tune.mode,part === 'echo' ? tune.lead : secondVoice(tune),part === 'echo' ? .30 : .25,swing)
      : playBar(counterPattern(tune.feel), token => pitched(chordPitch(bar.chord,token,57),secondVoice(tune),full ? .21 : .16,.84),swing);
    const harmony = full && (i % 2 === 0 || last) ?
      melody(bar.line,key,tune.mode,tune.lead === 'brass' ? 'pulse' : 'brass',heavy ? .18 : .195,swing,-2,.83) : silentBar();
    const rhythm = rhythmBar(tune.feel,part,bar.chord,next,i,last);
    const voices = [line,response,...rhythm,harmony];
    for (const [channel,voice] of voices.entries()) {
      channels[channel].push(...(last && passage.cut ? stopAfter(voice,passage.cut) : voice));
    }
  }
  return {bpm:tune.bpm + (section === 'boss' ? 9 : 0), notes:channels, loop:true};
}

// Finish on the piece's own hook and tonic. The one-bar button gives a clear
// landing even when a Grand Tour leg immediately rolls on to its next course.
const buttons: Record<Form,string[]> = {
  rally: ['1/^5/8/-', '3/4/5/-', '1/5/1/-'],
  gallop: ['35/68/8/-', '1/43/5/-', '1/5/1/-'],
  spiral: ['8./53/8/-', '3./21/5/-', '1./55/1/-'],
  conversation: ['3-/25/1/-', '1-/v2/t/-', '1-/5/1/-'],
};
function cadence(tune: Tune): TrackData {
  const [hook,counter,bass] = buttons[tune.form];
  const opening = bars(tune.verse,tune.tonic)[0].line.split('/')[0];
  const pickup = opening.replace(/[^#btuv1-9ABCD^]/g,'') || '1';
  const voice = (line: string, key: number, timbre: Pitched, level: number) => melody(line,key,tune.mode,timbre,level);
  const top = voice([pickup,...hook.split('/').slice(1)].join('/'),tune.tonic,tune.lead,.44);
  return {bpm:Math.max(152,tune.bpm), loop:false, notes:[
    top,voice(counter,tune.tonic,'reed',.25),voice(bass,tune.tonic-24,'bass',.39),
    voice('./.5/8/-',tune.tonic,'bell',.17),
    playBar('k/ts/f/.',t => t === 'k' ? drum('kick',.36) : t === 's' ? drum('snare',.29) : drum('tom',.30,t === 't' ? 165 : 112)),
    playBar('././c/.',() => drum('crash',.20)),
  ]};
}
