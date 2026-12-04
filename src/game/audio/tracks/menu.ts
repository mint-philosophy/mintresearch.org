import { theme, type Band, type Bar, type Kit } from './themeChart';

// Kick the Clouds! A major-sixth shout is passed between the horn and the
// little pulse lead. The rhythm section steals two beats before the refrain.
const shout: Band = {
  lead: { instrument:'brass', volume:.42, gate:.89, pan:-.09, vibrato:11 },
  answer: { instrument:'pulse', volume:.28, gate:.79, pan:.19 },
  bass: { instrument:'bass', volume:.39, gate:.82 },
  chords: { instrument:'guitar', volume:.135, gate:.71, pan:-.18 },
};
const verse: Band = {
  ...shout,
  lead: { instrument:'guitar', volume:.39, gate:.86, pan:.08 },
  answer: { instrument:'reed', volume:.31, gate:.89, pan:-.20, vibrato:12 },
  chords: { instrument:'pluck', volume:.13, gate:.63, pan:-.24 },
};
const breakBand: Band = {
  ...shout,
  lead: { instrument:'brass', volume:.36, gate:.78, pan:.17 },
  answer: { instrument:'bell', volume:.30, gate:.85, pan:-.24 },
};
const chorus: Band = {
  ...shout,
  lead: { instrument:'pulse', volume:.43, gate:.94, pan:-.05, vibrato:14 },
  answer: { instrument:'brass', volume:.31, gate:.86, pan:.23, vibrato:11 },
};
const lift: Band = {
  ...chorus,
  lead: {instrument:'brass', volume:.43, gate:.94, pan:-.08, vibrato:16},
  answer: {instrument:'reed', volume:.32, gate:.90, pan:.18, vibrato:10},
};

// Kick / snare / cymbals and four descending toms. Dots are sixteenths of air.
const flare: Kit = ['K..k .... K..k ....','.... S... .... S...','X... ..h. H.h. ..h.'];
const sprint: Kit = ['K... ..k. K... .k..','.... S... ..s. S...','H.h. h.h. H.h. h.H.'];
const skip: Kit = ['K... .k.. k... ..k.','...s S... .... S..s','h.h. H.h. h.hh H.h.'];
const tumble: Kit = ['K... .... K... ...k','.... S... ..s. S.ss','H.h. h.h. ..1. 2234'];
const punt: Kit = ['K.k. .... .... ...k','.... S... .... ....','X... .... .... ..12'];
const side: Kit = ['K... .... ..k. ....','.... .s.. .... S...','..h. H... ..h. H...'];
const whisper: Kit = ['K... .... .... ..k.','.... s... .... ..s.','.... ..h. .... ..h.'];
const tripleClaps: Kit = ['K... ..k. ....','.... S... ..s.','X... ..h. ...1'];
const tripleToms: Kit = ['K... .... ...k','.... S... .s..','H... 1.2. .334'];
const halfTime: Kit = ['K... ...k ..k. ....','.... .... S... ....','x... ..h. H.h. ..h.'];
const launch: Kit = ['K... k... K... ....','.... s.s. Ssss ....','H... h.1. 2234 ....'];
const crash: Kit = ['K... ..k. K..k ....','.... S... .... S...','X.h. h.h. H.h. h.h.'];
const double: Kit = ['K.k. ...k K..k ..k.','.... S... ..s. S.s.','H.h. hhH. H.h. h.H.'];
const backIn: Kit = ['.... .... ..K. K..k','.... .... .s.. S.s.','.... .... 12.. ..34'];

const fanfare: Bar[] = [
  ['A4!/2 A4./1 -/1 F#5!/5 E5/2 D5/3 A4./2', '-/7 D4./1 E4/2 F#4/2 A4/2 F#4./2',
   'D2!/3 A2/1 D3./2 -/2 F#2/3 G2/1 A2/2 C#3/2', 'F#3+A3+D4./2 -/4 F#3+A3+E4./2 -/4 A3+D4+F#4/4', flare],
  ['B4/3 D5/1 G5!/6 F#5/2 D5/2 B4/2', 'G4/6 B4/2 -/2 A4/2 G4/2 D4/2',
   'G2/4 D3/2 F#3/2 E3/2 D3/2 B2/2 A2/2', '-/2 B3+D4+A4./2 -/2 B3+D4+G4./2 -/4 D4+G4./2 -/2', sprint],
  ['A4!/2 A4./1 -/1 F#5/4 A5!/4 G5/2 F#5/2', '-/4 D4/2 F#4/2 A4/3 B4/1 D5/2 A4/2',
   'B2!/3 F#2/1 B2/2 D3/2 E3/2 F#3/2 A2/2 A#2/2', 'A3+D4+F#4/6 -/2 A3+C#4./2 -/2 D4+F#4./4', skip],
  ['E5/3 C#5./1 A4!/2 -/6 E4/1 F#4/1 G4/1 G#4/1', 'E4/3 C#4./1 D4./2 -/10',
   'A2!/2 A2./2 C#3./2 -/8 E2./2', 'G3+C#4+E4!/2 -/2 G3+C#4+E4./2 -/10', punt],
];

const pocket: Bar[] = [
  ['F#4/3 -/1 E4/2 D4./2 B3/3 D4/1 F#4/2 A4./2', '-/6 D5/2 C#5/3 B4/1 -/4',
   'B2/4 F#2./2 A2/2 B2/3 C#3/1 D3/2 F#2/2', '-/2 A3+D4./2 -/4 -/2 D4+F#4./2 -/2 A3+C#4./2', side],
  ['G4/3 B4/1 D5/4 -/4 B4/3 A4/1', '-/4 B3/2 D4/2 E4/3 F#4/1 G4/2 D4/2',
   'E2/3 G2/1 B2/4 A2/2 G2/2 F#2/2 E2/2', '-/2 G3+B3+D4./2 -/2 G3+B3+D4./2 -/6 B3+D4./2', whisper],
  ['F#4/3 A4/1 D5/2 C#5/2 -/3 A4/1 F#4/2 A4./2', 'D4/5 F#4/1 G4/2 A4/4 -/4',
   'F#2/4 A2/2 C#3/2 D3/2 A2/2 F#2/2 E2/2', '-/2 A3+D4./2 -/2 D4+F#4./2 -/2 A3+D4./2 -/2 D4+F#4./2', skip],
  ['E4/4 G4./2 -/2 A4/2 C#5/2 E5./2 -/2', '-/4 A3/2 B3/2 C#4/2 D4/2 E4~/2 -/2',
   'A2/2 A2/2 C#3/2 E3/2 G3/2 F#3/2 E3./2 -/2', '-/6 G3+C#4+E4./2 -/4 C#4+E4+G4./2 -/2', tumble],
];

// Two 3/4 bars turn sideways into B-flat and C. The pulse answers in the holes.
const crooked: Bar[] = [
  ['D5!/2 -/2 F5/3 D5./1 -/4', '-/2 Bb4./2 -/4 G4/2 A4/2',
   'Bb2!/4 -/2 F2/2 A2/2 D3/2','Bb3+D4+A4./2 -/4 D4+F4./2 -/4', tripleClaps],
  ['E5!/2 -/2 G5/3 E5./1 D5/2 C5/2','-/2 C5./2 -/2 B4/2 A4/2 G4/2',
   'C3/3 G2/1 C3/2 D3/2 E3/2 G2/2','C4+E4+B4./2 -/4 E4+G4./2 -/4', tripleToms],
];
const springboard: Bar[] = [
  ['D5/8 E5/3 F#5/1 A5/4', '-/4 A4/3 G4/1 F#4/4 D4/4',
   'D2!/6 A2/2 F#2/4 G2/2 G#2/2','F#3+A3+E4/8 A3+D4+F#4/8', halfTime],
  ['G5/3 F#5/1 E5/2 C#5/2 A4!/4 -/4','E4/4 G4/2 A4/2 C#5./4 -/4',
   'A2/4 E3/4 G3/2 F#3/1 E3/1 -/4','G3+B3+E4/4 A3+C#4+E4/4 G3+C#4+E4./4 -/4', launch],
];

const refrain: Bar[] = [
  ['A4!/2 A4./1 -/1 F#5/6 E5/2 D5!/4', 'F#4/6 A4/2 C#5/2 B4/2 A4/4',
   'D2!/4 D3./2 A2/2 F#2/3 A2/1 D3/2 E3/2','D4+F#4+A4/6 -/2 A3+D4+E4./2 -/2 F#3+A3+D4/4', crash],
  ['E5/3 F#5/1 A5!/6 G5/2 E5/4', 'C#5/3 D5/1 E5/4 C#5/2 B4/2 A4/2 E4/2',
   'C#3/3 A2/1 E3/2 C#3/2 G2/2 A2/2 B2/2 C#3/2','C#4+E4+A4/6 -/2 C#4+E4+G4./2 -/2 G3+B3+E4/4', double],
  ['D5/2 B4/2 A4/2 D5/2 B5!/4 A5/2 G5/2', 'G4/4 F#4/2 G4/2 D5/4 B4/4',
   'B2/4 D3/2 G3/2 F#3/2 E3/2 D3/2 B2/2','B3+D4+G4/4 -/2 D4+G4+A4./2 -/2 B3+D4+F#4./2 D4+G4/4', sprint],
  ['F5/6 D5/2 Bb4/2 C5/2 D5!/4','D5/4 C5/2 Bb4/2 G4/2 A4/2 F4./4',
   'Bb2/4 F3/4 D3/2 C3/2 Bb2/2 F2/2','D4+F4+A4/8 F3+Bb3+D4/4 A3+D4+F4./4', tumble],
];
const higher: Bar[] = [
  ['Bb4!/2 Bb4./1 -/1 G5/6 F5/2 Eb5!/4', 'G4/3 Bb4/1 D5/4 C5/2 Bb4/2 G4/4',
   'Eb2!/4 Eb3./2 Bb2/2 G2/3 Bb2/1 Eb3/2 F3/2','Eb4+G4+Bb4/6 -/2 Bb3+Eb4+F4./2 -/2 G3+Bb3+Eb4/4', crash],
  ['C5/3 Eb5/1 Ab5/6 G5/2 F5/2 Eb5/2','Ab4/4 C5/2 Eb5/2 C5/3 Bb4/1 Ab4/4',
   'Ab2/4 Eb3/2 Ab3/2 G3/2 F3/2 Eb3/2 C3/2','C4+Eb4+G4/6 -/2 Eb4+Ab4+Bb4./2 -/2 C4+Eb4+Ab4/4', double],
  ['Bb4!/2 Bb4./1 -/1 G5/4 Bb5!/4 Ab5/2 G5/2','Eb5/4 F5/4 G5/3 F5/1 Eb5/2 C5/2',
   'C3/3 G2/1 C3/2 Eb3/2 F3/2 G3/2 Bb2/2 B2/2','Bb3+Eb4+G4/6 -/2 C4+Eb4./2 -/2 G3+Bb3+Eb4/4', skip],
  ['F5/3 D5./1 Bb4/2 -/2 C5/2 D5/2 F5~/4', 'D5/4 F4/2 -/2 Ab4/2 Bb4/2 D5/4',
   'Bb2/4 F3/4 Ab2/2 Bb2/2 D3/2 F3/2','Ab3+D4+F4!/3 -/1 Ab3+D4./2 -/2 Ab3+D4+F4/8', tumble],
];

const curtain: Bar[] = [
  ['G5!/4 -/4 -/4 Eb5./2 Bb4./2','Eb5/4 -/4 -/4 C5./2 G4./2',
   'Eb2!/2 -/14','G3+Bb3+Eb4!/2 -/14', ['K... .... .... ....','', 'X... .... .... ....']],
  ['-/4 -/2 A4/2 D5/3 C#5/1 B4/2 A4/2','-/6 E4/2 F#4/3 E4/1 D4/2 C#4/2',
   '-/6 A2/2 D3/4 B2/2 A2/2','-/8 F#3+A3+D4/4 -/2 A3+C#4./2', backIn],
  ['G4/2 B4/2 D5/3 F#5/1 E5/4 D5/2 B4/2','D4/3 G4/1 B4/4 A4/2 G4/2 F#4/2 D4/2',
   'G2/4 D3/2 F#3/2 E3/2 D3/2 B2/2 G#2/2','G3+B3+D4/6 -/2 B3+D4+F#4./2 -/2 A3+D4+F#4/4', sprint],
  ['C#5/3 A4/1 E5./2 -/2 E4/2 F#4/2 G4/2 G#4/2', 'G4/4 E4./2 -/2 C#4/2 D4/2 E4/2 G4/2',
   'A2/4 E3./2 -/2 A2/2 B2/2 C#3/2 E3/2','G3+C#4+E4/4 A3+C#4./2 -/2 -/4 E4+G4./2 -/2', launch],
];

export const menuTrack = theme(164, [
  {beats:4, band:shout, bars:fanfare}, {beats:4, band:verse, bars:pocket},
  {beats:3, band:breakBand, bars:crooked}, {beats:4, band:breakBand, bars:springboard},
  {beats:4, band:chorus, bars:refrain}, {beats:4, band:lift, bars:higher}, {beats:4, band:shout, bars:curtain},
]);
