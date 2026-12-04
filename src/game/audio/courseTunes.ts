import type { Tune } from './arrangement';

// Each bar gives its chord degree, then eight eighth-note positions.
// 1 is the tonic, 8 its octave, a–d continue above 9; t,u,v are the three
// degrees below 1. A dash sustains the preceding note and a dot is a rest.
export const parkAndCityTunes: Record<number, Tune> = {
  // Yosemite — a horn call across the valley, answered by a little waterfall figure.
  22: {
    tonic: 72, mode: 'lydian', bpm: 113, groove: 'stride', lead: 'reed',
    verse:  '1:1---5--3 2:62--.432 6:3--56-85 5:2---5-.2',
    bridge: '4:4--.6542 1:3--.531v 6:6---8-76 5:52--.2-5',
    chorus: '1:8---a-95 4:b--a9865 2:6-9-54-2 1:3-21---.',
  },
  // Yellowstone — the bubbling two-note kick returns a beat early in the refrain.
  23: {
    tonic: 67, mode: 'mixolydian', bpm: 137, groove: 'crooked', lead: 'pulse',
    verse:  '1:1.2.55-3 4:6.5.42-4 1:3.5.88-6 5:52-.2.5.',
    bridge: '6:63.63.85 2:42.42.65 4:86.75.64 5:2-2.5---',
    chorus: '1:8.a.98-5 4:6.b.a8-6 2:92.64.32 1:5.3.1---',
  },
  // Kakadu — space between the calls over a low, rocking two-note pulse.
  24: {
    tonic: 69, mode: 'dorian', bpm: 108, groove: 'water', lead: 'pluck',
    verse:  '1:.3-5.2-- 4:..6-54-- 1:3--.52-1 7:v---.2--',
    bridge: '4:6-.4..24 2:2---3.45 7:v---2-4- 1:5--3..1-',
    chorus: '1:8--.5-38 4:9---6.54 7:7-.9.75- 1:3-21----',
  },
  // Blue Mountains — the descending phrase passes between three registers.
  25: {
    tonic: 74, mode: 'major', bpm: 121, groove: 'swing', lead: 'bell',
    verse:  '1:8--5.3-2 6:6--3.1-u 4:4--2.v-4 5:5---.25-',
    bridge: '3:3-.5.7-5 6:6-.8.6-3 2:4-.6.9-6 5:7---.2-5',
    chorus: '1:a--8.5-3 4:b--8.6-4 5:9--7.5-2 1:3-21---.',
  },
  // Backyard — a crooked pickup and an offbeat squeeze-box reply for the roo ride.
  26: {
    tonic: 69, mode: 'mixolydian', bpm: 151, groove: 'bush', lead: 'reed',
    verse:  '1:.3.53-1t 4:.4.64-2v 1:3.58.653 5:25-2v..2',
    bridge: '6:61.3.6-8 4:64.2.4-6 2:42.4.692 5:55-.2.5.',
    chorus: '1:8.8.a-85 4:6.4.b-86 5:7.92.57v 1:3-51---.',
  },
  // A Number Comes Up — a low minor swing, moving in and out of radio silence.
  27: {
    tonic: 67, mode: 'harmonic', bpm: 117, groove: 'swing', lead: 'reed',
    verse:  '1:.5--3.v1 6:u---.3-1 4:4-.6.5-2 5:v--2..v.',
    bridge: '3:3--.5--3 4:4--.6--4 6:6.8.6.3. 5:7---2-v-',
    chorus: '1:5-8-.a95 6:6-8-.65u 4:4-68.542 5:v-2v1---',
  },
  // Hugging Face — airy rests in the call leave room for the chorus to answer.
  28: {
    tonic: 72, mode: 'major', bpm: 146, groove: 'backbeat', lead: 'pulse',
    verse:  '1:3.35-1.2 6:3.86-.53 4:4.46-2.3 5:5-2.v-2.',
    bridge: '2:24-6.4-2 3:35-7.5-3 4:46-8.6-4 5:7--2.5.7',
    chorus: '1:8.8a-5.8 6:a-86.3.5 4:6.b8-4.6 1:53.21---',
  },
  // Slop Tide — descending dotted phrases; the bass continually slips under them.
  29: {
    tonic: 70, mode: 'minor', bpm: 132, groove: 'undertow', lead: 'reed',
    verse:  '1:5--3.2v1 7:4--2.vu2 6:3--1.ut1 5:2--v..tv',
    bridge: '4:4--56.4- 6:6--78.6- 7:7--89.7- 5:2.5v2---',
    chorus: '1:8--5a-98 7:7--49-87 4:6--48-64 5:5.v21---',
  },
  // The Long Proof — a 3+3+2 figure rotating through a lydian sequence.
  30: {
    tonic: 72, mode: 'lydian', bpm: 139, groove: 'crooked', lead: 'bell',
    verse:  '1:13524635 2:24635746 4:46857968 5:757429--',
    bridge: '6:8--.63.5 3:7--.53.2 2:6--.42.4 5:5-2-7---',
    chorus: '1:a985638- 2:b9a6749- 4:b865426- 5:975421--',
  },
  // Recursion — two pitches, then three, then a second voice completes the phrase.
  31: {
    tonic: 68, mode: 'dorian', bpm: 144, groove: 'machine', lead: 'pulse',
    verse:  '1:1.3.1-.. 1:1.351-3. 4:4.684-64 5:5.795-75',
    bridge: '6:63.863.8 4:64.864.8 2:42.642.6 5:52.75279',
    chorus: '1:8.a58.a9 4:b.86b.86 6:8.638.65 1:5.315-1-',
  },
  // Chromium — original square-and-triangle march with a backbeat that skips a step.
  32: {
    tonic: 64, mode: 'minor', bpm: 142, groove: 'machine', lead: 'reed',
    verse:  '1:1-.51.2- 6:u-.3u.1- 4:4-.64.2- 5:5--2..5.',
    bridge: '7:v---4-.7 6:u---3-.6 4:4-64.864 5:2-52.752',
    chorus: '1:8--5.a95 6:8--6.865 4:b-86.42- 5:5-v21---',
  },
  // Singularity — every four bars the answer starts higher than the question.
  33: {
    tonic: 69, mode: 'lydian', bpm: 160, groove: 'drive', lead: 'pulse',
    verse:  '1:1-235-32 2:2-346-43 3:3-457-54 4:4-568-65',
    bridge: '6:6-.38-.5 7:7-.49-.6 1:8-.5a-.7 5:97.529--',
    chorus: '1:a---8-a9 2:b---9-ba 4:c-b8d-cb 1:a9858---',
  },
};

export const runTunes: Record<'chase' | 'parkour' | 'crest', Tune> = {
  // RUN! — the signature leap returns in each of the three course sections.
  chase: {
    tonic: 74, mode: 'major', bpm: 150, groove: 'backbeat', lead: 'pulse',
    verse:  '1:.1-36-53 4:4.6-52-4 6:.3-58-65 5:2-57-5.2',
    bridge: '6:6-.3.1u1 2:4-.2.vu2 4:4-68.654 5:2.5.7---',
    chorus: '1:8--5a-98 4:6.8-b-86 2:9-64.2-4 5:75.28---',
  },
  parkour: {
    tonic: 74, mode: 'dorian', bpm: 156, groove: 'crooked', lead: 'pluck',
    verse:  '1:1.36.53. 7:v.25.42. 4:4.68.64. 5:25.725-2',
    bridge: '2:2-6-.42- 4:4-8-.64- 6:6-a-.86- 5:7-5-2.5.',
    chorus: '1:8.5a.98- 4:6.8b.86- 7:7.49.75- 1:3.51.3-1',
  },
  crest: {
    tonic: 74, mode: 'mixolydian', bpm: 164, groove: 'drive', lead: 'pulse',
    verse:  '1:8--5a-98 4:6.8-b-86 6:a--8c-a8 5:9-75.2-5',
    bridge: '4:4-6-8-65 2:6-9-b-96 7:7-9-b-97 5:9-75.579',
    chorus: '1:a---8-95 4:b--a86-8 5:c-b9.759 1:a-958---',
  },
};
