import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import type { FrontierEntity, Species } from './types';

type V = [number, number, number];
type Ring = [y: number, radiusX: number, radiusZ: number, z?: number];
const TAU = Math.PI * 2,
  HALF_PI = Math.PI / 2;
const O: V = [0, 0, 0],
  ONE: V = [1, 1, 1];
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, metalness: 0.06 });
export const enamel = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.42,
  metalness: 0.16,
});
export const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const seaGlass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.035 });
// A thin pearl edge keeps the tentacles legible in shadow without adding lights to the world.
seaGlass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float pearl = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
    outgoingLight += vec3(.095, .48, .39) * pearl * pearl * pearl + diffuseColor.rgb * .14;
    #include <opaque_fragment>`
  );
};
const mantleInk = new THREE.MeshBasicMaterial({ color: 0x152641, side: THREE.BackSide });
const prototypes = new Map<string, THREE.Group>();
const joints = new WeakMap<THREE.Group, Record<string, THREE.Object3D>>();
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
  ivory: 0xf2edd2,
  petrol: 0x164655,
  amber: 0xffa733,
  aqua: 0x75ffe4,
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
export class Clay {
  private parts: THREE.BufferGeometry[] = [];
  constructor(private readonly material: THREE.Material = paint) {}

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
    if (!geo.hasAttribute('color')) {
      const rgb = new THREE.Color(col),
        n = geo.getAttribute('position').count;
      const color = new Float32Array(n * 3);
      for (let i = 0; i < color.length; i += 3) {
        color[i] = rgb.r;
        color[i + 1] = rgb.g;
        color[i + 2] = rgb.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    }
    this.parts.push(geo);
    return geo;
  }

  box(at: V, size: V, col: number, rot: V = O) {
    this.put(new THREE.BoxGeometry(), col, at, size, rot);
  }
  rounded(at: V, size: V, radius: number, col: number, rot: V = O) {
    this.put(new RoundedBoxGeometry(...size, 1, radius), col, at, ONE, rot);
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
  tube(points: V[], radii: number[], col: number, sides = 8, roundTip = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(v)),
      n = (points.length - 1) * 4,
      last = roundTip ? n + 4 : n;
    const frames = curve.computeFrenetFrames(n, false);
    const vertices: number[] = [],
      indices: number[] = [];
    for (let i = 0; i <= last; i++) {
      const row = Math.min(i, n),
        t = row / n,
        center = curve.getPointAt(t),
        u = t * (radii.length - 1),
        k = Math.floor(u);
      let radius = THREE.MathUtils.lerp(radii[k], radii[Math.min(k + 1, radii.length - 1)], u - k);
      if (i > n) {
        const angle = ((i - n) / (last - n)) * 1.49;
        center.addScaledVector(frames.tangents[n], radius * Math.sin(angle));
        radius *= Math.cos(angle);
      }
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides;
        const p = center
          .clone()
          .addScaledVector(frames.normals[row], radius * Math.cos(a))
          .addScaledVector(frames.binormals[row], radius * Math.sin(a));
        vertices.push(p.x, p.y, p.z);
        if (i < last) {
          const a0 = i * sides + j,
            b0 = i * sides + ((j + 1) % sides);
          indices.push(a0, b0, a0 + sides, b0, b0 + sides, a0 + sides);
        }
      }
    }
    for (let j = 1; j < sides - 1; j++)
      indices.push(0, j + 1, j, last * sides, last * sides + j, last * sides + j + 1);
    return this.surface(vertices, indices, col);
  }
  surface(vertices: number[], indices: number[], col: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return this.put(g, col);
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
    return this.surface(p, ix, col);
  }
  finish(parent: THREE.Group, outline = 0, rig?: THREE.Skeleton) {
    if (!this.parts.length) return;
    const geo = mergeGeometries(this.parts, false);
    if (!geo) throw new Error('Incompatible Frontier sculpture geometry');
    function addMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
      const mesh = rig ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material);
      mesh.userData.sharedGeometry = true;
      parent.add(mesh);
      if (rig && mesh instanceof THREE.SkinnedMesh) mesh.bind(rig);
      return mesh;
    }
    const mesh = addMesh(geo, this.material);
    mesh.castShadow = mesh.receiveShadow = this.material !== lamps;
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
      addMesh(edgeGeometry, mantleInk);
    }
    this.parts = [];
  }
}

const mint = 0x27d5b7,
  shade = 0x148c85,
  light = 0x97ffe0;

// A surveyor's satchel. Its compass, map and leather bindings face the chase camera.
function fieldPack(parent: THREE.Group) {
  const pack = joint(parent, 'satchel', [0, 0.87, -0.284]),
    m = new Clay(enamel),
    l = new Clay(lamps);
  const leather = 0x8f412b,
    canvas = 0xe57424,
    brass = 0xffb83d;
  m.rounded([0, -0.03, -0.065], [0.49, 0.435, 0.225], 0.07, c.ink);
  m.rounded([0, -0.023, -0.103], [0.457, 0.406, 0.22], 0.062, canvas);
  m.rounded([0, -0.109, -0.21], [0.378, 0.181, 0.064], 0.031, leather);
  m.rounded([0, -0.103, -0.222], [0.36, 0.139, 0.06], 0.03, c.amber);
  m.rounded([0, 0.065, -0.197], [0.461, 0.176, 0.118], 0.046, brass);
  // Scrolled chart with two securing straps and a brass sighting tube.
  m.drum([0, 0.202, -0.09], 0.069, 0.069, 0.566, c.ivory, [0, 0, HALF_PI], 16);
  for (const s of [-1, 1]) {
    m.drum([s * 0.284, 0.202, -0.09], 0.04, 0.04, 0.005, c.oak, [0, 0, HALF_PI]);
    m.drum([s * 0.15, 0.202, -0.09], 0.073, 0.073, 0.043, leather, [0, 0, HALF_PI], 16);
    m.rounded([s * 0.15, 0.016, -0.245], [0.047, 0.278, 0.044], 0.019, leather);
    m.rounded([s * 0.15, -0.072, -0.268], [0.069, 0.056, 0.015], 0.007, brass);
    m.box([s * 0.15, -0.072, -0.277], [0.041, 0.029, 0.008], c.ink);
    m.tube(
      [
        [s * 0.21, 0.089, -0.04],
        [s * 0.287, 0.13, 0.065],
        [s * 0.337, 0.068, 0.12],
        [s * 0.326, -0.14, 0.12],
        [s * 0.21, -0.186, -0.038],
      ],
      [0.031, 0.034, 0.031],
      c.petrol
    );
  }
  m.drum([0.245, -0.039, -0.087], 0.052, 0.052, 0.279, c.petrol);
  for (const y of [0.089, -0.067, -0.166]) m.drum([0.245, y, -0.087], 0.056, 0.056, 0.028, brass);
  // The long and short points of the star stay distinct at game scale.
  m.drum([0, 0.015, -0.249], 0.111, 0.111, 0.042, c.ink, [HALF_PI, 0, 0], 24);
  m.rim([0, 0.015, -0.27], 0.102, 0.009, c.cream);
  l.rim([0, 0.015, -0.272], 0.088, 0.008, c.aqua);
  for (const s of [-1, 1]) {
    l.beam([0, 0.015, -0.278], [0, 0.015 + s * 0.089, -0.278], 0.032, 0xfaffeb, 0.001, 4);
    l.beam([0, 0.015, -0.278], [s * 0.068, 0.015, -0.278], 0.022, c.aqua, 0.001, 4);
  }
  m.finish(pack);
  l.finish(pack);
  // A forked pennant swings clear of the curl of the left arm.
  const pennant = joint(pack, 'ribbon', [-0.222, 0.174, -0.134]);
  for (const s of [-1, 1]) {
    m.tube(
      [
        [0, 0, 0],
        [-0.064, -0.049, -0.081],
        [-0.128, s * 0.044 - 0.095, -0.167],
        [-0.205, s * 0.061 - 0.107, -0.245 + s * 0.038],
      ],
      [0.034, 0.039, 0.024, 0.005],
      s > 0 ? 0xff6241 : 0xbf2d30,
      5
    );
  }
  m.finish(pennant);
}

function mantle() {
  const root = new THREE.Group(),
    puppet = joint(root, 'mantle');
  const skin = new Clay(seaGlass),
    shell = new Clay(enamel);
  const body = skin.hull(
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
  const pigment = body.getAttribute('color'),
    positions = body.getAttribute('position'),
    top = new THREE.Color(0x48edc3),
    tone = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    tone.set(0x11aa9f).lerp(top, THREE.MathUtils.smoothstep(positions.getY(i), 0.43, 1.46));
    pigment.setXYZ(i, tone.r, tone.g, tone.b);
  }
  // Mantle fins fold away from the face, with the pointed tips visible from the back.
  for (const s of [-1, 1]) {
    skin.tube(
      [
        [s * 0.24, 1.29, -0.01],
        [s * 0.36, 1.21, -0.06],
        [s * 0.475, 1.13, -0.07],
        [s * 0.505, 1.015, -0.04],
      ],
      [0.083, 0.097, 0.07, 0.014],
      mint
    );
    skin.tube(
      [
        [s * 0.328, 1.22, -0.08],
        [s * 0.443, 1.13, -0.1],
        [s * 0.5, 1.025, -0.047],
      ],
      [0.043, 0.042, 0.008],
      shade
    );
  }
  skin.finish(puppet, 0.012);
  fieldPack(puppet);
  // Each eye pixel follows the curved surface of the mantle. Both pixel silhouettes and the
  // recess around the mouth follow the red/blue 114×124 campaign sprite.
  const eyeRows = ['.1111.', '122221', '123421', '122321', '122221', '.1111.'],
    eyes = joint(puppet, 'eyes'),
    glints = new Clay(lamps);
  function faceDepth(x: number, y: number) {
    const rx = y < 0.62 ? 0.386 : 0.4,
      rz = y < 0.62 ? 0.284 : 0.302;
    return rz * Math.sqrt(Math.max(0.03, 1 - (x / rx) ** 2));
  }
  function pixel(
    x: number,
    y: number,
    width: number,
    height: number,
    color: number,
    relief: number,
    luminous = false
  ) {
    const slope = (faceDepth(x + 0.006, y) - faceDepth(x - 0.006, y)) / 0.012;
    (luminous ? glints : shell).box(
      [x, y, faceDepth(x, y) + 0.009 + relief],
      [width * Math.hypot(1, slope) * 1.012, height, 0.014 + relief],
      color,
      [0, -Math.atan(slope), 0]
    );
  }
  for (const s of [-1, 1]) {
    const palette =
      s < 0 ? [0, 0x40191d, 0xa11e25, 0x60191a, 0xffefe7] : [0, 0x0a1335, 0x182954, 0x0a193b, 0xe3fffc];
    eyeRows.forEach((row, iy) =>
      [...row].forEach((digit, ix) => {
        if (digit !== '.')
          pixel(
            s * 0.199 + (ix - 2.5) * 0.038,
            0.773 + (2.5 - iy) * 0.041,
            0.038,
            0.041,
            palette[+digit],
            digit === '4' ? 0.012 : 0.004,
            digit === '4'
          );
      })
    );
    pixel(s * 0.199 - 0.041, 0.735, 0.019, 0.021, s < 0 ? 0xff9c7d : 0x84e1e5, 0.012, true);
  }
  shell.finish(eyes);
  glints.finish(eyes);
  for (const [x, y] of [
    [-0.067, 0.586],
    [-0.034, 0.558],
    [0, 0.558],
    [0.034, 0.558],
    [0.067, 0.586],
  ])
    pixel(x, y, 0.036, 0.029, 0x10273a, 0.003);
  shell.finish(joint(puppet, 'smile'));
  for (const s of [-1, 1]) {
    pixel(s * 0.232, 0.605, 0.067, 0.026, 0xff9c92, 0.004, true);
    pixel(s * 0.276, 0.61, 0.019, 0.018, 0xffd1b5, 0.004, true);
  }
  // Three small stepped highlights run up one side of the pointed hood.
  for (const [x, y, z, w, h] of [
    [0.175, 1.305, 0.194, 0.053, 0.07],
    [0.109, 1.398, 0.161, 0.057, 0.037],
    [0.128, 1.35, 0.187, 0.055, 0.063],
  ]) {
    glints.box([-x, y, z], [w, h, 0.011], light, [0, -0.48, 0]);
  }
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of [
      [0.306, 1.23, -0.142, 0.03],
      [0.374, 1.202, -0.152, 0.023],
      [0.416, 1.16, -0.144, 0.014],
      [0.175, 1.266, -0.209, 0.028],
      [0.233, 1.23, -0.197, 0.017],
    ])
      glints.put(new THREE.SphereGeometry(1, 8, 5), light, [x * s, y, z], [r, r, r * 0.38], [0, -s * 0.6, 0]);
  }
  glints.finish(puppet);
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
  // A single skin blends each arm into its independently animated curl. The outline
  // follows the same weights, so there are no joints to split open mid-stride.
  const bones: THREE.Bone[] = [];
  arms.forEach(({ root: at, points, radii }, i) => {
    const arm = new THREE.Bone(),
      end = new THREE.Bone(),
      side = i % 4 === 0;
    arm.name = 'arm' + i;
    end.name = 'curl' + i;
    arm.position.set(...at);
    end.position.set(...points[2]);
    puppet.add(arm);
    arm.add(end);
    bones.push(arm, end);
    function weight(part: THREE.BufferGeometry) {
      const pos = part.getAttribute('position'),
        indices = new THREE.Uint16BufferAttribute(new Uint16Array(pos.count * 4), 4),
        weights = new THREE.Float32BufferAttribute(new Float32Array(pos.count * 4), 4);
      for (let k = 0; k < pos.count; k++) {
        const curl = side
          ? THREE.MathUtils.smoothstep(Math.abs(pos.getX(k)), 0.13, 0.26)
          : THREE.MathUtils.smoothstep(-pos.getY(k), 0.17, 0.37);
        indices.setXY(k, i * 2, i * 2 + 1);
        weights.setXY(k, 1 - curl, curl);
      }
      part.setAttribute('skinIndex', indices);
      part.setAttribute('skinWeight', weights);
      part.translate(...at);
    }
    weight(skin.tube(points, radii, mint, 12, true));
    if (side) {
      const curve = new THREE.CatmullRomCurve3(points.map(v));
      for (const u of [0.68, 0.795, 0.897]) {
        const q = curve.getPointAt(u);
        weight(
          skin.put(
            new THREE.SphereGeometry(1, 8, 5),
            light,
            [q.x, q.y, q.z + 0.055 - (u - 0.68) * 0.074],
            [0.021, 0.021, 0.012]
          )
        );
      }
    }
  });
  puppet.updateMatrixWorld();
  skin.finish(puppet, 0.007, new THREE.Skeleton(bones));
  return root;
}

function instance(key: string, build: () => THREE.Group) {
  if (!prototypes.has(key)) prototypes.set(key, build());
  const source = prototypes.get(key)!,
    result = key === 'minty' ? (cloneRig(source) as THREE.Group) : source.clone(true),
    parts: Record<string, THREE.Object3D> = {};
  result.traverse((obj) => {
    if (obj.name && (obj instanceof THREE.Group || obj instanceof THREE.Bone)) parts[obj.name] = obj;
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
    pulse = Math.sin(t * 8.8),
    stride = airborne ? 0 : step,
    breath = Math.sin(t * 2.5),
    hello = airborne ? 0 : (1 - step) * THREE.MathUtils.smoothstep(Math.sin(t * 0.77 - 1.8), 0.81, 0.983),
    stretch = airborne ? 0.037 : 0.011 * breath + stride * 0.032 * (2 * Math.abs(pulse) - 1);
  j.mantle.position.y = breath * 0.01 + Math.abs(pulse) * stride * 0.066;
  j.mantle.rotation.x = hooked ? -0.18 : airborne ? -0.08 : 0.09 * step;
  j.mantle.rotation.y = -hello * 0.185;
  j.mantle.rotation.z = Math.sin(t * 1.6) * 0.012 - pulse * stride * 0.042 - 0.044 * hello;
  j.mantle.scale.set(1 - stretch / 2, 1 + stretch, 1 - stretch / 2);
  // Keep the centre of both eyes fixed during a blink. The two cycles vary the interval.
  const blink = Math.max(
    0.065,
    Math.min(1, Math.abs(Math.sin(t * 0.91 + 1.1 + 0.32 * Math.sin(t * 1.3))) * 9)
  );
  j.eyes.scale.y = blink;
  j.eyes.position.y = 0.773 * (1 - blink);
  j.smile.scale.x = 1 + hello * 0.18;
  j.smile.scale.y = airborne ? 1.33 : 1 + 0.32 * hello;
  j.smile.position.y = 0.56 * (1 - j.smile.scale.y);
  j.satchel.position.y = 0.87 - Math.cos(t * 17.6 - 0.6) * stride * 0.022;
  j.satchel.rotation.z = Math.sin(t * 8.8 - 0.45) * stride * 0.064;
  j.ribbon.rotation.set(0.34 * step + 0.21 * Math.sin(t * 6), 0.11 * Math.sin(t * 4.5), breath * 0.105);
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1,
      offset = (i % 4) * 1.59 + (s > 0 ? Math.PI : 0),
      phase = t * 8.8 + offset,
      rest = t * 2.2 + offset;
    j['arm' + i].rotation.set(
      Math.sin(rest) * 0.055 + Math.sin(phase) * stride * 0.43 + (airborne ? 0.16 : 0),
      0,
      s * Math.sin(rest * 0.71) * 0.057 +
        (i % 4 === 0
          ? s * (hooked ? 0.91 : airborne ? 0.46 : s > 0 ? hello * (0.73 + 0.18 * pulse) : 0)
          : airborne
            ? s * (0.22 + Math.sin(phase) * 0.173)
            : 0)
    );
    j['curl' + i].rotation.set(
      Math.sin(rest - 0.8) * 0.09 + Math.sin(phase - 0.8) * stride * 0.23,
      s * Math.cos(rest) * 0.06,
      s * Math.cos(rest - 0.7) * 0.13 + (i === 4 ? hello * Math.sin(t * 14) * 0.49 : 0)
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

function eye(clay: Clay, where: V, side: number, scale: number, iris: number) {
  const [x, y, z] = where;
  const sphere = (dx: number, dy: number, dz: number, w: number, h: number, d: number, col: number) => {
    clay.put(
      new THREE.SphereGeometry(1, 12, 8),
      col,
      [x + dx * scale, y + dy * scale, z + dz * scale],
      [w * scale, h * scale, d * scale],
      [0, 0.409 * side, 0]
    );
  };
  sphere(0, 0, 0, 1, 1.09, 0.706, iris);
  sphere(side * 0.091, 0.04, 0.213, 0.906, 0.976, 0.649, 0x1b1b30);
  sphere(side * 0.205 - 0.211, 0.351, 0.753, 0.223, 0.239, 0.131, 0xfffff8);
  sphere(side * 0.23 + 0.192, -0.214, 0.713, 0.093, 0.102, 0.085, 0xfee4af);
}

function bird(species: 'reedskipper' | 'tickerjay') {
  const rail = species === 'reedskipper',
    root = new THREE.Group(),
    body = joint(root, 'body'),
    chest = new Clay(enamel);
  const back = rail ? 0xbd6a36 : 0x3363b4,
    breast = rail ? 0xffcd82 : 0xc9f5f3;
  chest.egg([0, 0.421, -0.025], [0.211, 0.221, rail ? 0.31 : 0.255], back, [-0.27, 0, 0]);
  chest.egg([0, 0.403, 0.089], [0.199, 0.209, 0.206], breast, [-0.32, 0, 0]);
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
  const neck = joint(body, 'head', [0, 0.557, 0.136]),
    h = new Clay(enamel);
  h.put(
    new THREE.SphereGeometry(1, 22, 14),
    rail ? 0xd58046 : 0x4f98cf,
    [0, 0.073, 0.01],
    [rail ? 0.177 : 0.19, rail ? 0.153 : 0.17, 0.177]
  );
  for (const s of [-1, 1]) {
    h.egg([s * 0.073, 0.027, 0.086], [0.091, 0.067, 0.077], rail ? 0xffd890 : 0xe6f6e9);
    if (rail)
      h.tube(
        [
          [s * 0.119, 0.094, 0.122],
          [s * 0.157, 0.101, 0.051],
          [s * 0.171, 0.101, -0.044],
        ],
        [0.018, 0.025, 0.001],
        0x793722
      );
    h.egg([s * 0.123, 0.024, 0.145], [0.026, 0.013, 0.011], rail ? 0xff9074 : 0xa3d1ed, [0, s * 0.47, 0]);
    eye(h, [s * 0.094, 0.091, 0.148], s, rail ? 0.046 : 0.052, rail ? 0xf9b443 : 0x96dfed);
  }
  for (let i = -1; i <= 1; i++) {
    const lift = (rail ? 0.275 : 0.341) - Math.abs(i) * 0.034;
    h.tube(
      [
        [i * 0.042, 0.202, 0.017],
        [i * 0.051, lift - 0.038, -0.013],
        [i * 0.067, lift, -0.066],
        [i * 0.083, lift - 0.012, -0.112],
      ],
      [0.026, 0.038, 0.026, 0.004],
      rail ? (i ? 0x90472e : 0xf5a34c) : i ? 0x284d98 : 0x65c4e9
    );
  }
  h.egg([0, 0.023, 0.19], [0.051, 0.03, 0.072], rail ? 0xca6532 : 0x223149);
  h.tube(
    [
      [0, 0.056, 0.143],
      [0, 0.057, 0.193],
      [0, 0.045, rail ? 0.29 : 0.229],
      [0, 0.037, rail ? 0.372 : 0.285],
    ],
    [0.042, 0.048, 0.028, 0.004],
    rail ? 0xffb336 : 0x2b4167,
    12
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
    const wing = joint(body, 'wing' + s, [s * 0.17, 0.511, 0.055]),
      w = new Clay(enamel);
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
      footColor = rail ? 0xed9f39 : 0x37385b;
    foot.tube(
      [
        [0, 0, 0],
        [s * 0.008, -0.1, -0.038],
        [s * 0.018, -0.255, 0.003],
        [s * 0.02, -0.278, 0.023],
      ],
      [0.027, 0.023, 0.018, 0.02],
      footColor,
      6
    );
    foot.egg([s * 0.02, -0.271, 0.043], [0.048, 0.031, 0.076], footColor);
    for (const direction of [-1, 0, 1]) {
      const len = rail ? 0.15 : 0.083;
      foot.tube(
        [
          [s * 0.02, -0.278, 0.023],
          [s * 0.02 + direction * len * 0.35, -0.286, 0.056],
          [s * 0.02 + direction * len * 0.57, -0.295, 0.035 + len * (1 - Math.abs(direction) * 0.12)],
        ],
        [0.017, 0.014, 0.009],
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
    h = new Clay(enamel);
  h.egg([0, 0.021, 0.073], [0.213, 0.13, 0.194], 0x56c5a8);
  h.egg([0, -0.038, 0.117], [0.19, 0.087, 0.156], 0xbae7b0);
  for (const s of [-1, 1]) {
    h.egg([s * 0.119, 0.08, 0.127], [0.085, 0.09, 0.089], 0x49b09c);
    eye(h, [s * 0.131, 0.094, 0.19], s, 0.052, 0xffce6d);
    h.egg([s * 0.046, 0.043, 0.26], [0.012, 0.009, 0.007], 0x2a5b59);
    h.egg([s * 0.156, 0.008, 0.202], [0.027, 0.011, 0.01], 0xf9b59b, [0, 0.78 * s, 0]);
  }
  h.tube(
    [
      [-0.098, 0.002, 0.251],
      [-0.059, -0.017, 0.269],
      [0, -0.022, 0.274],
      [0.059, -0.017, 0.269],
      [0.098, 0.002, 0.251],
    ],
    [0.003, 0.007, 0.007, 0.007, 0.003],
    0x1e4e55,
    6
  );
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
  clay.rim(at, radius, radius * 0.194, c.amber);
  clay.rim(at, radius * 0.803, radius * 0.075, c.aqua);
  for (const s of [-1, 1])
    clay.drum(
      [at[0] + s * radius, at[1], at[2]],
      0.225 * radius,
      0.225 * radius,
      0.51 * radius,
      c.ivory,
      [0, 0, 0.14]
    );
}

function anchor(bough: boolean) {
  const root = new THREE.Group(),
    shaft = joint(root, 'support'),
    p = new Clay(bough ? paint : enamel),
    top = new Clay(lamps);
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
    p.finish(shaft);
  } else {
    const a: V = [-0.93, -7.8, -0.28],
      b: V = [-0.65, -0.411, -0.18];
    p.beam(a, b, 0.183, c.petrol, 0.118, 12);
    p.beam([-1.34, -7.8, -0.36], [-0.859, -3.42, -0.24], 0.13, c.copper, 0.068);
    const axis = (y: number) =>
      v(a)
        .lerp(v(b), (y - a[1]) / (b[1] - a[1]))
        .toArray() as V;
    for (let i = 0; i < 3; i++) {
      const y = -6.89 + i * 2.013,
        radius = 0.201 - i * 0.014;
      p.beam(axis(y), axis(y + 1.698), radius, c.ivory, radius - 0.015, 12);
      p.beam(axis(y), axis(y + 0.121), radius + 0.018, c.copper, radius + 0.018, 12);
      p.beam(axis(y - 0.145), axis(y - 0.081), radius - 0.01, c.amber, radius - 0.01, 12);
    }
    p.drum([-0.94, -7.28, -0.261], 0.289, 0.483, 0.479, c.petrol);
    // The bracket is fixed to the ring. Only the mast stretches on steep terrain.
    p.finish(shaft);
    p.tube(
      [
        [-0.713, -1.069, -0.198],
        [-0.633, 0.31, -0.192],
        [-0.47, 0.577, -0.15],
        [0.114, 0.577, 0.026],
      ],
      [0.116, 0.143, 0.13, 0.087],
      c.petrol,
      10
    );
    p.beam([-0.717, -0.008, -0.22], [-0.235, 0.572, -0.059], 0.044, c.copper);
    p.rounded([-0.642, -0.679, -0.128], [0.386, 0.73, 0.293], 0.087, c.petrol);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        p.box([-0.642, -0.85 + 0.134 * i, -0.128 + s * 0.15], [0.254, 0.053, 0.031], c.amber);
      }
    }
    p.drum([-0.625, 0.566, -0.171], 0.124, 0.179, 0.231, c.copper);
    p.rim(O, 0.404, 0.05, c.copper);
    top.drum([-0.625, 0.734, -0.171], 0.094, 0.113, 0.146, c.aqua);
    p.finish(root);
  }
  top.beam([0, bough ? 0.49 : 0.579, 0], [0, 0.362, 0], 0.064, c.iron);
  guideRing(top, O, 0.356);
  top.finish(root);
  return root;
}

function cargo(variant: string) {
  const root = new THREE.Group(),
    p = new Clay();
  if (variant === 'manuscript-bale') {
    for (let n = 0; n < 11; n++) {
      const skew = Math.sin(n * 2.4) * 0.09;
      p.box(
        [skew, 0.084 + n * 0.06, 0.02 * Math.cos(n)],
        [1.14, 0.061, 0.83],
        [0xe9d7a9, 0xf5e7c6, 0xcfc49b][n % 3],
        [0, skew * 1.6, 0]
      );
    }
    for (const x of [-0.34, 0.34]) {
      p.box([x, 0.37, 0.007], [0.057, 0.71, 0.96], c.copper);
    }
    p.rim([0, 0.8, 0], 0.15, 0.033, c.brass);
    for (let n = 0; n < 3; n++) p.box([0, 0.721, -0.25 + n * 0.085], [0.43 - n * 0.05, 0.009, 0.026], c.iron);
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
  m.rounded([x, y - 0.074, z], [width - 0.14, 0.25, depth - 0.14], 0.085, c.petrol);
  m.rounded(at, [width, 0.17, depth], 0.074, c.ivory);
  for (let n = 0; n < 12; n++)
    m.box(
      [x - width * 0.44 + n * width * 0.08, y + 0.1, z],
      [width * 0.078, 0.043, depth - 0.11],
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
      m.drum([x + s * width * 0.45, y - 0.21, z + f * depth * 0.4], 0.19, 0.128, 0.16, c.copper);
      m.drum([x + s * (width * 0.45 + 0.06), 0.07, z + f * depth * 0.4], 0.15, 0.21, 0.31, c.petrol);
    }
}
function pad(m: Clay, color: number) {
  m.drum([0, 0.046, 0], 0.54, 0.6, 0.09, c.petrol, O, 24);
  m.drum([0, 0.093, 0], 0.26, 0.27, 0.024, c.ink);
  m.rim([0, 0.097, 0], 0.49, 0.035, color, [HALF_PI, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = i * HALF_PI;
    m.box([Math.sin(a) * 0.345, 0.103, Math.cos(a) * 0.345], [0.085, 0.025, 0.16], color, [0, a, 0]);
    m.beam([0, 0.111, 0], [Math.sin(a) * 0.225, 0.111, Math.cos(a) * 0.225], 0.061, c.ivory, 0.001, 4);
  }
}
// Use the same scale, type and paint on the workbench, the summit signs and district buildings.
export function drawPlaque(
  pen: CanvasRenderingContext2D,
  height: number,
  title: string,
  line: string,
  color: string
) {
  pen.fillStyle = color;
  pen.fillRect(0, 0, 512, height);
  pen.strokeStyle = '#efbd6d';
  pen.lineWidth = 3;
  pen.strokeRect(5, 5, 502, height - 10);
  pen.textAlign = 'center';
  pen.fillStyle = '#fff9e7';
  pen.font = '800 ' + Math.round(height * 0.41) + 'px "Avenir Next", sans-serif';
  pen.fillText(title, 256, height * 0.5, 468);
  pen.fillStyle = '#a9ffde';
  pen.font = 'bold ' + Math.round(height * 0.205) + 'px "Menlo", monospace';
  pen.fillText(line, 256, height * 0.8, 463);
  for (const x of [14, 493]) pen.fillRect(x, height * 0.36, 5, height * 0.28);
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
  sheet.width = 1024;
  sheet.height = 224;
  const pen = sheet.getContext('2d');
  if (!pen) return;
  pen.scale(2, 2);
  drawPlaque(pen, 112, title, line, color);
  const ink = new THREE.CanvasTexture(sheet);
  ink.colorSpace = THREE.SRGBColorSpace;
  ink.anisotropy = 4;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * sheet.height) / sheet.width),
    new THREE.MeshBasicMaterial({ map: ink, toneMapped: false })
  );
  sign.position.set(...position);
  root.add(sign);
}
function station() {
  const root = new THREE.Group(),
    m = new Clay(enamel),
    light = new Clay(lamps);
  pad(m, c.jade);
  porch(m, [0, 0.61, -2.15], 3.0, 1.8);
  // Wrap-around glazing under a broad visor. Keep the approach to the compass pad clear.
  m.rounded([0, 1.54, -2.52], [2.62, 1.76, 1.09], 0.21, c.ivory);
  m.rounded([0, 1.711, -2.5], [2.68, 0.86, 1.16], 0.18, c.petrol);
  m.rounded([0, 1.73, -2.49], [2.71, 0.61, 1.19], 0.18, 0x317689);
  for (const s of [-1, 1]) {
    for (const x of [0.8, 1.1]) m.box([x * s, 1.72, -1.894], [0.054, 0.72, 0.062], c.petrol);
    light.box([s * 0.8, 1.973, -1.884], [0.72, 0.037, 0.023], c.aqua);
    m.rounded([s * 0.85, 1.254, -1.936], [0.8, 0.102, 0.13], 0.038, c.copper);
    for (let i = 0; i < 4; i++)
      m.box([s * 1.307, 1.05, -2.71 + i * 0.136], [0.021, 0.266, 0.059], c.iron, [0.19, 0, 0]);
    // Splayed front supports with cable channels.
    m.beam([s * 1.31, 0.7, -1.4], [s * 1.43, 2.53, -1.36], 0.079, c.petrol, 0.052);
    m.beam([s * 1.31, 0.71, -1.4], [s * 1.337, 1.1, -1.39], 0.113, c.copper, 0.1);
    m.beam([s * 1.41, 2.04, -1.36], [s * 1.03, 2.56, -1.36], 0.061, c.copper);
    light.beam([s * 1.34, 1.15, -1.33], [s * 1.4, 2, -1.3], 0.018, c.aqua);
    m.rounded([s * 0.183, 1.465, -1.825], [0.354, 1.48, 0.15], 0.064, c.petrol);
    m.rounded([s * 0.183, 1.755, -1.75], [0.239, 0.59, 0.055], 0.027, 0x5fa4ab);
    m.box([s * 0.081, 1.236, -1.735], [0.035, 0.32, 0.052], c.amber);
  }
  for (let i = 0; i < 3; i++) {
    const z = -0.763 - i * 0.195;
    m.rounded([0, 0.12 + i * 0.21, z], [1.13, 0.188, 0.271], 0.045, c.petrol);
    m.box([0, 0.16 + i * 0.21, z + 0.137], [0.97, 0.038, 0.026], c.amber);
  }
  m.rounded([0, 2.466, -2.106], [3.205, 0.29, 2.235], 0.143, c.petrol);
  m.rounded([0, 2.661, -2.085], [3.365, 0.315, 2.41], 0.155, c.ivory);
  m.rounded([0, 2.82, -2.32], [2.84, 0.175, 1.47], 0.082, c.petrol);
  for (let i = 0; i < 7; i++)
    m.box([0.734, 2.921, -2.9 + i * 0.188], [1.18, 0.043, 0.159], i % 2 ? c.blue : c.edge, [0.21, 0, 0]);
  for (const x of [-1.227, 1.227]) light.box([x, 2.63, -0.881], [0.51, 0.065, 0.033], c.aqua);
  m.rounded([0, 2.43, -1.008], [1.924, 0.486, 0.285], 0.083, c.copper);
  enamelSign(root, [0, 2.43, -0.858], 1.84, 'Field Station', 'SLOP SURVEY · 2026', '#133b46');
  // Survey dish turns on its own bearing. The feed stays fixed to the dish.
  m.drum([-0.63, 3.028, -2.27], 0.22, 0.373, 0.3, c.copper);
  m.drum([-0.63, 3.297, -2.27], 0.079, 0.137, 0.266, c.petrol);
  const azimuth = joint(root, 'dish', [-0.63, 3.51, -2.27]),
    dish = joint(azimuth, 'receiver');
  dish.rotation.x = 0.84;
  m.finish(root);
  m.lathe(
    O,
    [
      [0.001, -0.087],
      [0.245, -0.067],
      [0.52, 0.027],
      [0.738, 0.19],
      [0.72, 0.221],
      [0.49, 0.083],
      [0.221, 0.015],
      [0.001, 0],
    ],
    c.ivory,
    32
  );
  m.rim([0, 0.207, 0], 0.729, 0.043, c.copper, [HALF_PI, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    m.beam([Math.cos(a) * 0.713, 0.21, Math.sin(a) * 0.713], [0, 0.602, 0], 0.019, c.petrol);
  }
  m.drum([0, 0.562, 0], 0.087, 0.115, 0.212, c.petrol);
  m.drum([0, 0.664, 0], 0.102, 0.102, 0.067, c.amber);
  m.finish(dish);
  // A separate radio aerial doubles as a status beacon.
  m.beam([1.19, 2.89, -2.85], [1.19, 3.99, -2.85], 0.052, c.petrol, 0.023);
  m.drum([1.19, 3.841, -2.85], 0.089, 0.089, 0.093, c.copper);
  light.drum([1.19, 3.978, -2.85], 0.066, 0.071, 0.193, c.amber);
  m.rounded([0.919, 1.014, -1.45], [0.465, 0.574, 0.38], 0.07, c.petrol);
  m.rounded([0.919, 1.33, -1.427], [0.594, 0.16, 0.41], 0.06, c.ivory, [0.45, 0, 0]);
  light.box([0.919, 1.403, -1.381], [0.484, 0.027, 0.288], c.aqua, [0.45, 0, 0]);
  m.finish(root);
  light.finish(root);
  return root;
}

function deltaMill() {
  const root = new THREE.Group(),
    m = new Clay(enamel),
    light = new Clay(lamps);
  pad(m, c.jade);
  porch(m, [0, 1.05, -2.65], 4.12, 2.35);
  // A barrel-vaulted press building, with arch ribs and an exposed print head.
  m.rounded([0.55, 1.943, -2.92], [2.57, 1.823, 1.75], 0.11, c.petrol);
  const vault = new THREE.Shape();
  vault.absarc(0, 0, 1.355, 0, Math.PI, false);
  vault.closePath();
  m.put(
    new THREE.ExtrudeGeometry(vault, {
      depth: 1.907,
      curveSegments: 18,
      bevelThickness: 0.055,
      bevelSize: 0.053,
      bevelSegments: 2,
    }),
    c.ivory,
    [0.55, 2.789, -3.919],
    ONE
  );
  for (const z of [-3.834, -3.224, -2.603, -2.067])
    m.put(new THREE.TorusGeometry(1.403, 0.047, 6, 36, Math.PI), c.copper, [0.55, 2.789, z]);
  for (const s of [-1, 1]) {
    m.rounded([0.55 + s * 1.239, 2.05, -2.009], [0.26, 1.77, 0.316], 0.069, c.ivory);
    m.rounded([0.55 + s * 1.239, 1.376, -2.004], [0.297, 0.36, 0.356], 0.063, c.copper);
    m.beam([0.55 + s * 1.39, 2.789, -3.921], [0.55 + s * 1.39, 2.789, -1.963], 0.078, c.copper);
    for (let j = 0; j < 5; j++)
      m.box([0.55 + s * 1.292, 2.167, -3.486 + j * 0.231], [0.046, 0.752, 0.147], c.blue, [0.22, 0, 0]);
    light.box([0.55 + s * 1.239, 2.038, -1.845], [0.059, 0.763, 0.021], c.amber);
  }
  m.drum([0.55, 3.21, -1.935], 0.729, 0.729, 0.115, c.petrol, [HALF_PI, 0, 0], 32);
  m.rim([0.55, 3.21, -1.866], 0.687, 0.033, c.amber);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) * Math.PI) / 7;
    m.beam(
      [0.55, 3.21, -1.855],
      [0.55 + Math.sin(a) * 0.66, 3.21 + Math.cos(a) * 0.66, -1.855],
      0.017,
      c.blue
    );
  }
  light.drum([0.55, 3.21, -1.834], 0.238, 0.238, 0.075, 0xffd373, [HALF_PI, 0, 0], 24);
  m.rounded([0.55, 2.932, -1.877], [2.506, 0.583, 0.237], 0.083, c.copper);
  enamelSign(
    root,
    [0.55, 2.932, -1.752],
    2.38,
    'The Paper Mill',
    'A MILLION MANUSCRIPTS · TWO REVIEWERS',
    '#173c47'
  );
  m.rounded([0.55, 1.995, -2.013], [1.922, 1.091, 0.214], 0.077, c.ink);
  for (const y of [1.594, 2.327]) {
    m.drum([0.55, y, -1.828], 0.131, 0.131, 1.688, c.edge, [0, 0, HALF_PI], 16);
    for (const s of [-1, 1])
      m.drum([0.55 + s * 0.836, y, -1.828], 0.172, 0.172, 0.149, c.copper, [0, 0, HALF_PI]);
  }
  m.rounded([0.55, 1.981, -1.926], [1.423, 0.417, 0.114], 0.052, 0x3e8b8b);
  for (let i = 0; i < 9; i++)
    light.box([-0.068 + i * 0.154, 1.981, -1.864], [0.032, 0.244, 0.023], c.aqua, [0, 0, -0.29]);
  // Papers spool from the top roller as the water wheel turns.
  const sheet = joint(root, 'mill-sheet', [0.55, 2.329, -1.67]),
    paper = new Clay();
  paper.box([0, -0.385, 0], [0.991, 0.77, 0.023], c.ivory);
  for (let i = 0; i < 7; i++)
    paper.box(
      [0, -0.085 - i * 0.089, 0.015],
      [i === 0 ? 0.551 : i === 6 ? 0.41 : 0.76, i === 0 ? 0.052 : 0.023, 0.017],
      c.iron
    );
  paper.finish(sheet);
  // Stacked heat fins and a diagnostic band around the high chimney.
  m.drum([1.583, 3.647, -3.184], 0.212, 0.328, 2.359, c.petrol, O, 18);
  for (let i = 0; i < 4; i++) m.drum([1.583, 4.057 + i * 0.108, -3.184], 0.298, 0.306, 0.06, c.ivory, O, 18);
  m.drum([1.583, 4.735, -3.184], 0.32, 0.231, 0.22, c.copper, O, 18);
  light.drum([1.583, 4.555, -3.184], 0.229, 0.229, 0.076, c.aqua, O, 18);
  m.drum([-1.47, 1.713, -3.12], 0.6, 0.49, 1.131, c.petrol, O, 18);
  m.rim([-1.47, 2.267, -3.12], 0.56, 0.075, c.copper, [HALF_PI, 0, 0]);
  light.drum([-1.47, 2.239, -3.12], 0.517, 0.517, 0.067, c.aqua, O, 18);
  m.tube(
    [
      [-1.47, 2.157, -2.89],
      [-1.458, 2.157, -2.441],
      [-1.61, 1.782, -2.137],
      [-1.78, 1.47, -1.745],
    ],
    [0.121, 0.134, 0.12, 0.11],
    c.copper
  );
  m.tube(
    [
      [-1.47, 1.793, -3.154],
      [-1.47, 2.85, -3.154],
      [-1.211, 3.047, -3.154],
      [-0.813, 3.047, -3.154],
    ],
    [0.098, 0.11, 0.128, 0.11],
    c.copper
  );
  m.beam([-1.51, 1.19, -2.602], [-1.51, 1.19, -1.351], 0.166, c.iron);
  const rotor = joint(root, 'mill-wheel', [-1.51, 1.19, -1.266]),
    w = new Clay(enamel);
  wheel(w, 0.954, 8, c.petrol, c.copper);
  w.rim([0, 0, -0.21], 0.934, 0.053, c.iron);
  w.rim([0, 0, 0.069], 0.821, 0.041, c.petrol);
  w.drum([0, 0, 0.055], 0.265, 0.265, 0.165, c.petrol, [HALF_PI, 0, 0], 24);
  w.drum([0, 0, 0.146], 0.187, 0.187, 0.067, c.ivory, [HALF_PI, 0, 0], 8);
  w.drum([0, 0, 0.195], 0.103, 0.103, 0.063, c.copper, [HALF_PI, 0, 0], 6);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    w.box([Math.cos(a), Math.sin(a), -0.087], [0.118, 0.253, 0.43], i % 2 ? c.amber : c.ivory, [
      0,
      0,
      a + 0.18,
    ]);
    if (i % 2 === 0)
      w.drum(
        [Math.cos(a) * 0.821, Math.sin(a) * 0.821, 0.073],
        0.072,
        0.072,
        0.083,
        c.amber,
        [HALF_PI, 0, 0],
        8
      );
  }
  w.finish(rotor);
  m.finish(root);
  light.finish(root);
  return root;
}

function bellExchange() {
  const root = new THREE.Group(),
    m = new Clay(enamel),
    lights = new Clay(lamps);
  pad(m, c.gold);
  m.rounded([0, 0.19, -2.72], [3.78, 0.37, 2.67], 0.14, c.petrol);
  m.rounded([0, 0.44, -2.72], [3.53, 0.15, 2.47], 0.063, c.ivory);
  m.rounded([0, 0.26, -1.334], [2.19, 0.186, 0.537], 0.057, c.copper);
  m.rounded([0, 0.087, -1.084], [2.338, 0.172, 0.511], 0.064, c.ivory);
  m.drum([0, 0.551, -2.64], 0.742, 0.872, 0.09, c.petrol, O, 24);
  lights.rim([0, 0.599, -2.64], 0.61, 0.021, c.amber, [HALF_PI, 0, 0]);
  for (const x of [-1.3, 1.3])
    for (const z of [-3.55, -1.87]) {
      m.rounded([x, 0.73, z], [0.529, 0.47, 0.531], 0.084, c.petrol);
      m.drum([x, 1.95, z], 0.16, 0.212, 2.0, c.ivory, O, 12);
      m.drum([x, 1.041, z], 0.215, 0.251, 0.165, c.copper, O, 12);
      m.drum([x, 2.96, z], 0.31, 0.21, 0.22, c.copper, O, 8);
      m.box([x, 3.13, z], [0.47, 0.18, 0.46], c.petrol);
      m.beam([x, 2.47, z], [x * 0.58, 3.2, z], 0.063, c.copper);
      m.beam([x, 1.176, z + 0.198], [x, 2.782, z + 0.156], 0.049, c.petrol);
      lights.beam([x, 1.27, z + 0.247], [x, 2.612, z + 0.209], 0.018, c.aqua);
    }
  m.rounded([0, 3.24, -2.7], [3.6, 0.24, 2.3], 0.081, c.petrol);
  roof(m, [0, 3.39, -2.73], 4.0, 2.83, 0.94, c.ivory);
  // Market chart fills the gable. Two roof fins form the rising arrow at its apex.
  for (const s of [-1, 1]) {
    m.beam([s * 1.994, 3.39, -1.317], [0, 4.34, -1.317], 0.069, c.copper);
    m.beam([s * 0.212, 4.395, -2.73], [0, 4.591, -2.73], 0.062, c.brass);
  }
  m.rounded([0, 3.488, -1.532], [2.754, 0.683, 0.451], 0.076, c.petrol);
  for (let i = -6; i <= 6; i++) {
    const h = 0.114 + 0.253 * (1 - Math.abs(i / 6)) + 0.093 * Math.sin(i * 3.9);
    m.box([i * 0.135, 3.764 + h / 2, -1.563], [0.096, h, 0.201], c.petrol);
    lights.box([i * 0.135, 3.764 + h, -1.461], [0.087, 0.048, 0.036], i % 3 ? c.aqua : c.amber);
  }
  m.drum([0, 4.48, -2.73], 0.08, 0.18, 0.31, c.brass);
  m.egg([0, 4.68, -2.73], [0.094, 0.14, 0.094], c.gold);
  const bell = joint(root, 'bell', [0, 3.11, -2.43]),
    b = new Clay(enamel);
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
  b.rim([0, -0.727, 0], 0.49, 0.02, c.copper, [HALF_PI, 0, 0]);
  b.rim([0, -0.341, 0], 0.369, 0.023, c.gold, [HALF_PI, 0, 0]);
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
  enamelSign(
    root,
    [0, 3.488, -1.296],
    2.614,
    'The Float Exchange',
    'IPO TODAY · VOTES SOLD SEPARATELY',
    '#163943'
  );
  lights.finish(root);
  m.finish(root);
  return root;
}

function coolingWorks() {
  const root = new THREE.Group(),
    m = new Clay(enamel),
    light = new Clay(lamps);
  pad(m, c.jade);
  m.rounded([0, 0.16, -3.53], [6.3, 0.32, 3.9], 0.136, c.petrol);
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
      i ? c.ivory : 0x8cc1bb,
      32
    );
    for (const [e, rad] of [
      [0.045, 0.99],
      [0.28, 0.78],
      [0.78, 0.67],
      [0.99, 0.8],
    ])
      m.rim([x, 0.3 + h * e, z], r * rad, 0.052, i ? c.copper : c.petrol, [HALF_PI, 0, 0]);
    m.drum([x, 0.3 + h * 0.858, z], 0.792 * r, 0.692 * r, h * 0.135, c.petrol, O, 32);
    m.drum([x, 0.3 + h * 0.315, z], 0.781 * r, 0.802 * r, h * 0.057, c.petrol, O, 32);
    light.drum([x, 0.3 + h * 0.316, z], 0.795 * r, 0.802 * r, h * 0.014, c.aqua, O, 32);
    // A ring of intake vanes, with status lights visible from any approach.
    for (let k = 0; k < 24; k++) {
      const a = (k * TAU) / 24;
      m.box(
        [x + Math.sin(a) * r * 0.748, 0.3 + h * 0.858, z + Math.cos(a) * r * 0.748],
        [0.061, h * 0.136, 0.082],
        i ? c.copper : c.ivory,
        [0.157, a, 0]
      );
      if (k % 3 === 0) {
        const b = a + Math.PI / 24;
        light.beam(
          [x + Math.sin(b) * r * 0.742, 0.3 + h * 0.836, z + Math.cos(b) * r * 0.742],
          [x + Math.sin(b) * r * 0.778, 0.3 + h * 0.881, z + Math.cos(b) * r * 0.778],
          0.032,
          i ? c.aqua : c.amber
        );
      }
    }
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
  m.rounded([0.91, 1.03, -1.81], [2.66, 1.47, 0.75], 0.096, c.ivory);
  for (let i = 0; i < 12; i++)
    m.box([-0.27 + i * 0.211, 1.03, -1.381], [0.087, 1.23, 0.14], i % 2 ? c.iron : c.edge);
  for (const x of [-0.27, 2.06]) m.rounded([x, 1.86, -1.8], [0.54, 0.18, 0.83], 0.069, c.copper);
  m.rounded([0.93, 1.54, -1.348], [2.346, 0.578, 0.144], 0.059, c.petrol);
  enamelSign(
    root,
    [0.93, 1.54, -1.269],
    2.24,
    'Projected sales  $3.7T',
    'WASHER REQUISITION PENDING',
    '#354d56'
  );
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
  light.finish(root);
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
    if (rig.dish) rig.dish.rotation.y = 1.17 * Math.sin(a * 0.36);
    if (rig['mill-wheel']) {
      rig['mill-wheel'].rotation.z = a * (working ? 0.65 : 0.07);
      const feed = working ? 0.3 : (a * 0.71) % 1;
      rig['mill-sheet'].scale.y = 0.27 + 0.75 * feed;
      rig['mill-sheet'].rotation.x = 0.136 + Math.sin(a * 5) * feed * 0.036;
    }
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
