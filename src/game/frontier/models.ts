import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FrontierEntity, Species } from './types';

type V = [number, number, number];
type Ring = [y: number, radiusX: number, radiusZ: number, z?: number];
const TAU = Math.PI * 2,
  HALF_PI = Math.PI / 2;
const O: V = [0, 0, 0],
  ONE: V = [1, 1, 1];
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, metalness: 0.06 });
const mantleInk = new THREE.MeshBasicMaterial({ color: 0x152641, side: THREE.BackSide });
const prototypes = new Map<string, THREE.Group>();
const joints = new WeakMap<THREE.Group, Record<string, THREE.Group>>();
const c = {
  ink: 0x182838,
  moss: 0x63774e,
  timber: 0x865d43,
  oak: 0xbc8a5e,
  pine: 0x4d4039,
  iron: 0x344953,
  edge: 0x536b71,
  brass: 0xd9a94e,
  gold: 0xffdb81,
  copper: 0xbd754a,
  blue: 0x4d8490,
  teal: 0x429c98,
  jade: 0x79c6ae,
  cream: 0xf4e4be,
  brick: 0xa65e46,
};

function v(p: V) {
  return new THREE.Vector3(...p);
}
function joint(parent: THREE.Group, name: string, at: V = O) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// Merge each rigid piece of a character or building. Clones share its geometry and material.
class Clay {
  private parts: THREE.BufferGeometry[] = [];

  put(source: THREE.BufferGeometry, col: number, at: V = O, size: V = ONE, rot: V = O) {
    const geo = source.index ? source.toNonIndexed() : source;
    geo.deleteAttribute('uv');
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    geo.applyMatrix4(
      new THREE.Matrix4().compose(
        v(at),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        v(size)
      )
    );
    const rgb = new THREE.Color(col),
      n = geo.getAttribute('position').count;
    const color = new Float32Array(n * 3);
    for (let i = 0; i < color.length; i += 3) {
      color[i] = rgb.r;
      color[i + 1] = rgb.g;
      color[i + 2] = rgb.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    this.parts.push(geo);
  }

  box(at: V, size: V, col: number, rot: V = O) {
    this.put(new THREE.BoxGeometry(), col, at, size, rot);
  }
  egg(at: V, radii: V, col: number, rot: V = O) {
    this.put(new THREE.SphereGeometry(1, 16, 10), col, at, radii, rot);
  }
  drum(at: V, top: number, bottom: number, height: number, col: number, rot: V = O, sides = 12) {
    this.put(new THREE.CylinderGeometry(top, bottom, height, sides), col, at, ONE, rot);
  }
  rim(at: V, radius: number, thickness: number, col: number, rot: V = O) {
    this.put(new THREE.TorusGeometry(radius, thickness, 7, 24), col, at, ONE, rot);
  }
  lathe(at: V, profile: [number, number][], col: number, sides = 20) {
    this.put(
      new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        sides
      ),
      col,
      at
    );
  }
  beam(a: V, b: V, radius: number, col: number, tip = radius, sides = 9) {
    const start = v(a),
      end = v(b),
      direction = end.clone().sub(start);
    const geo = new THREE.CylinderGeometry(tip, radius, direction.length(), sides);
    geo.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    );
    this.put(geo, col, start.lerp(end, 0.5).toArray() as V);
  }
  tube(points: V[], radii: number[], col: number, sides = 8) {
    const curve = new THREE.CatmullRomCurve3(points.map(v)),
      n = (points.length - 1) * 4;
    const frames = curve.computeFrenetFrames(n, false);
    const vertices: number[] = [],
      indices: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        center = curve.getPointAt(t),
        u = t * (radii.length - 1),
        k = Math.floor(u);
      const radius = THREE.MathUtils.lerp(radii[k], radii[Math.min(k + 1, radii.length - 1)], u - k);
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides;
        const p = center
          .clone()
          .addScaledVector(frames.normals[i], radius * Math.cos(a))
          .addScaledVector(frames.binormals[i], radius * Math.sin(a));
        vertices.push(p.x, p.y, p.z);
        if (i < n) {
          const a0 = i * sides + j,
            b0 = i * sides + ((j + 1) % sides);
          indices.push(a0, b0, a0 + sides, b0, b0 + sides, a0 + sides);
        }
      }
    }
    for (let j = 1; j < sides - 1; j++)
      indices.push(0, j + 1, j, n * sides, n * sides + j, n * sides + j + 1);
    this.surface(vertices, indices, col);
  }
  surface(vertices: number[], indices: number[], col: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.put(g, col);
  }
  hull(rings: Ring[], col: number, segments = 28) {
    const p: number[] = [],
      ix: number[] = [];
    rings.forEach(([y, rx, rz, z = 0], i) => {
      for (let j = 0; j < segments; j++) {
        const a = (TAU * j) / segments;
        p.push(Math.sin(a) * rx, y, z + Math.cos(a) * rz);
        if (i) {
          const a0 = (i - 1) * segments + j,
            b0 = (i - 1) * segments + ((j + 1) % segments);
          ix.push(a0, b0, a0 + segments, b0, b0 + segments, a0 + segments);
        }
      }
    });
    this.surface(p, ix, col);
  }
  finish(parent: THREE.Group, outline = 0) {
    if (!this.parts.length) return;
    const geo = mergeGeometries(this.parts, false);
    if (!geo) throw new Error('Incompatible Frontier sculpture geometry');
    const mesh = new THREE.Mesh(geo, paint);
    mesh.userData.sharedGeometry = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (outline) {
      const edgeGeometry = geo.clone(),
        positions = edgeGeometry.getAttribute('position'),
        normals = geo.getAttribute('normal');
      for (let i = 0; i < positions.count; i++)
        positions.setXYZ(
          i,
          positions.getX(i) + outline * normals.getX(i),
          positions.getY(i) + outline * normals.getY(i),
          positions.getZ(i) + outline * normals.getZ(i)
        );
      const edge = new THREE.Mesh(edgeGeometry, mantleInk);
      edge.userData.sharedGeometry = true;
      parent.add(edge);
    }
    this.parts = [];
  }
}

const mint = 0x4ed2bc,
  shade = 0x33a997,
  light = 0x85ead3;

function mantle() {
  const root = new THREE.Group(),
    puppet = joint(root, 'mantle');
  const shell = new Clay();
  shell.hull(
    [
      [0.43, 0.02, 0.02],
      [0.45, 0.255, 0.215],
      [0.51, 0.371, 0.27],
      [0.65, 0.402, 0.295],
      [0.83, 0.396, 0.304],
      [1.02, 0.39, 0.3],
      [1.12, 0.4, 0.29],
      [1.22, 0.36, 0.266],
      [1.31, 0.288, 0.225],
      [1.39, 0.216, 0.171],
      [1.47, 0.138, 0.112],
      [1.5, 0.091, 0.07],
      [1.5, 0.002, 0.002],
    ],
    mint,
    40
  );
  // Mantle fins fold away from the face, with the pointed tips visible from the back.
  for (const s of [-1, 1]) {
    shell.tube(
      [
        [s * 0.24, 1.29, -0.01],
        [s * 0.36, 1.21, -0.06],
        [s * 0.475, 1.13, -0.07],
        [s * 0.505, 1.015, -0.04],
      ],
      [0.083, 0.097, 0.07, 0.014],
      mint
    );
    shell.tube(
      [
        [s * 0.328, 1.22, -0.08],
        [s * 0.443, 1.13, -0.1],
        [s * 0.5, 1.025, -0.047],
      ],
      [0.043, 0.042, 0.008],
      shade
    );
  }
  shell.finish(puppet, 0.017);
  // Each eye pixel follows the curved surface of the mantle. Both pixel silhouettes and the
  // recess around the mouth follow the red/blue 114×124 campaign sprite.
  const eyeRows = ['.1111.', '122221', '123421', '122321', '122221', '.1111.'];
  function faceDepth(x: number, y: number) {
    const rx = y < 0.62 ? 0.386 : 0.4,
      rz = y < 0.62 ? 0.284 : 0.302;
    return rz * Math.sqrt(Math.max(0.03, 1 - (x / rx) ** 2));
  }
  function pixel(x: number, y: number, width: number, height: number, color: number, relief: number) {
    const slope = (faceDepth(x + 0.006, y) - faceDepth(x - 0.006, y)) / 0.012;
    shell.box(
      [x, y, faceDepth(x, y) + 0.009 + relief],
      [width * Math.hypot(1, slope) * 1.012, height, 0.014 + relief],
      color,
      [0, -Math.atan(slope), 0]
    );
  }
  for (const s of [-1, 1]) {
    const palette =
      s < 0 ? [0, 0x40191d, 0x961e25, 0x60191a, 0xffb6a9] : [0, 0x0a1335, 0x182954, 0x0a193b, 0x93dccc];
    eyeRows.forEach((row, iy) =>
      [...row].forEach((digit, ix) => {
        if (digit !== '.')
          pixel(
            s * 0.207 + (ix - 2.5) * 0.034,
            0.735 + (2.5 - iy) * 0.036,
            0.034,
            0.036,
            palette[+digit],
            digit === '4' ? 0.012 : 0.004
          );
      })
    );
  }
  for (const [x, y] of [
    [-0.067, 0.536],
    [-0.034, 0.508],
    [0, 0.508],
    [0.034, 0.508],
    [0.067, 0.536],
  ])
    pixel(x, y, 0.036, 0.029, 0x10273a, 0.003);
  // Three small stepped highlights run up one side of the pointed hood.
  for (const [x, y, z, w, h] of [
    [0.175, 1.305, 0.194, 0.053, 0.07],
    [0.109, 1.398, 0.161, 0.057, 0.037],
    [0.128, 1.35, 0.187, 0.055, 0.063],
  ]) {
    shell.box([-x, y, z], [w, h, 0.011], light, [0, -0.48, 0]);
  }
  shell.finish(puppet);
  const arms: { root: V; points: V[]; radii: number[] }[] = [];
  for (const s of [-1, 1]) {
    arms.push({
      root: [s * 0.315, 0.62, 0.012],
      points: [
        [0, 0, 0],
        [s * 0.12, -0.12, 0],
        [s * 0.25, -0.115, 0.035],
        [s * 0.296, 0.002, 0.072],
        [s * 0.26, 0.127, 0.08],
      ],
      radii: [0.086, 0.077, 0.064, 0.054, 0.028],
    });
    arms.push({
      root: [s * 0.254, 0.51, 0.129],
      points: [
        [0, 0, 0],
        [s * 0.043, -0.14, 0.025],
        [s * 0.093, -0.288, 0.078],
        [s * 0.18, -0.37, 0.084],
      ],
      radii: [0.095, 0.083, 0.065, 0.031],
    });
    arms.push({
      root: [s * 0.11, 0.5, 0.169],
      points: [
        [0, 0, 0],
        [-s * 0.005, -0.17, 0.035],
        [s * 0.042, -0.33, 0.041],
        [s * 0.044, -0.462, 0.083],
      ],
      radii: [0.087, 0.087, 0.067, 0.042],
    });
    arms.push({
      root: [s * 0.2, 0.51, -0.122],
      points: [
        [0, 0, 0],
        [s * 0.068, -0.14, -0.049],
        [s * 0.075, -0.26, -0.13],
        [s * 0.101, -0.38, -0.184],
      ],
      radii: [0.088, 0.08, 0.059, 0.03],
    });
  }
  arms.forEach(({ root: at, points, radii }, i) => {
    const arm = joint(puppet, 'arm' + i, at),
      a = new Clay(),
      cut = 2;
    a.tube(points.slice(0, cut + 1), radii.slice(0, cut + 1), mint);
    a.finish(arm, 0.007);
    const end = joint(arm, 'curl' + i, points[cut]),
      b = new Clay();
    const local = points.slice(cut).map((p) => p.map((val, j) => val - points[cut][j]) as V);
    b.egg([0, 0, 0], [radii[cut] * 0.96, radii[cut] * 0.96, radii[cut] * 0.96], mint);
    b.tube(local, radii.slice(cut), mint);
    if (i % 4 === 0) {
      for (const u of [0.4, 0.72]) {
        const q = new THREE.CatmullRomCurve3(local.map(v)).getPoint(u);
        b.egg([q.x, q.y, q.z + 0.045], [0.024, 0.026, 0.009], light);
      }
    }
    b.finish(end, 0.007);
  });
  return root;
}

function instance(key: string, build: () => THREE.Group) {
  if (!prototypes.has(key)) prototypes.set(key, build());
  const result = prototypes.get(key)!.clone(true),
    parts: Record<string, THREE.Group> = {};
  result.traverse((obj) => {
    if (obj instanceof THREE.Group && obj.name) parts[obj.name] = obj;
  });
  joints.set(result, parts);
  return result;
}

export function createMinty(): THREE.Group {
  return instance('minty', mantle);
}
export function poseMinty(group: THREE.Group, t: number, speed: number, airborne: boolean, hooked: boolean) {
  const j = joints.get(group);
  if (!j) return;
  const step = Math.min(1, Math.abs(speed) / 6),
    pulse = Math.sin(t * (airborne ? 4.4 : 8.8));
  j.mantle.position.y = Math.sin(t * 2.5) * 0.014 + Math.abs(pulse) * step * 0.068;
  j.mantle.rotation.x = hooked ? -0.18 : airborne ? -0.08 : 0.09 * step;
  j.mantle.scale.set(1 + step * pulse * 0.013, 1 - step * pulse * 0.022, 1 + step * pulse * 0.013);
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1,
      phase = t * (2.2 + step * 6.2) + (i % 4) * 1.59 + (s > 0 ? 2.9 : 0);
    j['arm' + i].rotation.set(
      Math.sin(phase) * (0.055 + step * 0.38) + (airborne ? 0.16 : 0),
      0,
      s * Math.sin(phase * 0.71) * 0.057 + (hooked && i % 4 === 0 ? -s * 0.45 : 0)
    );
    j['curl' + i].rotation.set(
      Math.sin(phase - 0.8) * (0.09 + 0.19 * step),
      s * Math.cos(phase) * 0.06,
      s * Math.cos(phase - 0.7) * 0.13
    );
  }
}

/** A convex, keeled feather, leaf, fin or fan blade, attached at a and tapered at b. */
function leaf(clay: Clay, a: V, b: V, width: number, depth: number, normal: V, color: number) {
  const start = v(a),
    axis = v(b).sub(start),
    tangent = axis.clone().normalize();
  const side = tangent.clone().cross(v(normal)).normalize(),
    crown = side.clone().cross(tangent).normalize();
  const verts: number[] = [],
    ix: number[] = [];
  const stations = [
    [0, 0.16],
    [0.27, 0.82],
    [0.54, 1],
    [0.79, 0.66],
    [1, 0.025],
  ];
  stations.forEach(([t, w], i) => {
    const center = start.clone().addScaledVector(axis, t);
    for (const [across, rise] of [
      [-1, 0],
      [0, 1],
      [1, 0],
      [0, -0.4],
    ]) {
      const p = center
        .clone()
        .addScaledVector(side, across * w * width)
        .addScaledVector(crown, rise * w * depth);
      verts.push(p.x, p.y, p.z);
    }
    if (i)
      for (let j = 0; j < 4; j++) {
        const x = (i - 1) * 4 + j,
          y = (i - 1) * 4 + ((j + 1) % 4);
        ix.push(x, y, x + 4, y, y + 4, x + 4);
      }
  });
  ix.push(0, 2, 1, 0, 3, 2, 16, 17, 18, 16, 18, 19);
  clay.surface(verts, ix, color);
}

function beak(clay: Clay, root: V, tip: V, width: number, height: number, upper: number, lower: number) {
  const [x, y, z] = root,
    [tx, ty, tz] = tip;
  const vertices = [
    x - width,
    y,
    z,
    x + width,
    y,
    z,
    x,
    y + height,
    z - 0.017,
    x,
    y - height * 0.56,
    z,
    tx,
    ty,
    tz,
  ];
  clay.surface(vertices, [0, 4, 2, 2, 4, 1, 0, 2, 1], upper);
  clay.surface(vertices, [1, 4, 3, 3, 4, 0, 1, 3, 0], lower);
}
function eye(clay: Clay, where: V, side: number, scale: number, iris: number) {
  const [x, y, z] = where;
  clay.egg([x, y, z], [scale * 0.52, scale, scale], iris);
  clay.egg([x + side * 0.008, y + 0.001, z + 0.004], [scale * 0.52, scale * 0.69, scale * 0.73], 0x1c2231);
  clay.egg(
    [x + side * scale * 0.51, y + scale * 0.27, z + scale * 0.19],
    [0.006, scale * 0.21, scale * 0.19],
    0xfff5d9
  );
}

function bird(species: 'reedskipper' | 'tickerjay') {
  const rail = species === 'reedskipper',
    root = new THREE.Group(),
    body = joint(root, 'body'),
    chest = new Clay();
  const back = rail ? 0xa5673c : 0x426d9b,
    breast = rail ? 0xd6a165 : 0xa9c8c6;
  chest.egg([0, 0.43, -0.025], [0.195, 0.193, rail ? 0.31 : 0.255], back, [-0.27, 0, 0]);
  chest.egg([0, 0.428, 0.082], [0.182, 0.178, 0.195], breast, [-0.32, 0, 0]);
  if (rail) {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        chest.egg(
          [s * (0.169 - i * 0.007), 0.415 - i * 0.038, -0.02 - i * 0.017],
          [0.014, 0.015, 0.1],
          i % 2 ? 0x805635 : 0xe9c491,
          [0.14, 0, s * 0.14]
        );
  } else {
    chest.egg([0, 0.514, 0.12], [0.174, 0.082, 0.157], 0x343f54);
    chest.egg([0, 0.511, 0.14], [0.141, 0.072, 0.148], 0xdeebda);
  }
  chest.finish(body);
  const neck = joint(body, 'head', [0, 0.56, 0.14]),
    h = new Clay();
  h.egg(
    [0, 0.054, 0.015],
    [rail ? 0.118 : 0.155, rail ? 0.099 : 0.134, rail ? 0.151 : 0.146],
    rail ? 0xae753f : 0x4b79a4
  );
  for (const s of [-1, 1]) {
    h.egg(
      [s * (rail ? 0.093 : 0.121), 0.031, 0.052],
      [rail ? 0.026 : 0.033, 0.047, 0.084],
      rail ? 0xce9756 : 0xe6e9c9
    );
    leaf(
      h,
      [s * (rail ? 0.106 : 0.133), 0.077, 0.098],
      [s * (rail ? 0.106 : 0.14), 0.07, -0.035],
      0.019,
      0.008,
      [s, 0.2, 0],
      rail ? 0x513d2d : 0x233d55
    );
    eye(h, [s * (rail ? 0.112 : 0.143), 0.083, 0.061], s, rail ? 0.023 : 0.028, rail ? 0xd6a34a : 0xe6b455);
  }
  if (!rail) {
    for (let i = -1; i <= 1; i++)
      leaf(
        h,
        [i * 0.036, 0.107, -0.015],
        [i * 0.042, 0.196 - Math.abs(i) * 0.016, -0.085],
        0.031,
        0.015,
        [0, 1, 0.2],
        i === 0 ? 0x395f83 : 0x4f85af
      );
  }
  beak(
    h,
    [0, 0.054, rail ? 0.142 : 0.143],
    [0, rail ? 0.037 : 0.048, rail ? 0.371 : 0.248],
    rail ? 0.042 : 0.052,
    rail ? 0.026 : 0.043,
    rail ? 0xc69255 : 0x36434d,
    rail ? 0x996b3c : 0x202c38
  );
  h.finish(neck);
  const tail = joint(body, 'tail', [0, 0.44, -0.19]),
    fan = new Clay();
  for (const s of [-1, 0, 1]) {
    const end: V = [s * 0.075, rail ? 0.115 : 0.012, rail ? -0.144 : -0.309 - Math.abs(s) * -0.037];
    leaf(fan, [s * 0.029, 0, -0.005], end, rail ? 0.05 : 0.06, 0.017, [0, 1, 0], rail ? 0x62442d : 0x365778);
    if (!rail)
      for (let k = 0; k < 2; k++) {
        const f = 0.65 + k * 0.17;
        fan.egg([s * 0.075 * f, 0.015, end[2] * f], [0.044, 0.008, 0.012], 0x9eb9be, [0, -s * 0.15, 0]);
      }
  }
  fan.finish(tail);
  for (const s of [-1, 1]) {
    const wing = joint(body, 'wing' + s, [s * 0.143, 0.511, 0.055]),
      w = new Clay();
    w.egg([s * 0.013, -0.025, -0.08], [0.049, 0.094, 0.166], rail ? 0x897042 : 0x416b98, [
      -0.29,
      0,
      -s * 0.18,
    ]);
    const flightColors = rail
      ? [0x76573a, 0xc19962, 0x987345, 0x6e583d]
      : [0x466981, 0x6385a3, 0x385471, 0x283d59];
    // Overlapping pointed primaries follow the back and taper into four separate tips.
    for (let i = 0; i < 4; i++) {
      const start: V = [s * (0.061 + i * 0.003), 0.048 - i * 0.026, 0.018 - i * 0.01];
      const end: V = [s * (0.027 + i * 0.009), -0.01 - i * 0.036, -0.264 + i * 0.01];
      leaf(w, start, end, 0.036, 0.014, [s, 0.2, 0], flightColors[i]);
      if (rail)
        w.beam(
          [s * 0.077, 0.035 - i * 0.026, -0.01 - i * 0.009],
          [s * (0.054 + i * 0.007), -0.012 - i * 0.031, -0.19],
          0.004,
          0xd5b487,
          0.002,
          5
        );
    }
    if (!rail) {
      leaf(w, [s * 0.081, 0.015, -0.005], [s * 0.076, -0.085, -0.135], 0.03, 0.01, [s, 0.15, 0], 0xedb94e);
      leaf(w, [s * 0.075, 0.002, -0.069], [s * 0.067, -0.069, -0.173], 0.014, 0.007, [s, 0.12, 0], 0xffdb75);
    }
    w.finish(wing);
    const leg = joint(body, 'leg' + s, [s * 0.069, 0.31, 0]),
      foot = new Clay(),
      footColor = rail ? 0xa7854b : 0x52606a;
    foot.tube(
      [
        [0, 0, 0],
        [s * 0.008, -0.1, -0.038],
        [s * 0.018, -0.255, 0.003],
        [s * 0.02, -0.278, 0.023],
      ],
      [0.022, 0.017, 0.012, 0.012],
      footColor,
      6
    );
    for (const direction of [-1, 0, 1]) {
      const len = rail ? 0.15 : 0.083;
      foot.tube(
        [
          [s * 0.02, -0.278, 0.023],
          [s * 0.02 + direction * len * 0.35, -0.286, 0.056],
          [s * 0.02 + direction * len * 0.57, -0.295, 0.035 + len * (1 - Math.abs(direction) * 0.12)],
        ],
        [0.012, 0.009, 0.002],
        footColor,
        5
      );
    }
    foot.beam([s * 0.02, -0.275, 0.02], [s * 0.046, -0.292, -0.06], 0.011, footColor, 0.002, 5);
    foot.finish(leg);
  }
  return root;
}

function coilback() {
  const root = new THREE.Group(),
    body = joint(root, 'body'),
    b = new Clay();
  b.egg([0, 0.235, -0.035], [0.176, 0.124, 0.322], 0x398f84);
  b.egg([0, 0.208, 0.06], [0.162, 0.106, 0.218], 0x74aa8c);
  for (let i = 0; i < 6; i++) {
    const z = -0.29 + i * 0.076,
      h = 0.36 + Math.sin((i + 0.4) * 0.51) * 0.075;
    leaf(b, [0, 0.291, z], [0, h, z - 0.046], 0.046, 0.014, [1, 0, 0], i % 2 ? 0xc0be6a : 0x8cb47a);
    for (const s of [-1, 1])
      b.egg(
        [s * (0.141 + 0.017 * Math.sin(i * 0.57)), 0.26, z],
        [0.012, 0.015, 0.026],
        i % 2 ? 0x9ecda4 : 0x32716c
      );
  }
  b.finish(body);
  const head = joint(body, 'head', [0, 0.258, 0.215]),
    h = new Clay();
  h.egg([0, 0.021, 0.073], [0.166, 0.093, 0.173], 0x58a799);
  h.egg([0, -0.012, 0.113], [0.153, 0.062, 0.13], 0x96c39d);
  for (const s of [-1, 1]) {
    h.egg([s * 0.106, 0.068, 0.11], [0.053, 0.055, 0.069], 0x3e837c);
    eye(h, [s * 0.141, 0.079, 0.131], s, 0.036, 0xe3b759);
    h.egg([s * 0.061, 0.052, 0.212], [0.012, 0.006, 0.009], 0x2a5b59);
  }
  h.finish(head);
  const tail = joint(body, 'tail', [0, 0.23, -0.276]),
    t = new Clay();
  t.tube(
    [
      [0, 0, 0],
      [0.033, -0.012, -0.17],
      [0.151, -0.055, -0.31],
      [0.249, -0.099, -0.44],
      [0.263, -0.13, -0.54],
      [0.183, -0.147, -0.64],
      [0.062, -0.155, -0.63],
      [-0.007, -0.148, -0.55],
      [0.022, -0.137, -0.49],
    ],
    [0.094, 0.087, 0.07, 0.051, 0.041, 0.03, 0.021, 0.012, 0.004],
    0x459488,
    10
  );
  for (let i = 0; i < 3; i++)
    leaf(
      t,
      [0.02 + i * 0.065, -0.005 - i * 0.023, -0.085 - i * 0.102],
      [0.02 + i * 0.065, 0.084 - i * 0.037, -0.14 - i * 0.102],
      0.029,
      0.009,
      [1, 0, 0],
      0xa8bb72
    );
  t.finish(tail);
  for (const s of [-1, 1])
    for (const fore of [false, true]) {
      const limb = joint(body, 'leg' + s + (fore ? 'f' : 'b'), [s * 0.12, 0.21, fore ? 0.14 : -0.165]),
        leg = new Clay();
      const k = fore ? 1 : -1;
      leg.tube(
        [
          [0, 0, 0],
          [s * 0.096, -0.062, -k * 0.04],
          [s * 0.145, -0.163, k * 0.034],
          [s * 0.175, -0.176, k * 0.082],
        ],
        [0.052, 0.041, 0.026, 0.022],
        0x419187,
        7
      );
      for (let j = -1; j <= 1; j++)
        leg.beam(
          [s * 0.175, -0.176, k * 0.082],
          [s * (0.188 + 0.026 * (j + 1)), -0.184, k * 0.082 + j * 0.045],
          0.013,
          0x9ab890,
          0.003,
          5
        );
      leg.finish(limb);
    }
  return root;
}

function wheel(clay: Clay, radius: number, count: number, spoke: number, rim: number) {
  clay.rim(O, radius, radius * 0.078, rim);
  clay.drum(O, radius * 0.16, radius * 0.16, radius * 0.32, rim, [HALF_PI, 0, 0]);
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count;
    clay.beam(
      [Math.cos(a) * radius * 0.11, Math.sin(a) * radius * 0.11, 0],
      [Math.cos(a) * radius, Math.sin(a) * radius, 0],
      radius * 0.039,
      spoke
    );
  }
}

function guideRing(clay: Clay, at: V, radius: number) {
  clay.rim(at, radius, radius * 0.194, c.brass);
  clay.rim([at[0], at[1], at[2] + radius * 0.072], radius * 0.76, radius * 0.067, c.jade);
  for (const x of [-1, 1])
    clay.egg([at[0] + x * radius, at[1], at[2]], [radius * 0.23, radius * 0.27, radius * 0.26], c.gold);
}

function anchor(bough: boolean) {
  const root = new THREE.Group(),
    shaft = joint(root, 'support'),
    p = new Clay(),
    top = new Clay();
  if (bough) {
    p.tube(
      [
        [-1.93, -7.95, -0.24],
        [-1.69, -5.9, -0.22],
        [-1.88, -3.9, -0.05],
        [-1.47, -1.59, 0.07],
        [-0.89, -0.27, 0.05],
        [-0.11, 0.5, 0],
      ],
      [0.63, 0.48, 0.42, 0.35, 0.27, 0.13],
      c.timber,
      10
    );
    p.tube(
      [
        [-1.83, -3.72, 0],
        [-2.5, -2.11, -0.18],
        [-2.77, -0.56, -0.39],
        [-3.14, 0.39, -0.56],
      ],
      [0.35, 0.24, 0.14, 0.035],
      0x745c41,
      9
    );
    p.tube(
      [
        [-1.41, -1.48, 0.02],
        [-0.97, -0.32, -0.52],
        [-0.74, 0.82, -0.95],
      ],
      [0.18, 0.13, 0.028],
      c.oak,
      8
    );
    p.tube(
      [
        [-1.51, -6.91, 0.1],
        [-1.39, -5.74, 0.09],
        [-1.6, -4.16, 0.18],
        [-1.32, -2.05, 0.16],
      ],
      [0.036, 0.05, 0.039, 0.015],
      0x9d7750,
      7
    );
    for (const [x, y, z] of [
      [-2.93, 0.13, -0.49],
      [-2.49, -0.6, -0.4],
      [-0.87, 0.47, -0.89],
      [-1.2, 0.01, -0.65],
    ]) {
      p.beam([x + 0.26, y - 0.24, z], [x - 0.57, y + 0.07, z + 0.06], 0.051, c.timber, 0.014);
      for (let j = 0; j < 5; j++) {
        const n = (j % 2) * 2 - 1,
          u = j * 0.17;
        leaf(
          p,
          [x + 0.19 - u, y - 0.16 + u * 0.28, z],
          [x - 0.23 - u + n * 0.22, y + 0.16 + u * 0.3, z + n * (0.47 + 0.055 * j)],
          0.244,
          0.093,
          [0, 1, 0],
          j % 2 ? 0x83945d : c.moss
        );
      }
    }
    for (let i = 0; i < 3; i++)
      p.rim([-0.39 + i * 0.075, 0.22 + i * 0.055, 0.025], 0.17, 0.025, c.brass, [0, 0.2, -0.85]);
  } else {
    const a: V = [-0.93, -7.8, -0.28],
      b: V = [-0.62, 0.46, -0.18];
    p.beam(a, b, 0.21, c.blue, 0.14, 8);
    p.beam([-1.48, -7.8, -0.36], [-0.93, -3.1, -0.24], 0.14, c.iron, 0.096);
    for (let i = 0; i < 7; i++) {
      const y = -7 + i * 0.93;
      p.box([-0.82 + i * 0.026, y, -0.15], [0.51, 0.07, 0.23], c.brass);
    }
    p.beam([-0.74, -1.03, -0.18], [0.1, 0.49, 0], 0.072, c.iron);
    p.beam([-0.72, 0.49, -0.18], [0.13, 0.49, 0], 0.115, c.gold);
    p.drum([-0.88, -7.3, -0.25], 0.37, 0.48, 0.5, c.iron);
    p.box([-0.63, -0.62, -0.04], [0.41, 0.67, 0.12], c.teal);
    for (let i = 0; i < 3; i++) p.box([-0.63, -0.79 + i * 0.16, 0.023], [0.28, 0.045, 0.04], c.cream);
  }
  p.finish(shaft);
  top.beam([0, 0.49, 0], [0, 0.33, 0], 0.072, c.iron);
  guideRing(top, O, 0.31);
  top.finish(root);
  return root;
}

function cargo(variant: string) {
  const root = new THREE.Group(),
    p = new Clay();
  if (variant === 'comment-roll') {
    // A rain-softened scroll of duplicate forms, still wound on its wooden axle.
    p.drum([0, 0.39, 0.0], 0.32, 0.32, 0.9, c.cream, [0, 0, HALF_PI], 24);
    for (const s of [-1, 1]) {
      p.drum([s * 0.48, 0.39, 0], 0.345, 0.345, 0.068, c.oak, [0, 0, HALF_PI], 22);
      p.drum([s * 0.53, 0.39, 0], 0.1, 0.1, 0.12, c.pine, [0, 0, HALF_PI]);
      for (let i = 1; i <= 3; i++) p.rim([s * 0.454, 0.39, 0], i * 0.078, 0.009, 0xc7ad81, [0, HALF_PI, 0]);
      p.drum([s * 0.31, 0.39, 0.0], 0.328, 0.328, 0.043, c.copper, [0, 0, HALF_PI], 20);
    }
    p.box([0.02, 0.16, 0.34], [0.67, 0.032, 0.34], 0xf5e9c9, [0.18, 0, -0.035]);
    for (let i = 0; i < 4; i++)
      p.box(
        [-0.012, 0.192 - i * 0.006, 0.239 + i * 0.057],
        [0.37 - i * 0.022, 0.006, 0.012],
        0x74675b,
        [0.18, 0, -0.035]
      );
    p.beam([-0.48, 0.4, 0.02], [-0.16, 0.56, 0.12], 0.035, c.pine);
  } else if (variant === 'vote-weight') {
    p.drum([0, 0.14, 0], 0.41, 0.53, 0.27, c.iron, O, 8);
    p.drum([0, 0.315, 0], 0.35, 0.43, 0.16, c.brass, O, 8);
    p.drum([0, 0.45, 0], 0.24, 0.36, 0.16, c.edge, O, 8);
    p.box([0, 0.29, 0.416], [0.32, 0.13, 0.025], c.gold);
    for (const x of [-0.096, 0, 0.096]) p.box([x, 0.29, 0.434], [0.034, 0.08, 0.012], c.iron);
    p.rim([0, 0.66, 0], 0.16, 0.056, c.brass);
  } else {
    p.box([0, 0.09, 0], [1.12, 0.13, 0.66], c.iron);
    p.drum([0, 0.35, 0], 0.24, 0.24, 0.85, c.teal, [0, 0, HALF_PI], 18);
    for (const s of [-1, 1]) {
      p.egg([s * 0.403, 0.35, 0], [0.15, 0.23, 0.23], c.jade);
      p.drum([s * 0.36, 0.35, 0], 0.257, 0.257, 0.07, c.edge, [0, 0, HALF_PI], 16);
      p.box([s * 0.36, 0.14, 0], [0.11, 0.18, 0.48], c.copper);
      p.rim([s * 0.49, 0.36, 0], 0.13, 0.036, c.brass, [0, HALF_PI, 0]);
    }
    p.tube(
      [
        [-0.35, 0.38, 0.13],
        [-0.24, 0.55, 0.11],
        [0.19, 0.56, 0.11],
        [0.28, 0.39, 0.13],
      ],
      [0.03, 0.045, 0.045, 0.03],
      c.gold
    );
  }
  if (variant !== 'vote-weight') guideRing(p, [0, 0.54, 0.22], 0.115);
  p.finish(root);
  return root;
}

function tracks(species: Species, first: boolean) {
  const root = new THREE.Group(),
    m = new Clay();
  if (species === 'tickerjay' && first) {
    leaf(m, [-0.35, 0.052, -0.23], [0.34, 0.16, 0.27], 0.136, 0.047, [0, 1, 0], 0x3f6c9d);
    m.beam([-0.45, 0.045, -0.31], [0.32, 0.166, 0.25], 0.015, c.cream, 0.005, 5);
    for (let i = 0; i < 3; i++) {
      const x = -0.2 + i * 0.106,
        z = -0.13 + i * 0.078;
      m.beam(
        [x - 0.063, 0.095 + i * 0.012, z + 0.053],
        [x + 0.047, 0.112 + i * 0.012, z - 0.044],
        0.014,
        i === 1 ? c.gold : 0x82adbb,
        0.008
      );
    }
  } else if (species === 'coilback') {
    const points: V[] = [];
    for (let i = 0; i < 15; i++) {
      const t = i / 14,
        a = t * (first ? TAU * 1.15 : TAU * 1.72),
        r = first ? 0.2 : 0.04 + t * 0.25;
      points.push([first ? -0.44 + t * 0.87 : Math.cos(a) * r, 0.035, Math.sin(a) * r]);
    }
    m.tube(points, [0.028, 0.037, 0.031, 0.019], 0x66a499, 6);
  } else if (species === 'reedskipper' && !first) {
    for (const s of [-1, 1]) {
      m.tube(
        [
          [s * 0.14, 0.02, -0.3],
          [s * 0.105, 0.26, -0.13],
          [s * 0.11, 0.13, 0.09],
          [s * 0.19, 0.065, 0.27],
        ],
        [0.02, 0.026, 0.018, 0.007],
        0xaa965e,
        5
      );
      leaf(m, [s * 0.13, 0.15, 0.04], [s * 0.3, 0.08, 0.29], 0.041, 0.012, [0, 1, 0], 0x86a163);
    }
  } else {
    for (const s of [-1, 1]) {
      const x = 0.14 * s,
        z = 0.15 * s,
        col = species === 'tickerjay' ? 0x997954 : 0x865d42;
      for (const j of [-1, 0, 1])
        m.beam([x, 0.042, z], [x + j * 0.104, 0.043, z + 0.18 - Math.abs(j) * 0.03], 0.024, col, 0.005, 6);
      m.beam([x, 0.041, z], [x - 0.02, 0.041, z - 0.09], 0.022, col, 0.005, 5);
    }
  }
  m.finish(root);
  return root;
}

function roof(m: Clay, at: V, width: number, length: number, rise: number, color: number) {
  const [x, y, z] = at,
    slope = Math.atan2(rise, width / 2),
    panel = Math.hypot(width / 2, rise);
  for (const s of [-1, 1]) {
    m.box([x + (s * width) / 4, y + rise / 2, z], [panel + 0.12, 0.1, length], color, [0, 0, -s * slope]);
    for (let i = 0; i < 6; i++)
      m.box(
        [x + (s * width) / 4, y + rise / 2 + 0.063, z - length * 0.44 + length * 0.176 * i],
        [panel + 0.11, 0.025, 0.028],
        c.edge,
        [0, 0, -s * slope]
      );
    m.beam(
      [x + (s * width) / 2, y - 0.04, z - length / 2],
      [x + (s * width) / 2, y - 0.04, z + length / 2],
      0.064,
      c.copper
    );
  }
  m.beam([x, y + rise + 0.045, z - length / 2], [x, y + rise + 0.045, z + length / 2], 0.06, c.brass);
}
function porch(m: Clay, at: V, width: number, depth: number) {
  const [x, y, z] = at;
  m.box(at, [width, 0.17, depth], c.pine);
  for (let n = 0; n < 8; n++)
    m.box(
      [x - width * 0.435 + n * width * 0.124, y + 0.1, z],
      [width * 0.117, 0.043, depth - 0.02],
      n % 2 ? c.oak : 0xaa7b53
    );
  for (const s of [-1, 1])
    for (const f of [-1, 1]) {
      m.beam(
        [x + s * (width * 0.45 + 0.08), -0.32, z + f * depth * 0.4],
        [x + s * width * 0.45, y, z + f * depth * 0.4],
        0.101,
        c.iron,
        0.089
      );
      m.drum([x + s * width * 0.45, y - 0.17, z + f * depth * 0.4], 0.128, 0.128, 0.082, c.brass);
    }
}
function pad(m: Clay, color: number) {
  m.drum([0, 0.046, 0], 0.54, 0.6, 0.09, c.iron, O, 12);
  m.rim([0, 0.097, 0], 0.49, 0.035, color, [HALF_PI, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = i * HALF_PI;
    m.box([Math.sin(a) * 0.345, 0.103, Math.cos(a) * 0.345], [0.085, 0.025, 0.16], color, [0, a, 0]);
  }
}
// Painted signs are part of the building prototypes, so every outpost reuses its district's artwork.
function enamelSign(
  root: THREE.Group,
  position: [number, number, number],
  width: number,
  title: string,
  line: string,
  color: string
) {
  if (typeof document === 'undefined') return;
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = 112;
  const pen = sheet.getContext('2d');
  if (!pen) return;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 512, 112);
  pen.strokeStyle = '#e2ce94';
  pen.lineWidth = 4;
  pen.strokeRect(5, 5, 502, 102);
  pen.textAlign = 'center';
  pen.fillStyle = '#fff0c9';
  pen.font = 'bold 38px Georgia, serif';
  pen.fillText(title, 256, 54, 480);
  pen.font = 'bold 22px monospace';
  pen.fillText(line, 256, 86, 476);
  const ink = new THREE.CanvasTexture(sheet);
  ink.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * sheet.height) / sheet.width),
    new THREE.MeshBasicMaterial({ map: ink })
  );
  sign.position.set(...position);
  root.add(sign);
}
function station() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.jade);
  porch(m, [0, 0.61, -2.15], 3.0, 1.8);
  m.box([0.03, 1.51, -2.53], [2.56, 1.75, 0.92], 0x557c73);
  for (const x of [-0.86, -0.42, 0.03, 0.48, 0.93]) m.box([x, 1.49, -2.051], [0.044, 1.63, 0.034], c.oak);
  m.box([0.18, 1.45, -2.012], [0.69, 1.22, 0.055], c.pine);
  m.box([0.18, 1.64, -1.97], [0.51, 0.52, 0.035], 0x8fc8c3);
  m.box([-0.72, 1.77, -1.999], [0.57, 0.48, 0.088], c.brass);
  m.box([-0.72, 1.77, -1.936], [0.48, 0.39, 0.047], 0x92bfc0);
  for (const x of [-1.19, 1.23]) m.beam([x, 0.73, -1.42], [x, 2.53, -1.42], 0.074, c.oak);
  roof(m, [0, 2.42, -2.15], 3.2, 2.21, 0.66, c.teal);
  m.beam([-1.38, 0.64, -2.65], [-1.38, 3.52, -2.65], 0.047, c.brass);
  leaf(m, [-1.37, 3.48, -2.65], [-0.63, 3.23, -2.65], 0.141, 0.018, [0, 0, 1], c.brick);
  m.box([0.9, 1.11, -1.3], [0.54, 0.44, 0.4], c.iron, [0.1, 0, 0]);
  m.box([0.9, 1.25, -1.085], [0.35, 0.13, 0.025], c.jade);
  enamelSign(root, [0, 2.37, -1.03], 1.76, 'Field Station', 'SLOP SURVEY · 2026', '#295950');
  m.finish(root);
  return root;
}

function deltaMill() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.jade);
  porch(m, [0, 1.05, -2.65], 4.12, 2.35);
  m.box([0.55, 2.0, -2.91], [2.51, 1.85, 1.69], 0x9d7753);
  for (let j = 0; j < 8; j++) m.box([-0.58 + j * 0.323, 2.0, -2.047], [0.028, 1.63, 0.047], c.pine);
  m.box([0.56, 2.21, -2.008], [1.57, 0.9, 0.1], c.edge);
  m.box([0.56, 2.21, -1.94], [1.42, 0.74, 0.044], 0x39676c);
  for (let j = 0; j < 8; j++)
    m.box([-0.03 + j * 0.17, 2.21, -1.9], [0.038, 0.7, 0.034], c.brass, [0, 0, -0.09]);
  roof(m, [0.5, 2.95, -2.87], 2.97, 2.17, 0.89, c.teal);
  m.drum([1.25, 3.67, -3.14], 0.14, 0.2, 1.25, c.edge);
  m.drum([1.25, 4.31, -3.14], 0.25, 0.23, 0.09, c.copper);
  m.drum([-1.47, 1.48, -3.12], 0.6, 0.49, 0.75, c.blue, O, 18);
  m.rim([-1.47, 1.86, -3.12], 0.56, 0.075, c.copper, [HALF_PI, 0, 0]);
  m.drum([-1.47, 1.79, -3.12], 0.51, 0.51, 0.083, 0x78b3a3);
  m.tube(
    [
      [-1.47, 1.72, -2.8],
      [-1.49, 1.74, -2.35],
      [-1.6, 1.49, -1.96],
      [-1.78, 1.47, -1.75],
    ],
    [0.12, 0.13, 0.12, 0.11],
    c.teal
  );
  m.box([-0.3, 0.38, -0.79], [1.12, 0.18, 1.26], c.edge, [-0.19, 0, 0]);
  for (let j = 0; j < 7; j++)
    m.box([-0.77 + j * 0.152, 0.49, -0.8], [0.048, 0.1, 1.23], c.brass, [-0.19, 0, 0]);
  const rotor = joint(root, 'mill-wheel', [-1.51, 1.19, -1.46]),
    w = new Clay();
  wheel(w, 1.0, 10, c.oak, c.iron);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    w.box([Math.cos(a), Math.sin(a), -0.08], [0.11, 0.38, 0.39], i % 2 ? c.oak : c.timber, [0, 0, a]);
  }
  w.finish(rotor);
  enamelSign(root, [0.54, 2.86, -1.76], 1.86, 'Public Comment Mill', '1,000,000 FILED · 1 SENTENCE', '#5d4a36');
  m.finish(root);
  return root;
}

function bellExchange() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.gold);
  m.box([0, 0.19, -2.72], [3.78, 0.37, 2.67], 0x8d7764);
  m.box([0, 0.44, -2.72], [3.53, 0.15, 2.47], c.cream);
  for (const x of [-1.3, 1.3])
    for (const z of [-3.55, -1.87]) {
      m.box([x, 0.73, z], [0.49, 0.47, 0.48], c.brick);
      m.drum([x, 1.95, z], 0.16, 0.23, 2.0, c.oak, O, 8);
      m.drum([x, 2.96, z], 0.31, 0.21, 0.22, c.copper, O, 8);
      m.box([x, 3.13, z], [0.47, 0.18, 0.46], c.pine);
      m.beam([x, 2.47, z], [x * 0.58, 3.2, z], 0.085, c.oak);
    }
  m.box([0, 3.24, -2.7], [3.6, 0.24, 2.3], c.pine);
  roof(m, [0, 3.39, -2.73], 4.0, 2.83, 0.94, c.copper);
  m.drum([0, 4.48, -2.73], 0.08, 0.18, 0.31, c.brass);
  m.egg([0, 4.68, -2.73], [0.094, 0.14, 0.094], c.gold);
  const bell = joint(root, 'bell', [0, 3.11, -2.43]),
    b = new Clay();
  b.lathe(
    O,
    [
      [0.03, -0.07],
      [0.25, -0.12],
      [0.35, -0.27],
      [0.41, -0.47],
      [0.49, -0.73],
      [0.69, -0.95],
      [0.71, -1.04],
      [0.6, -1.06],
      [0.55, -0.97],
      [0.35, -0.5],
      [0.24, -0.28],
      [0.04, -0.25],
    ],
    c.brass,
    28
  );
  b.rim([0, -0.9, 0], 0.59, 0.029, c.gold, [HALF_PI, 0, 0]);
  b.beam([0, -0.19, 0], [0, -1.0, 0], 0.036, c.iron);
  b.egg([0, -1.04, 0], [0.106, 0.14, 0.106], c.pine);
  b.finish(bell);
  m.drum([1.76, 0.44, -0.96], 0.33, 0.45, 0.81, c.edge, O, 8);
  m.beam([1.76, 0.7, -0.96], [1.76, 1.41, -0.96], 0.09, c.copper);
  const lever = joint(root, 'balance', [1.76, 1.42, -0.96]),
    l = new Clay();
  l.beam([-0.54, 0, 0], [0.54, 0, 0], 0.047, c.brass);
  for (const s of [-1, 1]) {
    l.beam([s * 0.48, 0, 0], [s * 0.48, -0.37, 0], 0.015, c.iron);
    l.drum(
      [s * 0.48, -0.38, 0],
      s < 0 ? 0.22 : 0.135,
      s < 0 ? 0.2 : 0.12,
      0.1,
      s < 0 ? c.copper : c.gold,
      O,
      8
    );
  }
  l.finish(lever);
  enamelSign(root, [0, 3.26, -1.38], 2.52, 'The Float Exchange', 'IPO TODAY · VOTES SOLD SEPARATELY', '#64413c');
  m.finish(root);
  return root;
}

function coolingWorks() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.jade);
  m.box([0, 0.16, -3.53], [6.3, 0.32, 3.9], c.iron);
  for (const [i, x, z, h] of [
    [0, -1.6, -3.63, 4.65],
    [1, 0.95, -4.07, 5.85],
  ]) {
    const r = i === 0 ? 1.16 : 1.24;
    m.lathe(
      [x, 0.3, z],
      [
        [r * 0.99, 0],
        [r, 0.24],
        [r * 0.79, h * 0.26],
        [r * 0.62, h * 0.57],
        [r * 0.65, h * 0.75],
        [r * 0.78, h * 0.95],
        [r * 0.81, h],
        [r * 0.69, h],
        [r * 0.59, h * 0.8],
      ],
      i ? 0x869995 : 0x759090,
      24
    );
    for (const [e, rad] of [
      [0.045, 0.99],
      [0.28, 0.78],
      [0.78, 0.67],
      [0.99, 0.8],
    ])
      m.rim([x, 0.3 + h * e, z], r * rad, 0.052, i ? c.copper : c.edge, [HALF_PI, 0, 0]);
    for (let k = 0; k < 10; k++) {
      const a = (k * TAU) / 10;
      m.beam(
        [x + Math.sin(a) * r * 1.02, 0.43, z + Math.cos(a) * r * 1.02],
        [x + Math.sin(a + 0.12) * r * 0.83, 1.39, z + Math.cos(a + 0.12) * r * 0.83],
        0.047,
        c.edge
      );
    }
    m.drum([x, h + 0.08, z], r * 0.68, r * 0.66, 0.13, c.iron);
    const fan = joint(root, 'fan' + i, [x, h + 0.25, z]),
      blades = new Clay();
    for (let n = 0; n < 7; n++) {
      const a = (n * TAU) / 7;
      leaf(
        blades,
        [Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11],
        [Math.sin(a + 0.34) * r * 0.65, 0.045, Math.cos(a + 0.34) * r * 0.65],
        0.103,
        0.025,
        [0, 1, 0],
        i ? c.jade : c.teal
      );
    }
    blades.egg(O, [0.14, 0.065, 0.14], c.brass);
    blades.finish(fan);
  }
  m.box([0.91, 1.03, -1.81], [2.66, 1.47, 0.75], c.blue);
  for (let i = 0; i < 12; i++)
    m.box([-0.27 + i * 0.211, 1.03, -1.381], [0.087, 1.23, 0.14], i % 2 ? c.iron : c.edge);
  for (const x of [-0.27, 2.06]) m.box([x, 1.86, -1.8], [0.54, 0.18, 0.83], c.copper);
  enamelSign(root, [0.93, 1.54, -1.28], 2.24, 'Projected sales  $3.7T', 'WASHER REQUISITION PENDING', '#354d56');
  for (const [i, shade] of [c.teal, c.copper].entries()) {
    const x = -2.54 + i * 0.38;
    m.tube(
      [
        [x, 0.74, -3.65],
        [x, 0.73, -2.23],
        [x, 0.73, -1.51],
        [x, 0.99, -1.16],
        [x, 1.55, -1.02],
        [x + 0.31, 1.86, -1.02],
        [x + 1.1, 1.86, -1.02],
      ],
      [0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15],
      shade,
      12
    );
    m.rim([x, 0.73, -2.01], 0.17, 0.042, c.edge);
    m.rim([x, 1.34, -1.04], 0.17, 0.045, c.brass, [HALF_PI, 0, 0]);
  }
  m.tube(
    [
      [-1.26, 1.83, -1.02],
      [-0.87, 1.64, -1.02],
      [-0.84, 0.84, -0.95],
      [-0.8, 0.49, -0.63],
      [-0.45, 0.45, -0.35],
    ],
    [0.2, 0.2, 0.2, 0.2, 0.18],
    c.teal,
    12
  );
  const valve = joint(root, 'valve', [-0.83, 1.13, -0.77]),
    w = new Clay();
  wheel(w, 0.38, 6, c.copper, c.brick);
  w.finish(valve);
  m.finish(root);
  return root;
}

function fieldBenchmark() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.gold);
  for (const s of [-1, 1]) {
    m.drum([s * 0.95, 0.11, -1.65], 0.18, 0.25, 0.21, c.iron, O, 8);
    m.beam([s * 0.95, 0.14, -1.65], [s * 0.95, 2.29, -1.65], 0.068, c.copper);
    m.beam([s * 0.96, 0.23, -1.65], [s * 1.09, 0.09, -2.01], 0.041, c.edge);
  }
  m.box([0, 1.62, -1.66], [2.01, 1.13, 0.13], c.brass);
  m.box([0, 1.62, -1.574], [1.89, 1.02, 0.054], 0x354e55);
  for (let i = 0; i < 5; i++) {
    const x = -0.68 + i * 0.31;
    m.box([x, 1.5, -1.525], [0.036, 0.53, 0.03], c.edge);
    m.box([x, 1.39 + (i % 3) * 0.105, -1.498], [0.174, 0.049, 0.04], i === 3 ? c.brick : c.jade);
  }
  m.box([0, 1.98, -1.516], [1.52, 0.054, 0.035], c.cream);
  for (let i = 0; i < 7; i++) {
    const a = THREE.MathUtils.degToRad(-68 + i * 22);
    m.box(
      [Math.sin(a) * 0.78, 0.055, Math.cos(a) * 0.78],
      [0.055, 0.035, i % 3 === 0 ? 0.2 : 0.11],
      i % 3 === 0 ? c.gold : c.cream,
      [0, a, 0]
    );
  }
  const cursor = joint(root, 'score-slider', [-0.66, 1.87, -1.479]),
    q = new Clay();
  q.box(O, [0.13, 0.13, 0.055], c.gold);
  q.finish(cursor);
  m.finish(root);
  return root;
}
function interviewDesk() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.jade);
  for (const x of [-0.91, 0.91])
    for (const z of [-1.7, -1.08]) m.beam([x, 0.015, z], [x * 0.94, 0.97, z], 0.062, c.pine);
  m.box([0, 0.97, -1.38], [2.23, 0.14, 0.95], c.oak);
  m.box([0, 0.69, -1.67], [1.89, 0.43, 0.1], c.teal);
  m.egg([0, 0.59, -2.1], [0.39, 0.085, 0.3], c.brick);
  m.box([0, 0.91, -2.36], [0.63, 0.58, 0.12], c.pine, [-0.14, 0, 0]);
  m.box([0, 0.95, -2.313], [0.5, 0.36, 0.095], c.brick, [-0.14, 0, 0]);
  m.beam([0, 0.03, -2.11], [0, 0.58, -2.11], 0.069, c.iron);
  for (let j = 0; j < 3; j++)
    m.box([-0.44 + 0.024 * j, 1.067 + 0.019 * j, -1.31], [0.53, 0.027, 0.54], j % 2 ? 0xe0ceaa : c.cream, [
      0,
      -0.13 + j * 0.077,
      0,
    ]);
  for (let j = 0; j < 4; j++)
    m.box([-0.42, 1.125, -1.45 + j * 0.074], [0.28 - j * 0.023, 0.007, 0.011], c.iron, [0, 0.025, 0]);
  m.drum([0.61, 1.083, -1.38], 0.17, 0.2, 0.068, c.iron);
  m.beam([0.61, 1.108, -1.38], [0.61, 1.43, -1.38], 0.029, c.copper);
  const mic = joint(root, 'microphone', [0.61, 1.43, -1.38]),
    cap = new Clay();
  cap.beam([0, 0, 0], [-0.1, 0.12, 0.085], 0.027, c.edge);
  cap.egg([-0.12, 0.17, 0.107], [0.1, 0.15, 0.093], c.iron, [-0.46, 0, -0.5]);
  for (let i = 0; i < 4; i++)
    cap.rim([-0.12, 0.12 + i * 0.036, 0.1], 0.089, 0.009, c.brass, [HALF_PI, 0, -0.14]);
  cap.finish(mic);
  m.finish(root);
  return root;
}
function sourceDrawer() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.teal);
  m.box([0, 0.12, -1.62], [1.58, 0.22, 0.96], c.pine);
  m.box([0, 1.02, -1.62], [1.46, 1.68, 0.79], 0x5d756e);
  m.box([0, 1.9, -1.62], [1.58, 0.12, 0.94], c.oak);
  for (const x of [-0.6, 0.6]) m.box([x, 1.02, -1.2], [0.06, 1.65, 0.07], c.brass);
  for (let i = 0; i < 3; i++) {
    const y = 0.5 + i * 0.51,
      drawer = i === 1 ? new Clay() : m;
    const z = i === 1 ? 0 : -1.2,
      centerY = i === 1 ? 0 : y;
    drawer.box([0, centerY, z], [1.1, 0.44, 0.083], i === 1 ? c.oak : 0x7b8b77);
    drawer.box([0, centerY + 0.07, z + 0.05], [0.39, 0.105, 0.025], c.brass);
    drawer.box([0, centerY + 0.07, z + 0.066], [0.31, 0.063, 0.013], c.cream);
    drawer.beam([-0.12, centerY - 0.064, z + 0.092], [0.12, centerY - 0.064, z + 0.092], 0.022, c.iron);
    if (i === 1) {
      drawer.box([0, -0.12, -0.23], [1.03, 0.11, 0.51], c.timber);
      for (let j = 0; j < 4; j++)
        drawer.box(
          [-0.06 + 0.03 * j, -0.04 + 0.023 * j, -0.25 + j * 0.025],
          [0.66, 0.032, 0.36],
          j % 2 ? c.cream : 0xe2cfa6,
          [0, j * 0.07, 0]
        );
      drawer.finish(joint(root, 'log-drawer', [0, y, -1.2]));
    }
  }
  m.beam([0.51, 1.98, -1.7], [0.51, 2.47, -1.7], 0.024, c.copper);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    m.beam([0.51, 2.45, -1.7], [0.51 + Math.cos(a) * 0.23, 2.45, -1.7 + Math.sin(a) * 0.23], 0.019, c.brass);
    m.egg([0.51 + Math.cos(a) * 0.24, 2.45, -1.7 + Math.sin(a) * 0.24], [0.068, 0.041, 0.065], c.copper);
  }
  m.finish(root);
  return root;
}
function quietAlcove() {
  const root = new THREE.Group(),
    m = new Clay();
  pad(m, c.jade);
  for (const s of [-1, 1]) {
    m.beam([s * 1.08, -0.01, -1.63], [s * 1.08, 2.29, -1.63], 0.096, c.oak);
    m.beam([s * 0.92, -0.01, -2.44], [s * 0.92, 2.13, -2.44], 0.075, c.timber);
    m.beam([s * 1.05, 1.6, -1.65], [s * 0.71, 2.29, -1.65], 0.053, c.oak);
  }
  for (let i = 0; i < 8; i++)
    m.box([-0.85 + i * 0.242, 1.08, -2.46], [0.143, 2.0, 0.087], i % 2 ? c.timber : c.oak);
  roof(m, [0, 2.27, -2.01], 2.64, 1.39, 0.34, 0x548b7d);
  m.box([-0.11, 0.46, -2.01], [1.63, 0.11, 0.4], c.oak);
  for (const x of [-0.72, 0.55]) m.box([x, 0.22, -2.01], [0.13, 0.44, 0.34], c.pine);
  m.tube(
    [
      [0.93, 1.49, -1.66],
      [0.82, 1.79, -1.6],
      [0.57, 1.89, -1.58],
      [0.4, 1.76, -1.58],
    ],
    [0.033, 0.035, 0.035, 0.028],
    c.brass
  );
  m.lathe(
    [0.4, 1.61, -1.58],
    [
      [0.034, 0.13],
      [0.12, 0.08],
      [0.21, -0.026],
      [0.21, -0.055],
      [0.18, -0.055],
      [0.1, 0.036],
    ],
    c.teal,
    16
  );
  const glow = joint(root, 'reading-light', [0.4, 1.5, -1.58]),
    b = new Clay();
  b.egg(O, [0.086, 0.105, 0.083], 0xffdb89);
  b.finish(glow);
  m.finish(root);
  return root;
}

export function createEntityModel(entity: FrontierEntity): THREE.Group {
  const { kind, variant } = entity,
    species =
      entity.species ??
      (kind === 'creature' && (variant === 'tickerjay' || variant === 'coilback') ? variant : 'reedskipper');
  const root = instance(
    [kind, variant, kind === 'track' || kind === 'creature' ? species : ''].join('/'),
    () => {
      if (kind === 'anchor') return anchor(variant === 'bough');
      if (kind === 'cargo') return cargo(variant);
      if (kind === 'track') return tracks(species, variant === 'trailhead');
      if (kind === 'creature') return species === 'coilback' ? coilback() : bird(species);
      if (variant === 'delta') return deltaMill();
      if (variant === 'exchange') return bellExchange();
      if (variant === 'compute') return coolingWorks();
      if (variant === 'benchmark') return fieldBenchmark();
      if (variant === 'interview') return interviewDesk();
      if (variant === 'source') return sourceDrawer();
      if (variant === 'quiet') return quietAlcove();
      return station();
    }
  );
  if (kind === 'anchor') {
    const height =
      entity.id === 'station:hook'
        ? 6.2
        : entity.id === 'station:crossing'
          ? 10.2
          : entity.siteId
            ? 7.4
            : 5.8 + (entity.phase / TAU) * 3.8;
    joints.get(root)!.support.scale.y = height / 7.4;
  }
  root.visible = entity.state !== 'hidden';
  return root;
}

export function poseEntity(group: THREE.Group, entity: FrontierEntity, t: number) {
  group.visible = entity.state !== 'hidden';
  if (!group.visible) return;
  const rig = joints.get(group);
  if (!rig) return;
  const a = t + entity.phase,
    working = entity.state === 'repaired';
  if (entity.kind === 'landmark') {
    const progress = working ? 1 : entity.state === 'ready' ? 0.71 : entity.state === 'primed' ? 0.34 : 0;
    if (rig['score-slider']) rig['score-slider'].position.x = -0.66 + 1.32 * progress;
    if (rig.microphone) rig.microphone.rotation.x = -0.24 * progress + Math.sin(a * 2.0) * progress * 0.04;
    if (rig['log-drawer']) rig['log-drawer'].position.z = -1.2 + 0.39 * progress;
    if (rig['reading-light'])
      rig['reading-light'].scale.setScalar(0.75 + 0.25 * progress + 0.038 * Math.sin(a * 1.6));
    if (rig['mill-wheel']) rig['mill-wheel'].rotation.z = a * (working ? 0.65 : 0.07);
    if (rig.bell) {
      rig.bell.rotation.z = Math.sin(a * 2.75) * (working ? 0.012 : 0.2 + (entity.meter ?? 0) * 0.22);
      rig.balance.rotation.z = working ? -0.24 : Math.sin(a * 1.36) * 0.18;
    }
    if (rig.fan0) {
      rig.fan0.rotation.y = a * (working ? 2.3 : 0.53);
      rig.fan1.rotation.y = -a * (working ? 1.9 : 0.65);
      rig.valve.rotation.z = working ? 1.26 : Math.sin(a * 0.8) * 0.074;
    }
    return;
  }
  if (entity.kind !== 'creature') return;
  const newt = (entity.species ?? entity.variant) === 'coilback',
    call = entity.state === 'calling' || entity.state === 'friendly';
  const step = Math.sin(a * (newt ? 2.6 : 4.4)),
    wary = entity.state === 'wary';
  rig.body.position.y = (newt ? 0.007 : 0.014) * (1 + Math.sin(a * 2.5));
  rig.head.rotation.y = Math.sin(a * 0.84) * 0.23;
  rig.head.rotation.x = call
    ? -0.12 - Math.max(0, Math.sin(a * 5.2)) * 0.16
    : Math.sin(a * 2.2) * 0.065 + (wary ? -0.14 : 0);
  rig.tail.rotation.y = Math.sin(a * (newt ? 2.2 : 1.55)) * (newt ? 0.27 : 0.089);
  if (newt) {
    for (const s of [-1, 1]) {
      rig['leg' + s + 'f'].rotation.z = step * s * 0.048;
      rig['leg' + s + 'b'].rotation.z = -step * s * 0.055;
    }
  } else {
    rig.tail.rotation.x = -0.055 + Math.sin(a * 2.33) * 0.069;
    for (const s of [-1, 1]) {
      rig['wing' + s].rotation.z = s * ((wary ? 0.24 : 0.045) + (call ? 0.23 : 0.027) * Math.abs(step));
      rig['leg' + s].rotation.x = s * step * (wary ? 0.18 : 0.065);
    }
  }
}
