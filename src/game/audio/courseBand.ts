import { drum, pitched, playBar, silentBar, type Chord, type Pitched, type Sound } from './courseNotation';
import type { NoteData } from './synth';

export type Feel = 'ska' | 'rock' | 'strut' | 'surf' | 'shuffle' | 'reel' | 'swell' | 'odd' | 'press' | 'orbit' | 'disco';
export type Section = 'call' | 'echo' | 'hush' | 'build' | 'chorus' | 'duel' | 'tag';
type Pair = [string, string];
type Pocket = {
  swing: number; comp: Pitched;
  bass: Pair; chops: Pair; kit: Pair; metal: string; fill: string; answer: string;
};

// The rhythm sections have their own vocabulary. The reel player bows across
// the backbeat; the ska guitarist chokes it; the spy bassist walks through it.
const pockets: Record<Feel,Pocket> = {
  ska: { swing:.025, comp:'guitar',
    bass:['1./.3/5/n8','1/35/7./dn'], chops:['.x/.p/.x/.x','..x/.x/.xp/.x'],
    kit:['k/s/.k/s','k/.s/k.k/s.g'], metal:'.h/hh/.h/hh', fill:'gstf', answer:'./3-/5./.7' },
  rock: { swing:0, comp:'guitar',
    bass:['1.1/.5/8./5n','1/..3/5585/7n'], chops:['x/.x/x./.p','x-/.p/.xx/.x'],
    kit:['k/s/.kk/s','k.k/s/k./s.g'], metal:'h./hh/h./.hh', fill:'sttf', answer:'.3/5/..7/5-' },
  strut:{ swing:.055, comp:'brass',
    bass:['1/3./5./7n','8./75/3/n.'], chops:['./x./.x/p.','.x/p././x.'],
    kit:['k/s/g.k/s.','k./sg/k/s.g'], metal:'h./.hh/h./hh', fill:'gstm', answer:'3./.5/7/.5' },
  surf: { swing:0, comp:'guitar',
    bass:['11/..8/5./35','1./.35/87/5n'], chops:['.x/x../px/.x','x.p/.x/.x/.p'],
    kit:['k./s/k.k/s','k.k/s./k..k/.sg'], metal:'hh/.h/hh/hhh', fill:'sstf', answer:'./.3/5/87' },
  shuffle:{ swing:.13, comp:'bell',
    bass:['1/3/5/n','1/3/7/dn'], chops:['./.a/x/.p','a./.x/./xp'],
    kit:['k/.g/k./s','k/s/g.k/.s'], metal:'h/..h/h/h.h', fill:'gtmf', answer:'./.3/75/5' },
  reel: { swing:.085, comp:'pluck',
    bass:['1./5/18/.5','1/3.5/5/3n'], chops:['.x/x./.x/xa','p./.a/x/.p'],
    kit:['k/t./ks/t.','k/.t/k.k/s.'], metal:'../.h/h/.h', fill:'tmtf', answer:'.5/3.5/8/.73' },
  swell:{ swing:.045, comp:'pluck',
    bass:['1/-/.5/7.','1-/.3/5/n.'], chops:['a/./.a/-','./a-/./.x'],
    kit:['k/./.g/t','k/.t/./s.'], metal:'./.h/./h.', fill:'mt.f', answer:'./3-/./5-' },
  odd: { swing:0, comp:'bell',
    bass:['1..5/..8./3.5./.n','1.3/.58/7./5n'], chops:['x../.a/x.p./.a','a./..x/.a/p..'],
    kit:['k..s/..k./s..k/.s','k.s/g.k/s./.t'], metal:'h../h.h/.hh/h.', fill:'tsmf', answer:'3../.5/7.5/.3' },
  press:{ swing:0, comp:'guitar',
    bass:['11/1.5/8.1/5.','1.1/..p/55/7n'], chops:['x.p/./x./.p','x./.p/px/.x'],
    kit:['k.k/s/k.k/s.','k./s../kk/t.s'], metal:'hh/h./hh/hh', fill:'ffms', answer:'1-/..5/3./.1' },
  orbit:{ swing:0, comp:'bell',
    bass:['1/-/5-/.9','8-/./3/n'], chops:['a/-.a/.a/-','./a./-.a/.a'],
    kit:['k/./.t/..g','k./.t/./s'], metal:'./h../.h/.', fill:'tg.m', answer:'7-/./.5/3-' },
  disco:{ swing:.02, comp:'guitar',
    bass:['18/.1/58/7n','1.8/.3/85/.7n'], chops:['.p/.xx/.p/.x','.xx/.p/.x/.pp'],
    kit:['k/s/k/s','k/s./k.k/s.g'], metal:'.h/.h/.h/.hh', fill:'sgtf', answer:'.3/5./.8/75' },
};

export const swingFor = (feel: Feel) => pockets[feel].swing;
export const counterPattern = (feel: Feel) => pockets[feel].answer;

function near(pitch: number, reference: number): number {
  return pitch + 12 * Math.round((reference - pitch) / 12);
}
export function chordPitch(chord: Chord, token: string, register: number): number {
  const index = ['1','3','5','7'].indexOf(token);
  const interval = index < 0 ? (token === '9' ? 14 : 12) : chord.tones[index];
  return near(chord.root, register) + interval;
}

const drumSounds: Record<string,Sound> = {
  k:drum('kick',.40), s:drum('snare',.37), g:drum('snare',.12),
  t:drum('tom',.29,181), m:drum('tom',.32,135), f:drum('tom',.36,96),
  h:drum('hat',.18), c:drum('crash',.23), r:drum('crash',.115),
};

export function rhythmBar(feel: Feel, section: Section, chord: Chord, next: Chord, i: number, phraseEnd: boolean): NoteData[][] {
  const pocket = pockets[feel], side = i % 2;
  const loud = section === 'chorus' || section === 'duel';
  const hush = section === 'hush';
  const bassPattern = hush ? (side ? '1/-/.5/n.' : '1/-/-/.3') : section === 'build' && !side ? '1/1./5/.7' : pocket.bass[side];
  const root = near(chord.root, 42), inversion = near(chord.bass, 42);
  const arrival = near(next.bass, root + 3);
  const bass = playBar(bassPattern, (t, beat, slot) => {
    let midi: number;
    if (t === 'n' || t === 'd') midi = arrival + (t === 'n' ? -1 : 1);
    else if (t === 'p') midi = root;
    else if (beat === 0 && slot === 0 && t === '1') midi = inversion;
    else midi = chordPitch(chord, t, 42);
    return pitched(midi, 'bass', (t === 'p' ? .18 : beat === 0 ? .40 : .335) * (hush ? .82 : 1), t === 'p' ? .24 : loud ? .83 : .91);
  },pocket.swing);

  const chopPattern = hush ? (side ? './.a/-/.' : '././a/-') :
    section === 'duel' && !side ? 'x/.p/x.x/.' : pocket.chops[side];
  const chops = [0,1].map(hand => {
    return playBar(chopPattern, (t, beat, slot) => {
      const third = chord.root + chord.tones[1], seventh = chord.root + chord.tones[3];
      const shell = hand ? seventh : third;
      const alternate = chord.root + chord.tones[(beat + slot + hand) % 4];
      const midi = near(t === 'a' ? alternate : shell, hand ? 68 : 56);
      const instrument = hush ? (hand ? 'bell' : 'pluck') : (hand && pocket.comp === 'brass' ? 'reed' : pocket.comp);
      return {...pitched(midi, instrument, (hand ? .135 : .17) * (t === 'p' ? .6 : loud ? 1.08 : 1),
        t === 'p' ? .25 : t === 'x' ? .48 : .84), pan: hand ? .32 : -.32};
    },pocket.swing);
  });

  let kit = pocket.kit[side];
  if (hush) kit = side ? 'k/././.g' : 'k/././.';
  else if (section === 'build') kit = side ? 'k/t/s/st' : 'k/./s/..g';
  else if (section === 'duel' && !side) kit = 'k/s./kk/s';
  if (phraseEnd && !hush) kit = kit.split('/').slice(0,3).concat(pocket.fill).join('/');
  const drums = playBar(kit, token => drumSounds[token],pocket.swing);
  const metal = hush ? silentBar() : playBar(loud && !i ? 'c/./.h/h.' :
    section === 'build' ? './.h/hh/hhhh' : pocket.metal, token => drumSounds[token],pocket.swing);
  return [bass,...chops,drums,metal];
}
