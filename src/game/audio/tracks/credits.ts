import { theme, type Band, type Bar, type Kit } from './themeChart';

// The Lights We Leave On. The little falling vocal figure keeps returning to
// a different note over the same guitar pickup. When the band opens out into
// four, the old dotted-quarter beat becomes a cross-rhythm in the guitar.
const porch: Band = {
  lead: { instrument:'reed', volume:.41, gate:.96, pan:-.04, vibrato:17 },
  answer: { instrument:'bell', volume:.25, gate:.89, pan:.24 },
  bass: { instrument:'bass', volume:.30, gate:.88, pan:-.05 },
  chords: { instrument:'guitar', volume:.21, gate:.86, pan:-.24 },
};
const windowLight: Band = {
  ...porch,
  lead: { instrument:'guitar', volume:.37, gate:.93, pan:.10, vibrato:10 },
  answer: { instrument:'reed', volume:.28, gate:.98, pan:-.16, vibrato:19 },
  chords: { instrument:'bell', volume:.14, gate:.90, pan:.26 },
};
const chorus: Band = {
  ...porch,
  lead: { instrument:'pulse', volume:.39, gate:.95, pan:-.06, vibrato:15 },
  answer: { instrument:'reed', volume:.32, gate:.93, pan:.18, vibrato:12 },
  bass: { instrument:'bass', volume:.36, gate:.84 },
  chords: { instrument:'guitar', volume:.14, gate:.78, pan:-.22 },
};
const home: Band = {
  ...porch, answer: { instrument:'guitar', volume:.26, gate:.91, pan:.19 },
  chords: { instrument:'bell', volume:.14, gate:.85, pan:-.19 },
};

const unaccompanied: Kit = ['', '', ''];
const tick: Kit = ['k.. ... ... ...','','... ..h ... ..h'];
const sway: Kit = ['K.. ... ... ..k','... ... s.. ...','h.. .h. H.. .h.'];
const heels: Kit = ['K.. ..k ... ...','... ... S.. ..s','H.. .h. h.. .h.'];
const ripple: Kit = ['K.. ... ..k ...','... .s. S.. ...','x.. .h. ..1 2.3'];
const swayFill: Kit = ['K.. ... k.. ..k','... ... S.s .s.','H.. .h. 1.. 234'];
const lowBridge: Kit = ['k.. ... ... ...','','x.. ... ... .h.'];
const quarterPickup: Kit = ['K.. ... ..k ...','... ..s S.s ..s','H.. ... 12. 234'];
const broad: Kit = ['K... ..k. K... ....','.... S... .... S...','x... h.h. H.h. h.h.'];
const tide: Kit = ['K... .k.. ..k. ...k','.... S... ..s. S...','H.h. h..h H.h. h..h'];
const backBeat: Kit = ['K..k .... K... .k..','.... S... .... S..s','H.h. h.h. H.h. h.h.'];
const toms: Kit = ['K... ..k. K... ....','.... S... .... s.s.','H.h. h.h. ..11 2.34'];
const lastWave: Kit = ['K... .... ..k. ....','.... S... .... S...','x... ..h. .... ...2'];
const porchLight: Kit = ['k.. ... ... ...', '', 'x.. ... ... ...'];

const firstVerse: Bar[] = [
  ['D5/3 B4/1 A4/2 E5/4 D5/2', '', 'G2/6 -/6',
   'G3/2 D4/2 B3/2 A3/2 B3/2 D4/2', unaccompanied],
  ['B4/4 A4/2 F#4/3 A4/2 D5/1', '-/6 D5/3 E5/1 F#5/2', 'F#2/6 A2/3 D3/3',
   'F#3/2 A3/2 D4/2 E4/2 D4/2 A3/2', tick],
  ['G4/2 E4/1 B4/3 F#4/2 G4/1 B4/3', '-/6 B3/2 D4/2 G4/2', 'E2/5 B2/1 E3/3 D3/2 B2/1',
   'G3/2 B3/2 D4/2 F#4/2 D4/2 B3/2', sway],
  ['C5/6 B4/3 A4/2 G4/1', 'G4/4 E4/2 -/2 G4/2 E4/2', 'C3/6 G2/3 A2/2 B2/1',
   'E3/2 G3/2 B3/2 G3/2 D4/2 B3/2', sway],
];
const secondVerse: Bar[] = [
  ['D5/3 B4/1 A4/2 G5/4 E5/2','-/3 G4/2 A4/1 B4/3 A4/2 G4/1','B2/4 D3/2 G2/2 A2/2 B2/2',
   'D3/2 G3/2 B3/2 A3/2 B3/2 D4/2', heels],
  ['E5/4 C5/2 A4/3 B4/2 C5/1','A4/3 G4/3 -/2 E4/2 A4/2','A2/3 E2/3 G2/4 A2/2',
   'E3/2 A3/2 C4/2 B3/2 E4/2 C4/2', sway],
  ['Eb5/4 D5/2 C5/3 G4/2 Ab4/1','G4/3 F4/3 Eb4/3 D4/3','C3/3 G2/3 Ab2/2 A2/1 C3/2 G2/1',
   'G3/2 C4/2 Eb4/2 A3/2 C4/2 Eb4/2', ripple],
  ['A4/5 G4/1 F#4/3 -/3','-/3 D4/2 E4/1 F#4/3 A4/3','D2/4 A2/2 D3/3 F#2/2 F2/1',
   'G3+A3+D4/5 F#3+A3+D4/1 A3+D4/3 -/3', swayFill],
];

// Through the borrowed E-flat chord the guitar takes over the tune. The reed
// holds across its replies while the percussion gives them almost a whole bar.
const bridge: Bar[] = [
  ['G4/3 Bb4/1 D5/2 F5/3 Eb5/2 D5/1','Bb3/6 G4/6','Eb2/6 Bb2/4 C3/2',
   'G3/2 Bb3/2 D4/2 -/2 F4/2 Eb4/2', lowBridge],
  ['C5/2 Bb4/2 F4/2 A4/4 Bb4/2','F4/4 D4/2 Bb3/3 D4/2 F4/1','D3/4 Bb2/2 F2/6',
   '-/2 Bb3+D4/4 -/4 C4/2', tick],
  ['G4/2 Eb4/2 Bb4/2 C5/3 D5/2 Eb5/1','Eb4/6 -/4 G4/2','C3/3 G2/3 Eb3/2 F3/2 G3/2',
   'G3/2 Bb3/2 Eb4/2 G4/2 Eb4/2 D4/2', heels],
  ['D5/4 A4/2 F#4/2 A4/2 C5/2','G4/3 E4/3 D4/3 F#4/3','D2/4 A2/2 C3/3 D3/3',
   'A3+C4+G4/6 A3+C4+F#4/4 -/2', quarterPickup],
];

const wideChorus: Bar[] = [
  ['D5!/3 B4/1 A4/2 E5/2 G5/6 E5/2','B4/6 A4/2 B4/3 D5/1 E5/4',
   'G2!/4 D3/3 E3/1 B2/4 A2/2 G2/2','G3+B3+D4/6 -/2 A3+B3+E4/4 B3+D4/4', broad],
  ['F#5/3 E5/1 D5/4 A4/4 B4/2 D5/2','A4/4 F#4/2 A4/2 D5/4 C5/2 A4/2',
   'F#2/3 A2/1 D3/2 A2/2 F#2/2 G2/2 A2/4','A3+D4+F#4/6 -/2 C4+D4+F#4/4 A3+D4/4', tide],
  ['B4/2 D5/2 E5/5 B4/1 A4/2 G4/4','G4/4 B4/2 D5/2 F#5/3 E5/1 D5/2 B4/2',
   'E2/4 B2/2 D3/2 G2/3 A2/1 B2/2 D3/2','G3+B3+F#4/6 -/2 G3+B3+D4/4 B3+E4/4', backBeat],
  ['C5/4 G5/4 E5/3 D5/1 C5/2 A4/2','E4/4 G4/4 B4/3 A4/1 G4/2 E4/2',
   'C3/4 G2/2 E2/2 G2/2 A2/2 B2/2 C3/2','G3+B3+E4/6 C4+E4+G4/6 G3+B3+D4/4', toms],
];
const answeringChorus: Bar[] = [
  ['D4/2 D4./1 -/1 B4/5 A4/2 G4/5','-/3 G4/1 D5/4 E5/2 D5/2 B4/4',
   'B2/4 D3/3 G3/1 D3/2 B2/2 A2/2 G2/2','G3+B3+D4/6 -/2 A3+B3+E4/4 B3+D4/4', broad],
  ['A4/2 D5/2 F#5/4 E5/3 D5/1 A4/4','F#4/3 A4/1 D5/4 A4/4 G4/2 F#4/2',
   'F#2/4 A2/3 D3/1 A2/4 D3/2 F#3/2','A3+D4+F#4/6 -/2 D4+E4+A4/4 F#3+A3+D4/4', backBeat],
  ['G5!/5 F5/1 Eb5/2 D5/4 Bb4/2 G4/2','Bb4/4 G4/2 F4/2 Eb4/3 F4/1 G4/4',
   'Eb3/4 Bb2/2 C3/2 G2/4 Bb2/2 C3/2','G3+Bb3+D4/8 Bb3+Eb4+G4/6 D4+F4/2', tide],
  ['A4/3 C5/1 E5/4 D5/2 F#5/2 D5/4','F#4/4 A4/2 G4/2 F#4/4 C5/4',
   'D2/4 A2/4 C3/3 B2/1 A2/4','A3+C4+G4/6 A3+C4+F#4/6 -/4', lastWave],
];

// The first title-call rhythm came back, slower, in the answering chorus.
// Now the kit packs up and the guitar finishes the sentence for the singer.
const coda: Bar[] = [
  ['E5/5 D5/1 B4/4 A4/2','G4/4 A4/2 G4/3 E4/3','C3/6 G2/3 C3/3',
   'G3/2 B3/2 E4/2 -/2 D4/2 B3/2', sway],
  ['D5/3 B4/1 A4/2 G4/6','-/3 D4/2 G4/1 B4/3 A4/2 G4/1','B2/6 G2/3 E2/3',
   'D3/2 G3/2 B3/2 -/2 A3/2 B3/2', tick],
  ['A4/4 G4/2 F#4/3 A4/3','D4/3 E4/2 F#4/1 D4/3 C4/3','D2/6 A2/3 F#2/3',
   'G3+A3+D4/6 F#3+A3+D4/4 -/2', unaccompanied],
  ['G4/9 -/3','-/2 D4/2 B3/2 A3/2 G3/4','G2/8 -/4',
   'B3+D4+E4/8 -/4', porchLight],
];

export const closingTrack = theme(114, [
  {beats:3, band:porch, bars:firstVerse}, {beats:3, band:porch, bars:secondVerse},
  {beats:3, band:windowLight, bars:bridge}, {beats:4, band:chorus, bars:wideChorus},
  {beats:4, band:chorus, bars:answeringChorus}, {beats:3, band:home, bars:coda},
]);
