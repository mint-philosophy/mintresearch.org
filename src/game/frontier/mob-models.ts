import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Clay, enamel, lamps } from './models';
import type { MobActor, MobKind } from './mobs';

type V = [number, number, number];
type Rig = Record<string, T.Group>;
const TAU = 2 * Math.PI;
const ivory = 0xfff6dd,
  dark = 0x18232c;

function bone(parent: T.Group, rig: Rig, name: string, x = 0, y = 0, z = 0) {
  const group = new T.Group();
  group.position.set(x, y, z);
  parent.add(group);
  rig[name] = group;
  return group;
}

function star(m: Clay, center: V, ray: number, color: number) {
  const shape = new T.Shape();
  for (let i = 0; i < 16; i++) {
    const radius = i % 2 ? ray * 0.32 : i % 4 ? ray * 0.76 : ray;
    const a = (i * Math.PI) / 8;
    const x = Math.cos(a) * radius,
      y = Math.sin(a) * radius;
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  shape.closePath();
  m.put(new T.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }), color, center);
}

// A songbird with a swept crest, a pair of studio headphones and a golden stage mic.
function claudia(root: T.Group, rig: Rig) {
  const body = bone(root, rig, 'body'),
    head = bone(body, rig, 'head', 0, 1.492, 0.071),
    plum = 0x572754,
    berry = 0xbc3260,
    rose = 0xfb617b,
    peach = 0xffbaa1,
    gold = 0xffb32a,
    coral = 0xe77225,
    ink = 0x201b39,
    light = 0x88ffe5,
    m = new Clay(enamel),
    l = new Clay(lamps);
  m.put(new T.SphereGeometry(1, 24, 15), berry, [0, 0.814, -0.05], [0.52, 0.605, 0.488]);
  m.egg([0, 0.741, 0.131], [0.43, 0.496, 0.38], peach);
  m.egg([0, 0.82, 0.226], [0.376, 0.367, 0.314], ivory);
  for (const s of [-1, 1]) {
    m.egg([s * 0.13, 1.033, 0.454], [0.169, 0.095, 0.079], plum, [0, s * 0.27, s * 0.19]);
    m.egg([s * 0.16, 0.919, 0.459], [0.07, 0.107, 0.034], berry, [0, s * 0.35, s * 0.62]);
  }
  star(m, [0, 1.043, 0.548], 0.107, gold);
  m.finish(body);
  for (const s of [-1, 1]) {
    const leg = bone(body, rig, 'leg' + s, 0.181 * s, 0.364, -0.022);
    m.beam([0, 0, 0], [0.026 * s, -0.267, 0.087], 0.066, coral, 0.059);
    m.egg([0.026 * s, -0.267, 0.113], [0.124, 0.09, 0.173], coral);
    for (let i = -1; i <= 1; i++)
      m.egg([0.026 * s + i * 0.073, -0.281, 0.223], [0.059, 0.072, 0.128 - 0.024 * Math.abs(i)], gold, [
        0,
        i * 0.245,
        0,
      ]);
    m.finish(leg);
    const wing = bone(body, rig, 'wing' + s, s * 0.42, 0.958, 0.036);
    m.egg([s * 0.122, -0.147, 0.023], [0.171, 0.311, 0.204], rose, [0.075, 0, 0.52 * s]);
    // Separate curved flight feathers fan out on the held note.
    for (let i = 0; i < 4; i++) {
      const run = 0.236 + i * 0.083;
      m.tube(
        [
          [s * 0.143, -0.137, 0.009],
          [s * (run - 0.068), -0.33 + i * 0.051, 0.064 - i * 0.039],
          [s * run, -0.536 + i * 0.066, 0.12 - i * 0.045],
          [s * (run + 0.09), -0.596 + 0.069 * i, 0.124 - i * 0.043],
        ],
        [0.067, 0.105, 0.069, 0.005],
        [plum, 0x842456, berry, rose][i]
      );
      m.egg(
        [s * (0.193 + i * 0.018), -0.321 + i * 0.073, 0.18],
        [0.039, 0.044, 0.032],
        i % 2 ? peach : ivory
      );
    }
    m.finish(wing);
  }
  const tail = bone(body, rig, 'tail', 0, 0.595, -0.345);
  for (let i = -2; i <= 2; i++)
    m.tube(
      [
        [0, 0, 0],
        [0.113 * i, 0.078, -0.334],
        [0.18 * i, 0.301, -0.562 + Math.abs(i) * 0.057],
        [0.186 * i, 0.488 - Math.abs(i) * 0.078, -0.726 + Math.abs(i) * 0.066],
      ],
      [0.07, 0.113, 0.096, 0.003],
      [plum, berry, rose, berry, plum][i + 2]
    );
  m.finish(tail);
  m.put(new T.SphereGeometry(1, 32, 20), rose, [0, 0.01, 0], [0.641, 0.575, 0.548]);
  for (const s of [-1, 1]) {
    // A heart-shaped bib frames the forward-facing eyes. Highlights move with the lids.
    m.egg([s * 0.224, -0.018, 0.35], [0.306, 0.326, 0.225], ivory, [0, 0.235 * s, 0.22 * s]);
    m.egg([s * 0.359, -0.135, 0.528], [0.093, 0.049, 0.023], 0xff8993, [0, 0.49 * s, 0.021]);
    m.egg([s * 0.474, -0.105, 0.247], [0.126, 0.091, 0.132], peach);
    m.tube(
      [
        [s * 0.137, 0.254, 0.473],
        [s * 0.227, 0.291, 0.458],
        [s * 0.321, 0.256, 0.425],
      ],
      [0.01, 0.024, 0.005],
      berry
    );
  }
  m.egg([0, -0.174, 0.322], [0.291, 0.25, 0.21], ivory);
  m.egg([0, -0.086, 0.567], [0.138, 0.079, 0.166], gold, [0.15, 0, 0]);
  m.egg([0, -0.127, 0.577], [0.116, 0.038, 0.141], plum, [0.091, 0, 0]);
  m.finish(head);
  const bill = bone(head, rig, 'bill', 0, -0.123, 0.491);
  m.egg([0, -0.042, 0.095], [0.114, 0.065, 0.127], coral);
  m.egg([0, -0.004, 0.094], [0.101, 0.039, 0.111], 0xb12f50);
  m.finish(bill);
  const eyes = bone(head, rig, 'eyes', 0, 0.061, 0),
    singing = bone(head, rig, 'closed', 0, 0.061, 0);
  for (const s of [-1, 1]) {
    const x = s * 0.236;
    m.egg([x, 0, 0.543], [0.135, 0.166, 0.084], ink, [0, s * 0.19, 0]);
    m.egg([x, -0.065, 0.57], [0.107, 0.081, 0.055], 0x763a71, [0, s * 0.19, 0]);
    m.egg([x, 0.026, 0.594], [0.101, 0.123, 0.047], 0x16152b, [0, s * 0.19, 0]);
    l.egg([x - 0.032, 0.088, 0.634], [0.04, 0.044, 0.017], 0xfff9da);
    l.egg([x + 0.053, -0.032, 0.631], [0.017, 0.019, 0.012], 0xffe9b5);
    for (const n of [0, 1])
      m.beam(
        [s * 0.329, 0.069, 0.549],
        [s * (0.407 - 0.047 * n), 0.111 + 0.045 * n, 0.53],
        0.021,
        ink,
        0.004
      );
  }
  m.finish(eyes);
  l.finish(eyes);
  for (const s of [-1, 1])
    m.tube(
      [
        [s * 0.136, -0.023, 0.572],
        [s * 0.219, 0.034, 0.583],
        [s * 0.302, 0.027, 0.567],
        [s * 0.37, -0.013, 0.534],
      ],
      [0.014, 0.029, 0.027, 0.009],
      ink
    );
  m.finish(singing);
  singing.visible = false;
  // Gold-rimmed headphones frame the face in profile and from behind.
  m.tube(
    [
      [-0.658, 0.018, -0.047],
      [-0.507, 0.389, -0.09],
      [0, 0.589, -0.117],
      [0.507, 0.389, -0.09],
      [0.658, 0.018, -0.047],
    ],
    [0.063, 0.067, 0.057],
    ink,
    10
  );
  for (const s of [-1, 1]) {
    for (const [x, radius, width, col] of [
      [0.617, 0.21, 0.117, ink],
      [0.677, 0.19, 0.096, gold],
      [0.717, 0.151, 0.078, plum],
      [0.76, 0.102, 0.022, ink],
    ])
      m.drum([s * x, 0.023, -0.016], radius, radius, width, col, [0, 0, Math.PI / 2], 24);
    for (let i = -1; i <= 1; i++)
      l.rounded([s * 0.774, 0.026, i * 0.05 - 0.016], [0.022, i === 0 ? 0.145 : 0.071, 0.027], 0.01, light);
  }
  m.finish(head);
  l.finish(head);
  const crest = bone(head, rig, 'crest', 0, 0.434, 0.189);
  for (let i = -1; i <= 1; i++) {
    const h = 0.411 - Math.abs(i) * 0.098;
    m.tube(
      [
        [i * 0.121, 0, 0.023],
        [i * 0.141 + 0.045, h * 0.54, 0.031],
        [i * 0.188 - 0.087, h, -0.118],
        [i * 0.198 - 0.236, h + 0.041, -0.397],
      ],
      [0.091, 0.128, 0.092, 0.009],
      [berry, 0xff8d5a, 0xf54a68][i + 1],
      10
    );
  }
  star(m, [-0.302, -0.025, 0.159], 0.123, gold);
  m.finish(crest);
  const mic = bone(body, rig, 'mic', 0.424, 0.928, 0.473);
  m.beam([0.129, -0.247, -0.144], [-0.098, 0.234, 0.202], 0.056, plum, 0.081, 12);
  m.beam([-0.073, 0.181, 0.165], [-0.098, 0.234, 0.202], 0.088, gold, 0.093, 12);
  m.egg([-0.126, 0.289, 0.247], [0.14, 0.154, 0.141], ink);
  for (let i = -1; i <= 1; i++)
    m.rim(
      [-0.126 + i * 0.021, 0.289 - i * 0.041, 0.247 - i * 0.025],
      i === 0 ? 0.143 : 0.13,
      0.01,
      i === 0 ? gold : 0x81728f,
      [Math.PI / 2 + 0.53, 0, 0.42]
    );
  m.finish(mic);
}

function clippedPage(m: Clay, at: V, width: number, angle: number) {
  const page = new T.BoxGeometry(width, width * 1.28, 0.015);
  m.put(page, 0xf5e7c5, at, [1, 1, 1], [0, 0, angle]);
  for (let i = 0; i < 4; i++) {
    const v = new T.Vector3(0, (0.28 - i * 0.115) * width, 0.013).applyAxisAngle(
      new T.Vector3(0, 0, 1),
      angle
    );
    m.box(
      [at[0] + v.x, at[1] + v.y, at[2] + v.z],
      [width * (i ? 0.62 : 0.76), width * 0.035, 0.006],
      i ? 0x85918b : 0x445b61,
      [0, 0, angle]
    );
  }
}

function clawd(root: T.Group, rig: Rig) {
  const body = bone(root, rig, 'body'),
    sculpt = new Clay(enamel),
    glow = new Clay(lamps),
    orange = 0xf58535,
    glaze = 0xffac45,
    petrol = 0x183c47,
    mint = 0x83ffda;
  // A filing crab. The curved carapace carries a thermal printer high enough to
  // see over the grass when the crew is walking away from Minty.
  sculpt.rounded([0, 0.383, 0], [0.983, 0.283, 0.558], 0.107, petrol);
  sculpt.put(new T.SphereGeometry(1, 24, 16), orange, [0, 0.625, 0], [0.589, 0.379, 0.396]);
  sculpt.rounded([0, 0.613, 0.239], [0.879, 0.46, 0.318], 0.14, ivory);
  sculpt.rounded([0, 0.621, 0.301], [0.766, 0.361, 0.249], 0.119, dark);
  sculpt.rounded([0, 0.593, -0.273], [0.778, 0.423, 0.283], 0.098, 0xb54627);
  sculpt.rounded([0, 0.592, -0.326], [0.699, 0.342, 0.224], 0.078, petrol);
  for (const s of [-1, 1]) {
    sculpt.drum([s * 0.494, 0.61, 0], 0.177, 0.177, 0.149, petrol, [0, 0, Math.PI * 0.5], 16);
    sculpt.drum([s * 0.569, 0.61, 0], 0.133, 0.133, 0.052, glaze, [0, 0, Math.PI * 0.5], 16);
    sculpt.tube(
      [
        [0.273 * s, 0.889, 0.212],
        [0.397 * s, 0.895, 0.065],
        [0.415 * s, 0.866, -0.116],
        [0.334 * s, 0.81, -0.248],
      ],
      [0.027, 0.042, 0.03],
      glaze
    );
    sculpt.box([s * 0.273, 0.545, 0.424], [0.066, 0.024, 0.012], 0xfb875f);
    for (let i = 0; i < 3; i++)
      glow.box([s * 0.244, 0.529 + i * 0.062, -0.443], [0.093, 0.026, 0.018], i === 2 ? glaze : mint);
  }
  sculpt.drum([0, 0.6, -0.438], 0.162, 0.162, 0.04, glaze, [Math.PI / 2, 0, 0], 20);
  sculpt.drum([0, 0.6, -0.458], 0.123, 0.123, 0.018, dark, [Math.PI / 2, 0, 0], 20);
  // The little wax seal shows a tick. The page has been filed.
  glow.beam([0.081, 0.594, -0.474], [0.019, 0.54, -0.474], 0.019, mint);
  glow.beam([0.019, 0.54, -0.474], [-0.071, 0.668, -0.474], 0.019, mint);
  sculpt.rounded([0, 0.951, -0.069], [0.566, 0.114, 0.198], 0.042, petrol);
  sculpt.box([0, 1.009, -0.069], [0.447, 0.02, 0.078], dark);
  sculpt.finish(body);
  glow.finish(body);
  const visor = bone(body, rig, 'visor', 0, 0.639, 0.435);
  for (const x of [-0.164, 0.164]) glow.rounded([x, 0, 0], [0.074, 0.146, 0.03], 0.015, mint);
  glow.finish(visor);
  const receipt = bone(body, rig, 'receipt', 0, 0.93, -0.069);
  sculpt.box([0, 0.17, 0], [0.37, 0.392, 0.019], ivory);
  for (let i = 0; i < 4; i++)
    sculpt.box([0, 0.185 + i * 0.046, 0], [i === 3 ? 0.17 : 0.272, i === 3 ? 0.023 : 0.013, 0.031], petrol);
  sculpt.box([-0.119, 0.146, 0], [0.086, 0.027, 0.033], 0xff3828, [0, 0, 0.24]);
  sculpt.finish(receipt);
  for (let j = 0; j < 4; j++) {
    const x = [-0.333, -0.215, 0.214, 0.332][j],
      z = j === 1 || j === 2 ? 0.133 : -0.133;
    const leg = bone(body, rig, 'foot' + j, x, 0.286, z);
    sculpt.beam([0, 0, 0], [x * 0.23, -0.161, 0], 0.075, orange, 0.063);
    sculpt.rounded([x * 0.23, -0.212, 0.017], [0.171, 0.135, 0.209], 0.06, petrol);
    sculpt.finish(leg);
  }
  for (const s of [-1, 1]) {
    const arm = bone(body, rig, 'arm' + s, s * 0.499, 0.478, 0.015);
    sculpt.beam([0, 0, 0], [s * 0.188, 0.034, 0.092], 0.061, petrol);
    sculpt.egg([s * 0.194, 0.041, 0.096], [0.101, 0.078, 0.084], orange);
    for (const p of [-1, 1])
      sculpt.beam(
        [s * 0.193 + p * 0.065, 0.049, 0.095],
        [s * 0.188 + p * 0.046, 0.185, 0.141],
        0.059,
        glaze,
        0.015
      );
    if (s === 1) clippedPage(sculpt, [0.188, 0.216, 0.143], 0.179, -0.175);
    sculpt.finish(arm);
  }
}

function shoggoth(root: T.Group, rig: Rig) {
  // A blob of spilled ink with a smiling theatre mask. The real face is hidden until
  // the mask lifts to warn the player of the approaching ink wave.
  const body = bone(root, rig, 'body'),
    colour = new Clay(enamel),
    glow = new Clay(lamps),
    deep = 0x282150,
    violet = 0x623593,
    periwinkle = 0x9683ef,
    gold = 0xffba42,
    cyan = 0x96fff3;
  const puddle = colour.hull(
    [
      [0.074, 0.002, 0.002],
      [0.115, 0.511, 0.413],
      [0.245, 0.739, 0.637],
      [0.386, 0.783, 0.691],
      [0.646, 0.706, 0.648],
      [0.998, 0.639, 0.561],
      [1.194, 0.552, 0.502],
      [1.358, 0.408, 0.387],
      [1.455, 0.254, 0.236],
      [1.503, 0.019, 0.017],
    ],
    deep,
    32
  );
  const positions = puddle.getAttribute('position'),
    dye = puddle.getAttribute('color'),
    tone = new T.Color(),
    top = new T.Color(violet);
  for (let i = 0; i < positions.count; i++) {
    tone.set(deep).lerp(top, T.MathUtils.smoothstep(positions.getY(i), 0.18, 1.51));
    dye.setXYZ(i, tone.r, tone.g, tone.b);
  }
  for (const s of [-1, 1]) {
    colour.egg([s * 0.181, 1.017, 0.531], [0.109, 0.139, 0.068], dark);
    glow.egg([s * 0.181 - 0.017, 1.061, 0.597], [0.031, 0.034, 0.015], cyan);
    colour.egg([s * 0.259, 0.902, 0.542], [0.074, 0.032, 0.021], 0xfb819e);
    colour.tube(
      [
        [s * 0.289, 1.226, -0.128],
        [s * 0.465, 1.303, -0.152],
        [s * 0.623, 1.436, -0.172],
        [s * 0.65, 1.572, -0.192],
      ],
      [0.095, 0.149, 0.101, 0.019],
      violet,
      10
    );
    colour.egg([s * 0.529, 1.394, -0.05], [0.048, 0.081, 0.025], periwinkle, [0, 0, -s * 0.61]);
    for (let i = 0; i < 4; i++) {
      const a = 0.87 + i * 0.419;
      colour.egg(
        [s * Math.sin(a) * 0.716, 0.575 + 0.087 * Math.sin(i * 2.29), Math.cos(a) * 0.673],
        [0.066, 0.08, 0.029],
        i % 2 ? violet : periwinkle,
        [0, s * a, 0]
      );
    }
  }
  colour.egg([0, 0.848, 0.601], [0.067, 0.071, 0.036], dark);
  colour.egg([0, 0.813, 0.634], [0.041, 0.023, 0.012], 0xe65b86);
  colour.tube(
    [
      [0, 1.389, -0.061],
      [0.089, 1.545, -0.089],
      [0.052, 1.697, -0.115],
      [-0.133, 1.762, -0.151],
    ],
    [0.145, 0.117, 0.084, 0.015],
    violet
  );
  star(colour, [0.02, 1.458, 0.188], 0.078, gold);
  colour.finish(body);
  glow.finish(body);
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7,
      arm = bone(body, rig, 'tendril' + i, Math.sin(a) * 0.429, 0.306, Math.cos(a) * 0.414);
    const length = 0.67 + 0.078 * (i % 3),
      tip = (i % 2 === 0 ? 1 : -1) * 0.25;
    colour.tube(
      [
        [0, 0, 0],
        [0.048, -0.08, 0.229],
        [0.115, -0.172, length * 0.61],
        [tip * 0.76, -0.18, length * 0.94],
        [tip * 1.19, -0.074, length],
        [tip * 1.43, 0.069, length * 0.911],
      ],
      [0.167, 0.181, 0.131, 0.116, 0.073, 0.025],
      deep,
      10
    );
    colour.egg([tip * 1.426, 0.062, length * 0.911], [0.049, 0.061, 0.052], periwinkle);
    colour.finish(arm);
    arm.rotation.y = a;
  }
  const mask = bone(body, rig, 'mask', 0, 0.967, 0.659);
  colour.egg([0, 0, 0], [0.512, 0.416, 0.114], gold);
  colour.egg([0, 0, 0.041], [0.478, 0.385, 0.125], ivory);
  for (const s of [-1, 1]) {
    colour.tube(
      [
        [s * 0.105, 0.051, 0.165],
        [s * 0.186, 0.115, 0.153],
        [s * 0.25, 0.115, 0.142],
        [s * 0.298, 0.056, 0.136],
      ],
      [0.012, 0.027, 0.024, 0.013],
      deep
    );
    colour.egg([s * 0.318, -0.038, 0.136], [0.065, 0.036, 0.014], 0xee7490);
  }
  colour.tube(
    [
      [-0.178, -0.065, 0.163],
      [-0.09, -0.136, 0.164],
      [0, -0.147, 0.166],
      [0.09, -0.136, 0.164],
      [0.178, -0.065, 0.163],
    ],
    [0.009, 0.021, 0.022, 0.021, 0.009],
    deep
  );
  colour.finish(mask);
}

type Puppet = { root: T.Group; rig: Rig };
type Blueprint = { detail: T.Group; distant: T.Mesh };

function construct(kind: MobKind): Blueprint {
  const root = new T.Group(),
    rig: Rig = {};
  if (kind === 'claudia') claudia(root, rig);
  else if (kind === 'clawd') clawd(root, rig);
  else shoggoth(root, rig);
  for (const [name, group] of Object.entries(rig)) group.name = name;
  // A distant village can have several occupied districts on screen. Bake its resting silhouettes into a
  // single draw per resident, while keeping articulated limbs for anyone close enough to approach.
  root.updateMatrixWorld(true);
  const pieces: T.BufferGeometry[] = [];
  let surface: T.Material | T.Material[] | undefined;
  root.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    surface = part.material;
    pieces.push(part.geometry.clone().applyMatrix4(part.matrixWorld));
  });
  const merged = mergeGeometries(pieces);
  if (!merged) throw new Error('Could not combine the distant ' + kind + ' silhouette');
  for (const piece of pieces) piece.dispose();
  const distant = new T.Mesh(merged, surface);
  return { detail: root, distant };
}

function clone(blueprint: Blueprint): Puppet {
  const root = new T.Group(),
    rig: Rig = {},
    lod = new T.LOD(),
    detail = blueprint.detail.clone(true);
  detail.traverse((child) => {
    if (child instanceof T.Group && child.name) rig[child.name] = child;
  });
  lod.addLevel(detail, 0);
  lod.addLevel(blueprint.distant.clone(), 32, 0.12);
  root.add(lod);
  return { root, rig };
}

function poseSinger(r: Rig, a: MobActor, t: number) {
  const singing = a.mode === 'sing' || a.mode === 'guide',
    note = Math.sin(t * 5.4),
    beat = Math.cos(t * 2.7),
    walking = Math.min(1, a.pace / 1.5),
    walk = Math.sin(t * 6.8);
  r.body.position.y = 0.014 + walking * 0.097 * Math.abs(walk) + (singing ? 0.035 * (1 + beat) : 0);
  r.body.rotation.z = (singing ? 0.057 * beat : 0) + walking * 0.047 * walk;
  r.head.rotation.z = singing ? -0.092 + 0.106 * Math.sin(t * 2.7) : 0.053 * Math.sin(t * 1.3);
  r.head.rotation.y = 0.189 * Math.sin(t * (singing ? 1.26 : 0.8));
  r.head.rotation.x = singing ? -0.069 - 0.042 * note : 0.029 * beat;
  r.bill.rotation.x = singing ? 0.17 + Math.abs(note) * 0.51 : 0.032;
  r.crest.rotation.x = 0.089 * beat + 0.086 * walking * walk;
  r.tail.rotation.y = 0.23 * Math.sin(t * 2.7);
  r.closed.visible = (singing && beat > 0.22) || Math.sin(t * 1.6) > 0.997;
  r.eyes.visible = !r.closed.visible;
  r.wing1.rotation.set(-1.05, -0.287, -0.418 + 0.071 * note);
  r.mic.rotation.z = (singing ? 0.182 : -0.434) + 0.087 * note;
  r.mic.position.y = (singing ? 0.957 : 0.867) + 0.031 * note;
  r['wing-1'].rotation.z =
    a.mode === 'guide' ? -0.97 : singing ? -1.16 + 0.68 * beat : 0.118 + walk * 0.11 * walking;
  for (const s of [-1, 1]) r['leg' + s].rotation.x = s * 0.62 * walk * walking;
}

function poseClawd(r: Rig, a: MobActor, t: number) {
  const pace = Math.min(1, a.pace / 1.05),
    beat = t * (a.mode === 'flee' ? 15 : 9.7);
  const rummage = a.mode === 'scavenge';
  r.receipt.rotation.x = -0.28 + Math.sin(t * 5) * 0.12 + pace * Math.sin(beat) * 0.09;
  r.receipt.position.y = 0.93 + (rummage ? 0.064 * Math.sin(t * 4.4) : 0.017 * Math.sin(t * 2));
  r.visor.scale.y = Math.max(0.08, Math.min(1, Math.abs(Math.cos(t * 1.26)) * 12));
  r.body.position.y =
    0.018 + pace * (0.041 + 0.045 * Math.abs(Math.sin(beat))) + (rummage ? 0.024 * Math.sin(t * 4) : 0);
  r.body.rotation.z = 0.025 * Math.sin(t * 1.6) + pace * 0.05 * Math.cos(beat);
  r.body.rotation.x = rummage ? 0.11 + 0.06 * Math.sin(t * 4) : 0.022 * pace;
  for (let j = 0; j < 4; j++) r['foot' + j].rotation.x = pace * 0.58 * Math.sin(beat + (j % 2) * Math.PI);
  r.arm1.rotation.z = 0.14 + (rummage ? 0.45 + 0.31 * Math.sin(t * 4.4) : 0.15 * Math.sin(beat) * pace);
  r['arm-1'].rotation.z = -0.17 - (rummage ? 0.3 + 0.2 * Math.cos(t * 4.4) : 0.15 * Math.cos(beat) * pace);
}

function poseShoggoth(r: Rig, a: MobActor, t: number) {
  const coil = a.mode === 'coil' ? a.meter : a.mode === 'pulse' ? 1 - a.meter : 0;
  const breathe = 0.023 * Math.sin(t * 2.1);
  r.body.position.y = 0.016 + 0.019 * Math.cos(t * 1.61);
  r.body.scale.set(1 + coil * 0.12, 1 + breathe - coil * 0.08, 1 + coil * 0.11);
  r.mask.rotation.z = -0.07 + 0.057 * Math.sin(t * 1.15) - coil * 0.56;
  r.mask.rotation.x = -0.063 - coil * 0.52;
  r.mask.position.y = 0.967 + coil * 0.758 + breathe;
  r.mask.position.x = -coil * 0.289;
  r.mask.position.z = 0.659 + 0.084 * coil;
  for (let i = 0; i < 7; i++) {
    const arm = r['tendril' + i];
    arm.rotation.y = (i * TAU) / 7 + 0.12 * Math.sin(t * 1.7 + i * 1.67) + coil * 0.12;
    arm.rotation.x = 0.096 * Math.sin(t * 2.1 + i) - coil * 0.31;
  }
}

export function createMobView(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'Music-video cast';
  scene.add(root);
  const templates = new Map<MobKind, Blueprint>(),
    puppets = new Map<string, Puppet>();
  const effects = new Map<string, T.Group>(),
    geometry = new Set<T.BufferGeometry>();
  const inkPaint = new T.MeshBasicMaterial({
    color: 0xe8ac97,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  });
  const songPaint = new T.MeshBasicMaterial({ color: 0xffdd9b });
  const rim = new T.TorusGeometry(1, 0.02, 5, 64);
  rim.rotateX(Math.PI / 2);
  geometry.add(rim);
  const shape = new T.Shape();
  shape.moveTo(0.015, 0.035);
  shape.lineTo(0.015, 0.26);
  shape.lineTo(0.14, 0.215);
  shape.lineTo(0.14, 0.14);
  shape.lineTo(0.052, 0.179);
  shape.lineTo(0.052, 0.018);
  shape.bezierCurveTo(0.04, -0.035, -0.068, -0.038, -0.078, 0.014);
  shape.bezierCurveTo(-0.078, 0.051, -0.025, 0.068, 0.015, 0.035);
  shape.closePath();
  const note = new T.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 5 });
  geometry.add(note);
  function update(actors: readonly MobActor[], time: number) {
    const keep = new Set<string>();
    for (const a of actors) {
      keep.add(a.id);
      let p = puppets.get(a.id);
      if (!p) {
        let template = templates.get(a.kind);
        if (!template) {
          template = construct(a.kind);
          templates.set(a.kind, template);
        }
        p = clone(template);
        p.root.userData.entityId = a.id;
        if (a.kind === 'clawd' && a.id.endsWith('-2')) p.root.scale.setScalar(0.77);
        puppets.set(a.id, p);
        root.add(p.root);
        if (a.kind !== 'clawd') {
          const effect = new T.Group();
          if (a.kind === 'shoggoth') effect.add(new T.Mesh(rim, inkPaint));
          else for (let i = 0; i < 3; i++) effect.add(new T.Mesh(note, songPaint));
          // The notes and wave give information but should never receive a pointer hit for their entire area.
          effect.traverse((obj) => {
            obj.raycast = () => {};
          });
          effects.set(a.id, effect);
          root.add(effect);
        }
      }
      p.root.position.set(a.pos.x, a.pos.y, a.pos.z);
      p.root.rotation.y = a.heading;
      const t = time + a.phase;
      if (a.kind === 'claudia') poseSinger(p.rig, a, t);
      else if (a.kind === 'clawd') poseClawd(p.rig, a, t);
      else poseShoggoth(p.rig, a, t);
      const fx = effects.get(a.id);
      if (!fx) continue;
      fx.position.copy(p.root.position);
      if (a.kind === 'shoggoth') {
        fx.visible = a.mode === 'pulse' || a.mode === 'coil';
        if (!fx.visible) continue;
        const ring = fx.children[0];
        ring.scale.setScalar(
          a.mode === 'coil' ? 0.94 + 0.14 * Math.sin(t * 11) : Math.max(0.23, a.meter * 5.2)
        );
        ring.position.y = a.mode === 'coil' ? 0.14 : 0.22;
      } else {
        fx.visible = a.mode === 'sing' || a.mode === 'guide';
        if (!fx.visible) continue;
        fx.children.forEach((n, i) => {
          const phase = (t * 0.49 + i / 3) % 1,
            angle = 0.7 * Math.sin(t * 1.13 + i) + a.heading + i * 1.72;
          n.position.set(
            Math.sin(angle) * (0.23 + phase * 0.54),
            2.49 + phase * 0.72,
            Math.cos(angle) * (0.24 + phase * 0.47)
          );
          n.rotation.set(0, time * 0.9 + i, -0.17 + Math.sin(i + t) * 0.16);
          n.scale.setScalar(1.1 * Math.sin(phase * Math.PI));
        });
      }
    }
    for (const [id, p] of puppets)
      if (!keep.has(id)) {
        p.root.removeFromParent();
        puppets.delete(id);
        effects.get(id)?.removeFromParent();
        effects.delete(id);
      }
  }
  function dispose() {
    root.removeFromParent();
    for (const blueprint of templates.values()) {
      geometry.add(blueprint.distant.geometry);
      blueprint.detail.traverse((o) => {
        if (o instanceof T.Mesh) geometry.add(o.geometry);
      });
    }
    for (const g of geometry) g.dispose();
    inkPaint.dispose();
    songPaint.dispose();
    root.clear();
    puppets.clear();
    templates.clear();
    effects.clear();
    geometry.clear();
  }
  return { root, update, dispose };
}
