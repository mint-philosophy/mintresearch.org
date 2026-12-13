import * as THREE from 'three';
import { Clay, enamel } from './models';

type V = [number, number, number];
const cream = 0xfff4de,
  black = 0x201d2c,
  cocoa = 0x734239,
  white = 0xfffcf3;
const sky = 0x347acc,
  scarlet = 0xed3033,
  wheat = 0xffc46f,
  rust = 0xbc4e22;

// Field marks and proportions follow each bird's illustration in the site aviary.
// Tail pitch is measured up from horizontal. A wren carries its tail above its head.
interface Plumage {
  size: number;
  back: number;
  breast: number;
  crown: number;
  cheek: number;
  wing: number;
  feet: number;
  bill: [length: number, width: number, top: number, lower: number];
  tail: [length: number, pitch: number, colour: number];
}

const plumage = {
  wren: {
    size: 0.91,
    back: rust,
    breast: wheat,
    crown: rust,
    cheek: 0xffc078,
    wing: 0xac421e,
    feet: 0xc5784b,
    bill: [0.166, 0.034, 0x825140, 0xbc895a],
    tail: [0.476, 1.071, rust],
  },
  cardinal: {
    size: 1.03,
    back: 0xd62935,
    breast: scarlet,
    crown: scarlet,
    cheek: scarlet,
    wing: 0xbd2034,
    feet: 0xaf673e,
    bill: [0.14, 0.069, 0xff5e24, 0xe03d20],
    tail: [0.446, -0.387, 0xbd262c],
  },
  bluejay: {
    size: 1.04,
    back: 0x347ad1,
    breast: 0xe8e6ee,
    crown: 0x3276da,
    cheek: white,
    wing: 0x2867c3,
    feet: 0x514046,
    bill: [0.168, 0.047, 0x363443, 0x1a1926],
    tail: [0.459, -0.315, sky],
  },
  chickadee: {
    size: 0.83,
    back: 0x968e91,
    breast: 0xffebc7,
    crown: black,
    cheek: white,
    wing: 0x8c8994,
    feet: 0x594345,
    bill: [0.082, 0.029, 0x58444a, 0x332a30],
    tail: [0.312, -0.116, 0x76717b],
  },
  goldfinch: {
    size: 0.844,
    back: 0xffd628,
    breast: 0xffdf17,
    crown: 0xffda10,
    cheek: 0xffdb11,
    wing: 0x23202c,
    feet: 0xf28953,
    bill: [0.104, 0.045, 0xff8c3f, 0xe77134],
    tail: [0.316, -0.299, black],
  },
  oriole: {
    size: 1,
    back: black,
    breast: 0xff8e13,
    crown: black,
    cheek: black,
    wing: 0x272433,
    feet: 0x574238,
    bill: [0.183, 0.039, 0xb6aa9f, 0x746f73],
    tail: [0.433, -0.237, black],
  },
  bluebird: {
    size: 0.958,
    back: sky,
    breast: 0xf17c2f,
    crown: sky,
    cheek: sky,
    wing: 0x2961bb,
    feet: 0x7e4836,
    bill: [0.113, 0.032, 0x634135, 0x312234],
    tail: [0.341, -0.37, sky],
  },
  robin: {
    size: 1,
    back: 0x80665e,
    breast: 0xe87532,
    crown: 0x6a534d,
    cheek: 0x795d55,
    wing: 0x745b55,
    feet: 0xba7862,
    bill: [0.148, 0.038, 0xffc535, 0xe38a24],
    tail: [0.368, 0.792, 0x695047],
  },
  woodpecker: {
    size: 1.072,
    back: black,
    breast: 0xf2d5af,
    crown: 0xf04834,
    cheek: 0xf2d5af,
    wing: 0x27242a,
    feet: 0x545056,
    bill: [0.185, 0.042, 0x706365, 0x312d37],
    tail: [0.335, -0.65, black],
  },
  nuthatch: {
    size: 0.841,
    back: 0x8498b0,
    breast: white,
    crown: 0x25212a,
    cheek: white,
    wing: 0x7288a5,
    feet: 0x74524b,
    bill: [0.209, 0.027, 0x726673, 0x373440],
    tail: [0.201, 0.009, 0x6b7f99],
  },
} satisfies Record<string, Plumage>;

export type LocalBird = keyof typeof plumage;
const templates = new Map<LocalBird, THREE.Group>();
const poses = new WeakMap<THREE.Group, Record<string, THREE.Group>>();

function joint(parent: THREE.Group, name: string, at: V) {
  const child = new THREE.Group();
  child.name = name;
  child.position.set(...at);
  parent.add(child);
  return child;
}

// Dye the surface itself, so caps and broad wing bars wrap around the feathers in flight.
function feather(
  m: Clay,
  at: V,
  size: V,
  colour: (side: number, height: number, forward: number) => number,
  slices = 20,
  rows = 14,
  longitudinal = false
) {
  const geometry = new THREE.SphereGeometry(1, slices, rows);
  if (longitudinal) geometry.rotateX(Math.PI / 2);
  const positions = geometry.getAttribute('position');
  const colours = new Float32Array(positions.count * 3),
    pigment = new THREE.Color();
  for (let i = 0; i < positions.count; i++)
    pigment
      .setHex(colour(Math.abs(positions.getX(i)), positions.getY(i), positions.getZ(i)))
      .toArray(colours, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  m.put(geometry, white, at, size);
}

function bird(id: LocalBird) {
  const p = plumage[id],
    root = new THREE.Group(),
    frame = joint(root, 'frame', [0, 0, 0]),
    body = joint(frame, 'chest', [0, 0.424, 0]),
    head = joint(body, 'head', [0, 0.25, 0.139]),
    m = new Clay(enamel);
  frame.scale.setScalar(p.size);
  const upright = id === 'woodpecker';
  feather(
    m,
    [0, 0, -0.025],
    [0.241, upright ? 0.305 : 0.259, 0.299],
    (x, y, z) => {
      if (id === 'bluebird' && y < -0.32 && z > -0.46) return white;
      if (id === 'bluejay' && y > 0.164 && y < 0.46 && z > 0.04) return black;
      if (id === 'chickadee' && y > 0.158 && z > 0.26) return black;
      if (id === 'nuthatch' && y < -0.26 && z < -0.51) return 0xd47438;
      if (id === 'oriole' && z > 0.07 && y > 0.37) return black;
      if (upright && y < -0.282 && z > 0.34) return 0xfaac7a;
      if (id === 'chickadee' && x > 0.68 && y < 0.06) return 0xf4bc79;
      return z - y * 0.64 < -0.209 ? p.back : p.breast;
    },
    28,
    20
  );
  m.finish(body);
  feather(
    m,
    [0, 0, 0],
    [0.217, 0.212, 0.212],
    (x, y, z) => {
      if (id === 'goldfinch' && y > 0.388 && z > 0.058) return black;
      if (id === 'cardinal' && z > 0.655 + y * 0.466 && y < 0.283) return black;
      if (id === 'bluejay' && z < -0.176 && z > -0.56 && y < 0.29) return black;
      if (id === 'wren' && z < 0.09 && y > -0.089) return rust;
      if (id === 'woodpecker') return y > 0.52 + 0.49 * z || z < -0.579 ? p.crown : p.cheek;
      if (id === 'nuthatch' || id === 'chickadee') {
        if (id === 'chickadee' && z > 0.421 && y < -0.463) return black;
        return y > 0.287 - 0.17 * z || z < -0.736 ? p.crown : p.cheek;
      }
      if (id === 'bluebird' && y < -0.382 && z > 0.198) return p.breast;
      if (id === 'robin' && y < -0.438 && z > 0.262) return p.breast;
      return y > 0.27 || (x < 0.95 && z < -0.24) ? p.crown : p.cheek;
    },
    32,
    22
  );
  if (id === 'cardinal' || id === 'bluejay') {
    for (let i = 0; i < 3; i++)
      m.tube(
        [
          [0, 0.139 - i * 0.056, 0.039],
          [0, 0.205 - i * 0.058, -0.038],
          [0, 0.273 - i * 0.063, -0.167],
          [0, 0.349 - i * 0.082, -0.221 - i * 0.023],
        ],
        [0.103, 0.096 - i * 0.013, 0.049, 0.004],
        i ? p.back : p.crown,
        10
      );
  }
  const eyes = joint(head, 'eyes', [0, 0.006, 0]);
  for (const s of [-1, 1]) {
    if (id === 'wren' || id === 'robin') {
      m.tube(
        [
          [s * 0.071, 0.099, 0.171],
          [s * 0.139, 0.101, 0.138],
          [s * 0.192, 0.084, 0.047],
          [s * 0.199, 0.061, -0.074],
          [s * 0.123, 0.034, -0.164],
        ],
        id === 'wren' ? [0.011, 0.024, 0.024, 0.019, 0.004] : [0.003, 0.017, 0.013, 0.003, 0.001],
        cream
      );
    }
    if (id === 'wren')
      m.tube(
        [
          [s * 0.134, 0.032, 0.152],
          [s * 0.192, 0.035, 0.087],
          [s * 0.213, 0.029, -0.028],
        ],
        [0.023, 0.028, 0.006],
        0x76371d
      );
  }
  const [len, radius, upper, lower] = p.bill;
  const rise = id === 'wren' ? -0.038 : id === 'nuthatch' ? 0.026 : 0.002;
  m.tube(
    [
      [0, -0.023, 0.161],
      [0, -0.017, 0.213],
      [0, -0.018, 0.203 + len * 0.5],
      [0, -0.021 + rise, 0.203 + len],
    ],
    [radius * 0.85, radius, radius * 0.56, 0.003],
    upper,
    12
  );
  m.finish(head);
  const lowerBeak = joint(head, 'bill', [0, -0.019 - radius * 0.74, 0.19]);
  m.tube(
    [
      [0, 0, 0],
      [0, -radius * 0.2, len * 0.29],
      [0, radius * 0.16 + rise * 0.53, len * 0.76],
      [0, radius * 0.52 + rise, len],
    ],
    [radius * 0.79, radius * 0.621, radius * 0.331, 0.003],
    lower,
    10
  );
  m.finish(lowerBeak);
  for (const s of [-1, 1]) {
    m.egg(
      [s * 0.124, 0, 0.152],
      [0.056, 0.059, 0.035],
      id === 'oriole' || id === 'cardinal' ? 0xdca87b : cocoa,
      [0, s * 0.64, 0]
    );
    m.egg([s * 0.132, 0, 0.165], [0.051, 0.055, 0.034], 0x171324, [0, s * 0.64, 0]);
    m.put(new THREE.SphereGeometry(1, 8, 6), white, [s * 0.143 - 0.009, 0.021, 0.194], [0.016, 0.016, 0.013]);
    m.put(new THREE.SphereGeometry(1, 8, 5), cream, [s * 0.15 + 0.007, -0.016, 0.191], [0.008, 0.008, 0.008]);
  }
  m.finish(eyes);
  const tail = joint(body, 'tail', id === 'wren' ? [0, 0.029, -0.284] : [0, -0.026, -0.251]);
  const [length, pitch, base] = p.tail;
  tail.rotation.x = pitch;
  tail.userData.pitch = pitch;
  for (let i = -1; i <= 1; i++) {
    feather(
      m,
      [i * 0.052, 0, -length * 0.46],
      [0.049, 0.026, length * 0.56],
      (_, __, z) => {
        if (id === 'wren' && Math.cos((z + 0.096) * Math.PI * 4) > 0.515) return wheat;
        if (id === 'bluejay') return z < -0.72 ? white : Math.cos(z * Math.PI * 3) > 0.82 ? black : base;
        if (id === 'oriole' && i) return p.breast;
        return base;
      },
      8,
      id === 'wren' || id === 'bluejay' ? 30 : 12,
      true
    );
  }
  m.finish(tail);
  for (const s of [-1, 1]) {
    const shoulder = joint(body, 'shoulder' + s, [s * 0.188, 0.104, 0.083]);
    const wing = joint(shoulder, 'wing' + s, [0, 0, 0]);
    function bars(_: number, _y: number, z: number) {
      if (id === 'woodpecker') return Math.cos((z - 0.118) * Math.PI * 4) > 0.269 ? white : p.wing;
      if (id === 'bluejay' || id === 'goldfinch')
        return Math.abs(z - 0.24) < 0.119 || Math.abs(z + 0.398) < 0.11 ? white : p.wing;
      if (id === 'oriole' && Math.abs(z + 0.012) < 0.142) return white;
      if (id === 'wren' || id === 'robin')
        return Math.abs(z - 0.12) < 0.082 || Math.abs(z + 0.294) < 0.089
          ? id === 'wren'
            ? wheat
            : cream
          : p.wing;
      return p.wing;
    }
    for (let i = 0; i < 3; i++) {
      const l = 0.244 - i * 0.026;
      feather(
        m,
        [s * (0.004 + i * 0.013), -0.047 - i * 0.053, -l],
        [0.036, 0.067, l],
        bars,
        8,
        id === 'woodpecker' ? 31 : 18,
        true
      );
    }
    feather(
      m,
      [s * 0.038, -0.066, -0.094],
      [0.049, 0.117, 0.167],
      (_x, y, z) => {
        if (id === 'woodpecker') return Math.cos(z * 7.85) > 0.396 ? white : p.wing;
        if (id === 'oriole' && Math.abs(z + 0.263) < 0.248) return white;
        if (id === 'bluejay' && z < -0.613) return white;
        if ((id === 'robin' || id === 'wren') && z < -0.657) return id === 'wren' ? wheat : cream;
        if (id === 'goldfinch' && y < -0.491) return white;
        return p.wing;
      },
      14,
      id === 'woodpecker' ? 25 : 15,
      true
    );
    m.finish(wing);
    const leg = joint(body, 'leg' + s, [s * 0.083, -0.18, 0.018]);
    m.tube(
      [
        [0, 0, 0],
        [s * 0.016, -0.112, -0.038],
        [s * 0.009, -0.211, 0.002],
      ],
      [0.023, 0.016, 0.019],
      p.feet
    );
    for (const i of [-1, 0, 1]) {
      m.tube(
        [
          [s * 0.009, -0.211, 0.002],
          [s * 0.009 + i * 0.026, -0.215, 0.055],
          [s * 0.009 + i * 0.058, -0.234, 0.136 - Math.abs(i) * 0.039],
        ],
        [0.018, 0.014, 0.007],
        p.feet,
        7,
        true
      );
    }
    m.finish(leg);
  }
  return root;
}

export function makeLocalBird(id: LocalBird): THREE.Group {
  if (!templates.has(id)) templates.set(id, bird(id));
  const root = templates.get(id)!.clone(true);
  const parts: Record<string, THREE.Group> = {};
  root.traverse((p) => {
    if (p instanceof THREE.Group && p.name) parts[p.name] = p;
  });
  poses.set(root, parts);
  poseLocalBird(root, 0, 0, 0);
  return root;
}

export function poseLocalBird(root: THREE.Group, time: number, flight: number, excited: number): void {
  const r = poses.get(root);
  if (!r) return;
  const bob = Math.sin(time * 3.7),
    trill = Math.sin(time * 14.5),
    perch = 1 - flight,
    blink = Math.abs(Math.sin(time * 0.903 + 0.64 + 0.25 * Math.sin(time * 2.3)));
  r.chest.position.y = 0.424 + 0.013 * bob * perch + 0.041 * Math.abs(trill) * excited * perch;
  r.chest.rotation.x = 0.36 * flight;
  r.head.rotation.x = -0.254 * flight - (0.043 + excited * 0.092) * bob - excited * 0.102;
  r.head.rotation.y = perch * 0.253 * Math.sin(time * 1.89);
  r.head.rotation.z = perch * (0.081 + excited * 0.122) * Math.sin(time * 2.17);
  r.eyes.scale.y = Math.max(0.059, Math.min(1, blink * 13));
  r.bill.rotation.x = excited * (0.089 + 0.372 * Math.abs(trill));
  r.tail.rotation.x = r.tail.userData.pitch * perch + 0.053 * bob + excited * 0.151 * Math.sin(time * 9);
  r.tail.rotation.y = perch * 0.081 * Math.sin(time * 3.33);
  for (const s of [-1, 1]) {
    const wing = r['wing' + s],
      shoulder = r['shoulder' + s];
    const spread = flight * 1.39 + excited * perch * (0.29 + 0.138 * trill);
    // Unfold the primaries along the local axis before flapping at the shoulder.
    shoulder.rotation.set(-0.28 * perch, -s * spread, s * flight * (0.081 + 0.882 * trill), 'ZYX');
    wing.rotation.z = -s * flight * 1.39;
    wing.scale.z = 1 + flight * 0.61;
    r['leg' + s].rotation.x = flight * 1.28;
    r['leg' + s].position.y = -0.18 + flight * 0.094 - 0.013 * bob * perch;
  }
}
