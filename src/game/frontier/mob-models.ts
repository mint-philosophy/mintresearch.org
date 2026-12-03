import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Clay } from './models';
import type { MobActor, MobKind } from './mobs';

type V = [number, number, number];
type Rig = Record<string, T.Group>;
const TAU = 2 * Math.PI;
const clay = 0xd97757,
  hair = 0x23222b,
  hairLight = 0x444452,
  skin = 0xf2c9ba;
const shirt = 0xfff6dd,
  skirt = 0x262c37,
  silver = 0xafc8cc,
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

// The bob wraps behind the chin. The shorter front cut leaves the face and blue-grey eyes exposed.
function haircut(head: T.Group) {
  const m = new Clay();
  const segments = 40;
  const vertices: number[] = [],
    faces: number[] = [];
  const layers = [
    [0, 0.351, 0.29],
    [0.3, 0.37, 0.305],
    [0.58, 0.349, 0.303],
    [0.78, 0.282, 0.257],
    [0.94, 0.148, 0.161],
    [1, 0.005, 0.006],
  ];
  const hairPoint = (angle: number, layer: number): V => {
    const [t, rx, rz] = layers[layer];
    const aperture = T.MathUtils.smoothstep(Math.cos(angle), 0.55, 0.73);
    const hem = 0.042 + aperture * (0.39 + 0.01 * Math.cos(angle * 12));
    return [Math.sin(angle) * rx, hem + t * (0.697 - hem), Math.cos(angle) * rz - 0.007];
  };
  for (let k = 0; k < layers.length; k++) {
    for (let j = 0; j < segments; j++) {
      vertices.push(...hairPoint((j * TAU) / segments, k));
      if (k) {
        const a = (k - 1) * segments + j,
          b = (k - 1) * segments + ((j + 1) % segments);
        faces.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
  }
  m.surface(vertices, faces, hair);
  // One uninterrupted clay streak on the performer's right. The opposite side takes the eight-pointed clip.
  const strip: number[] = [],
    tri: number[] = [];
  for (let k = 0; k < layers.length - 1; k++) {
    for (const angle of [-0.64 + k * 0.035, -0.37 + k * 0.035]) {
      const [x, y, z] = hairPoint(angle, k);
      strip.push(x * 1.019 - 0.001, y + 0.005, z * 1.019);
    }
    if (k) tri.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
  }
  m.surface(strip, tri, clay);
  for (const side of [-1, 1]) {
    m.egg([side * 0.287, 0.263, 0.029], [0.07, 0.229, 0.156], hair, [0.06, 0, side * 0.035]);
    m.tube(
      [
        [side * 0.314, 0.09, 0.127],
        [side * 0.344, 0.28, 0.132],
        [side * 0.313, 0.51, 0.15],
      ],
      [0.009, 0.012, 0.003],
      hairLight,
      5
    );
  }
  star(m, [0.268, 0.468, 0.192], 0.092, clay);
  m.finish(head);
}

function claudia(root: T.Group, rig: Rig) {
  const body = bone(root, rig, 'body');
  const dress = new Clay();
  // Puff sleeves, fitted white shirt and a tagged black pleated skirt from the Escape Velocity stage look.
  dress.hull(
    [
      [0.98, 0.18, 0.14],
      [1.07, 0.19, 0.146],
      [1.29, 0.198, 0.159],
      [1.48, 0.295, 0.191],
      [1.58, 0.305, 0.159],
      [1.66, 0.11, 0.092],
    ],
    shirt,
    16
  );
  dress.drum([0, 1.671, 0], 0.09, 0.1, 0.145, skin);
  dress.tube(
    [
      [-0.105, 1.64, 0.041],
      [-0.059, 1.555, 0.157],
      [0.005, 1.61, 0.151],
      [0.067, 1.54, 0.151],
      [0.111, 1.636, 0.04],
    ],
    [0.016, 0.018, 0.012, 0.016, 0.015],
    0xbec4b8,
    6
  );
  dress.tube(
    [
      [0, 1.58, 0.161],
      [0, 1.492, 0.194],
      [0, 1.357, 0.169],
      [0, 1.196, 0.151],
    ],
    [0.01, 0.008, 0.008, 0.006],
    0xd6d2c0,
    6
  );
  for (const [y, z] of [
    [1.498, 0.195],
    [1.397, 0.177],
    [1.294, 0.162],
    [1.19, 0.152],
  ])
    dress.egg([0.016, y, z], [0.011, 0.011, 0.008], 0x707c7d);
  for (const side of [-1, 1]) {
    dress.tube(
      [
        [side * 0.165, 1.508, 0.158],
        [side * 0.126, 1.423, 0.172],
        [side * 0.101, 1.27, 0.151],
        [side * 0.128, 1.09, 0.118],
      ],
      [0.006, 0.009, 0.005, 0.004],
      0xdcd8c5,
      5
    );
    dress.box([side * 0.14, 1.526, 0.166], [0.111, 0.018, 0.012], 0xd3d3bf, [0, side * 0.32, side * 0.17]);
  }
  dress.hull(
    [
      [0.784, 0.34, 0.239],
      [0.803, 0.35, 0.247],
      [1.015, 0.246, 0.181],
      [1.08, 0.193, 0.147],
    ],
    skirt,
    20
  );
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14;
    dress.beam(
      [Math.sin(a) * 0.214, 1.035, Math.cos(a) * 0.16],
      [Math.sin(a) * 0.34, 0.803, Math.cos(a) * 0.239],
      0.012,
      i % 2 ? 0x424653 : 0x353d4a,
      0.022,
      4
    );
  }
  dress.hull(
    [
      [1.026, 0.222, 0.167],
      [1.085, 0.198, 0.151],
    ],
    0x141b26,
    16
  );
  dress.box([0, 1.062, 0.166], [0.102, 0.061, 0.022], silver);
  dress.box([0, 1.062, 0.18], [0.069, 0.032, 0.013], skirt);
  dress.tube(
    [
      [0.202, 1.055, 0.06],
      [0.249, 0.973, 0.093],
      [0.271, 0.904, 0.103],
    ],
    [0.009, 0.008, 0.006],
    silver,
    6
  );
  dress.box([0.275, 0.84, 0.107], [0.095, 0.161, 0.019], 0xf3dfb6, [0, 0, -0.12]);
  dress.box([0.274, 0.856, 0.12], [0.054, 0.012, 0.006], skirt, [0, 0, -0.12]);
  dress.finish(body);
  for (const s of [-1, 1]) {
    const leg = bone(body, rig, 'leg' + s, s * 0.143, 0.91, 0);
    const m = new Clay();
    m.beam([0, -0.02, 0], [s * 0.021, -0.428, 0.012], 0.093, skin, 0.066, 10);
    m.beam([s * 0.021, -0.389, 0.01], [s * 0.022, -0.782, -0.007], 0.074, 0x383e47, 0.052, 10);
    m.beam([s * 0.021, -0.388, 0.01], [s * 0.021, -0.409, 0.01], 0.076, 0x282e38, 0.076, 10);
    m.egg([s * 0.023, -0.797, 0.055], [0.099, 0.072, 0.163], 0x20282f);
    m.box([s * 0.023, -0.844, 0.056], [0.176, 0.039, 0.25], 0x38434a);
    m.beam([s * 0.022, -0.61, 0], [s * 0.022, -0.632, 0], 0.079, 0x737e81, 0.077, 10);
    m.finish(leg);
    const limb = bone(body, rig, 'arm' + s, s * 0.283, 1.5, 0);
    const sleeve = new Clay();
    sleeve.egg([s * 0.026, -0.015, 0.003], [0.125, 0.14, 0.122], shirt, [0, 0, s * 0.25]);
    sleeve.beam([s * 0.053, -0.076, 0.006], [s * 0.052, -0.111, 0.01], 0.094, 0xbcc7bb, 0.081, 10);
    sleeve.beam([s * 0.054, -0.109, 0.011], [s * 0.09, -0.298, 0.026], 0.069, skin, 0.053, 12);
    sleeve.finish(limb);
    const fore = bone(limb, rig, 'fore' + s, s * 0.09, -0.3, 0.029);
    const hand = new Clay();
    hand.beam([0, 0.012, 0], [s * 0.005, -0.174, 0.093], 0.054, skin, 0.041, 11);
    hand.egg([s * 0.005, -0.2, 0.111], [0.054, 0.074, 0.044], skin, [0.24, 0, s * 0.1]);
    hand.beam([-s * 0.035, -0.174, 0.123], [-s * 0.065, -0.202, 0.152], 0.021, skin, 0.015, 8);
    hand.finish(fore);
  }
  const head = bone(body, rig, 'head', 0, 1.685, 0.01),
    face = new Clay();
  face.hull(
    [
      [0.018, 0.086, 0.088, 0.059],
      [0.068, 0.155, 0.142, 0.043],
      [0.144, 0.229, 0.209, 0.029],
      [0.245, 0.277, 0.248, 0.015],
      [0.362, 0.286, 0.251, 0.006],
      [0.49, 0.263, 0.228],
      [0.596, 0.175, 0.171],
      [0.621, 0.072, 0.08],
    ],
    skin,
    18
  );
  face.egg([0, 0.237, 0.253], [0.041, 0.06, 0.042], 0xe7ad9c);
  for (const side of [-1, 1]) {
    face.tube(
      [
        [side * 0.051, 0.379, 0.24],
        [side * 0.127, 0.397, 0.226],
        [side * 0.211, 0.37, 0.185],
      ],
      [0.012, 0.018, 0.006],
      hair,
      6
    );
    face.egg([side * 0.279, 0.239, 0.001], [0.052, 0.082, 0.034], skin);
    for (const [x, y, z] of [
      [0.082, 0.244, 0.253],
      [0.121, 0.229, 0.239],
      [0.153, 0.248, 0.22],
      [0.181, 0.238, 0.209],
    ])
      face.egg([x * side, y, z], [0.007, 0.005, 0.005], 0xba817b);
  }
  face.tube(
    [
      [0.309, 0.328, -0.035],
      [0.321, 0.256, 0.088],
      [0.284, 0.175, 0.189],
      [0.173, 0.144, 0.251],
      [0.115, 0.14, 0.266],
    ],
    [0.021, 0.017, 0.012, 0.009, 0.009],
    dark,
    8
  );
  face.egg([0.104, 0.139, 0.267], [0.026, 0.014, 0.014], dark);
  face.finish(head);
  for (const side of [-1, 1]) {
    const eye = bone(head, rig, 'eye' + side, side * 0.132, 0.313, 0.222);
    const m = new Clay();
    eye.rotation.y = side * 0.36;
    m.egg([0, 0, 0], [0.072, 0.025, 0.018], 0xfcf5df);
    m.egg([0, -0.002, 0.015], [0.024, 0.023, 0.01], 0x566e77);
    m.egg([0, 0, 0.021], [0.011, 0.015, 0.006], dark);
    m.egg([-0.006, 0.009, 0.027], [0.005, 0.005, 0.003], 0xfbf3d9);
    m.tube(
      [
        [-0.073, 0.001, 0],
        [-0.045, 0.026, 0.009],
        [0.019, 0.027, 0.014],
        [0.072, 0.009, 0],
      ],
      [0.004, 0.007, 0.006, 0.004],
      dark,
      5
    );
    m.finish(eye);
  }
  const mouth = bone(head, rig, 'mouth', 0, 0.147, 0.235),
    lips = new Clay();
  lips.egg([0, 0, 0], [0.064, 0.027, 0.014], 0x814d54);
  lips.egg([0, -0.018, 0.008], [0.038, 0.009, 0.006], 0xe7a8a2);
  lips.finish(mouth);
  haircut(head);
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
    sculpt = new Clay();
  // Four low feet, two slit eyes, rectangular watercolor-orange body and little block arms.
  const outline = new T.Shape();
  outline.moveTo(-0.58, 0.27);
  outline.lineTo(-0.581, 0.82);
  outline.lineTo(-0.548, 0.872);
  outline.lineTo(0.546, 0.878);
  outline.lineTo(0.587, 0.843);
  outline.lineTo(0.584, 0.284);
  outline.lineTo(0.55, 0.246);
  outline.lineTo(-0.532, 0.246);
  outline.closePath();
  const solid = new T.ExtrudeGeometry(outline, {
    depth: 0.54,
    bevelEnabled: true,
    bevelThickness: 0.027,
    bevelSize: 0.024,
    bevelSegments: 1,
    curveSegments: 2,
  });
  solid.translate(0, 0, -0.27);
  sculpt.put(solid, 0xd57d56);
  sculpt.box([0, 0.874, -0.012], [1.066, 0.018, 0.483], 0xe79568);
  sculpt.box([-0.504, 0.843, 0.29], [0.14, 0.025, 0.014], 0xe99466);
  for (const x of [-0.251, 0.222]) {
    sculpt.box([x, 0.642, 0.298], [0.099, 0.186, 0.038], 0x342e30);
    sculpt.box([x - 0.02, 0.716, 0.321], [0.04, 0.014, 0.006], 0x70625c);
  }
  sculpt.box([0.563, 0.405, -0.061], [0.069, 0.201, 0.279], 0x765647, [0, 0, -0.09]);
  sculpt.box([0.603, 0.495, -0.053], [0.019, 0.039, 0.245], 0xb69469);
  for (const [x, y, z, r] of [
    [-0.46, 0.398, 0.297, 0.014],
    [-0.41, 0.412, 0.297, 0.011],
    [0.425, 0.378, 0.297, 0.014],
  ])
    sculpt.box([x, y, z], [r * 1.4, r, 0.008], 0xb9674c);
  sculpt.finish(body);
  for (let j = 0; j < 4; j++) {
    const x = [-0.455, -0.204, 0.158, 0.426][j],
      z = j === 1 || j === 3 ? 0.156 : -0.12;
    const leg = bone(body, rig, 'foot' + j, x, 0.286, z),
      m = new Clay();
    m.box([0, -0.133, 0], [0.14, 0.272, 0.162], j % 2 ? 0xd77e56 : 0xc57251);
    m.box([0, -0.264, 0.016], [0.151, 0.031, 0.18], 0xae654f);
    m.finish(leg);
  }
  for (const s of [-1, 1]) {
    const arm = bone(body, rig, 'arm' + s, s * 0.562, 0.578, 0.015),
      m = new Clay();
    m.box([s * 0.105, -0.021, 0], [0.223, 0.121, 0.157], 0xe39469, [0, 0, s * 0.08]);
    m.box([s * 0.185, 0.015, 0.016], [0.094, 0.109, 0.138], 0xf2ac78);
    if (s === 1) {
      clippedPage(m, [0.217, 0.061, 0.116], 0.186, -0.2);
      m.box([0.23, 0.17, 0.132], [0.096, 0.035, 0.013], 0x58585c, [0, 0, -0.2]);
    }
    m.finish(arm);
  }
}

function shoggoth(root: T.Group, rig: Rig) {
  const body = bone(root, rig, 'body'),
    mass = new Clay();
  const hide = [0x274249, 0x344953, 0x33384a, 0x3f4559, 0x26484d];
  const lobes: { matrix: T.Matrix4; inverse: T.Matrix4 }[] = [];
  function lobe(at: V, size: V, color: number, rotation: V = [0, 0, 0]) {
    const matrix = new T.Matrix4().compose(
      new T.Vector3(...at),
      new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
      new T.Vector3(...size)
    );
    lobes.push({ matrix, inverse: matrix.clone().invert() });
    mass.egg(at, size, color, rotation);
  }
  // Anchor eyes and oily ridges to the *exposed* surface, including the lobes that overlap them.
  function surface(x: number, y: number) {
    let z = -0.18;
    const unit = new T.Sphere(new T.Vector3(), 1);
    for (const l of lobes) {
      const ray = new T.Ray(new T.Vector3(x, y, 3), new T.Vector3(0, 0, -1)).applyMatrix4(l.inverse);
      const hit = ray.intersectSphere(unit, new T.Vector3());
      if (hit) z = Math.max(z, hit.applyMatrix4(l.matrix).z);
    }
    return z;
  }
  lobe([0, 0.49, 0], [0.75, 0.49, 0.64], hide[0]);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399,
      h = 0.34 + 0.07 * (i % 4);
    lobe(
      [Math.sin(a) * 0.49, 0.39 + (i % 3) * 0.16, Math.cos(a) * 0.4],
      [0.29 + 0.035 * (i % 3), h, 0.276],
      hide[i % hide.length],
      [0.1 * Math.sin(a), a, 0.16 * Math.cos(a)]
    );
  }
  lobe([-0.17, 1.0, 0.02], [0.53, 0.59, 0.48], hide[1], [-0.06, 0, -0.18]);
  lobe([0.235, 0.93, 0.037], [0.352, 0.428, 0.391], hide[2]);
  for (const [x, y, sz] of [
    [-0.47, 1.23, 0.109],
    [-0.254, 1.43, 0.078],
    [0.153, 1.335, 0.093],
    [0.341, 1.019, 0.104],
    [-0.57, 0.76, 0.079],
    [-0.1, 1.08, 0.12],
    [0.494, 0.66, 0.086],
    [0.048, 0.742, 0.097],
    [0.272, 0.574, 0.061],
  ]) {
    const z = surface(x, y);
    mass.egg([x, y, z], [sz * 1.23, sz, sz * 0.61], 0x46424a);
    mass.egg([x, y, z + sz * 0.4], [sz * 0.88, sz * 0.74, sz * 0.62], 0xe8b87c);
    mass.egg([x + sz * 0.055, y, z + sz * 0.94], [sz * 0.28, sz * 0.54, sz * 0.21], 0x412f3d);
    mass.egg([x - sz * 0.19, y + sz * 0.24, z + sz * 1.08], [sz * 0.16, sz * 0.16, sz * 0.12], 0xf9efd9);
  }
  for (const [x, y, span, col] of [
    [-0.4, 0.56, 0.14, 0x64767c],
    [0.49, 0.827, 0.11, 0x7b7580],
    [-0.35, 1.07, 0.11, 0x697d78],
    [0.15, 0.425, 0.19, 0x637f7c],
    [0.28, 1.122, 0.075, 0x7c7980],
  ]) {
    const points: V[] = [];
    for (let j = 0; j < 4; j++) {
      const xp = x + (j * span) / 3,
        yp = y + 0.019 * Math.sin(j * 0.95);
      points.push([xp, yp, surface(xp, yp) + 0.009]);
    }
    mass.tube(points, [0.007, 0.016, 0.011, 0.002], col, 5);
  }
  mass.tube(
    [
      [-0.6, 1.05, 0.1],
      [-0.61, 0.972, 0.32],
      [-0.34, 0.915, 0.486],
      [0.04, 0.85, 0.523],
      [0.4, 0.844, 0.349],
      [0.54, 0.86, 0.12],
    ],
    [0.027, 0.029, 0.024, 0.025, 0.028, 0.02],
    0x7a7280,
    7
  );
  clippedPage(mass, [-0.618, 0.531, 0.425], 0.25, 0.33);
  mass.finish(body);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU,
      arm = bone(body, rig, 'tendril' + i, Math.sin(a) * 0.35, 0.4, Math.cos(a) * 0.31);
    const m = new Clay();
    const length = 0.73 + 0.1 * (i % 3);
    const tip = (i % 2 === 0 ? 1 : -1) * 0.29;
    m.tube(
      [
        [0, 0, 0],
        [0.12, -0.16, 0.23],
        [0.16, -0.235, length * 0.56],
        [0.049, -0.29, length * 0.9],
        [tip, -0.2, length],
        [tip * 1.3, -0.115, length * 0.92],
      ],
      [0.148, 0.14, 0.099, 0.066, 0.038, 0.009],
      hide[(i + 1) % hide.length],
      9
    );
    for (let j = 0; j < 3; j++)
      m.egg(
        [0.087 - j * 0.012, -0.144 - j * 0.046, 0.29 + j * 0.117],
        [0.048 - j * 0.007, 0.019, 0.056 - j * 0.006],
        0x668183
      );
    m.finish(arm);
    arm.rotation.y = a;
  }
  // The little porcelain party mask rides on a separate joint. The wash starts only after it tips up.
  const mask = bone(body, rig, 'mask', -0.062, 1.01, 0.584),
    m = new Clay();
  m.egg([0, 0, 0], [0.299, 0.279, 0.078], 0xf0ddb2, [0, 0, -0.05]);
  m.egg([0, 0.004, 0.029], [0.278, 0.25, 0.075], 0xf5e8c7);
  for (const x of [-0.106, 0.106]) m.egg([x, 0.057, 0.097], [0.027, 0.039, 0.014], 0x423f43);
  m.tube(
    [
      [-0.148, -0.037, 0.089],
      [-0.09, -0.098, 0.093],
      [0, -0.115, 0.102],
      [0.09, -0.092, 0.093],
      [0.15, -0.035, 0.087],
    ],
    [0.011, 0.012, 0.011, 0.012, 0.007],
    0x4c4142,
    7
  );
  m.egg([0.212, -0.034, 0.075], [0.041, 0.015, 0.009], 0xdba892);
  m.egg([-0.201, -0.035, 0.076], [0.041, 0.015, 0.009], 0xdba892);
  m.finish(mask);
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
  const sine = Math.sin(t * 2.6),
    walk = t * (a.pace > 1.0 ? 6.8 : 3.35),
    walking = Math.min(1, a.pace / 1.5);
  const singing = a.mode === 'sing' || a.mode === 'guide';
  r.body.position.y = 0.027 + walking * 0.041 * Math.abs(Math.cos(walk)) + (singing ? 0.018 * sine : 0);
  r.body.rotation.z = (singing ? 0.035 * sine : 0) + walking * 0.024 * Math.sin(walk);
  r.head.rotation.z = singing ? -0.065 + 0.07 * Math.sin(t * 1.8) : 0.03 * Math.sin(t * 1.3);
  r.head.rotation.y = singing ? 0.12 * Math.sin(t * 1.26) : 0.12 * Math.sin(t * 0.8);
  r.head.rotation.x = singing ? -0.045 - 0.035 * Math.cos(t * 2.5) : 0.015;
  for (const s of [-1, 1]) {
    r['leg' + s].rotation.x = s * 0.49 * Math.sin(walk) * walking;
    r['eye' + s].scale.y = (singing && Math.sin(t * 2.6) > 0.58) || Math.sin(t * 1.6) > 0.997 ? 0.17 : 1;
    const arm = r['arm' + s],
      fore = r['fore' + s];
    arm.rotation.x = -0.14 - s * Math.sin(walk) * walking * 0.3;
    arm.rotation.z = s * (0.07 + 0.025 * sine);
    fore.rotation.x = -0.23;
    fore.rotation.z = 0;
  }
  if (singing) {
    r.arm1.rotation.z = 0.98 + 0.08 * sine;
    r.arm1.rotation.x = -0.26;
    r.fore1.rotation.z = 1.91;
    r.fore1.rotation.x = -0.39;
    r['arm-1'].rotation.z = a.mode === 'guide' ? -0.5 : -0.29;
    r['arm-1'].rotation.x = a.mode === 'guide' ? -1.17 : -0.37 - 0.23 * sine;
    r['fore-1'].rotation.x = -0.26;
  }
  r.mouth.scale.y = singing ? 0.5 + Math.abs(Math.sin(t * 5.4)) * 1.25 : 0.25;
}

function poseClawd(r: Rig, a: MobActor, t: number) {
  const pace = Math.min(1, a.pace / 1.05),
    beat = t * (a.mode === 'flee' ? 15 : 9.7);
  const rummage = a.mode === 'scavenge';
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
  r.mask.rotation.x = -0.075 - coil * 0.67;
  r.mask.position.y = 1.01 + coil * 0.47 + breathe;
  r.mask.position.x = -0.062 - coil * 0.245;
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
            2.28 + phase * 0.72,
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
