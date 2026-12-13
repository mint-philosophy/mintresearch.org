import * as T from 'three';
import { Clay, drawPlaque, enamel, lamps } from './models';
import type { RidgeCrossing } from './ridge-route';

type V = [number, number, number];
const iron = 0x164655,
  patina = 0x478476,
  gold = 0xffb93b,
  brass = 0xc9793f;
const cream = 0xf2edd2,
  rust = 0xd76a35,
  red = 0xdf593d,
  timber = 0x735341;

// An enamel plate can be read from either approach to the pass.
function plate(
  parent: T.Group,
  at: V,
  width: number,
  title: string,
  sub: string,
  material: string,
  depth = 0.09
) {
  if (typeof document === 'undefined') return;
  const picture = document.createElement('canvas');
  picture.width = 1024;
  picture.height = 308;
  const pen = picture.getContext('2d');
  if (!pen) return;
  pen.scale(2, 2);
  drawPlaque(pen, 154, title, sub, material);
  const map = new T.CanvasTexture(picture);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const sign = new T.Mesh(
    new T.PlaneGeometry(width, (width * 154) / 512),
    new T.MeshBasicMaterial({ map, toneMapped: false })
  );
  sign.position.set(...at);
  parent.add(sign);
  const back = sign.clone();
  back.position.z -= depth;
  back.rotation.y = Math.PI;
  parent.add(back);
}

/** Cloth has a missing swallowtail and billows from its sewn edge. */
function pennant(root: T.Group, at: V, width: number, height: number, color: number) {
  const strips = 9,
    rows = 3;
  const geometry = new T.BufferGeometry();
  const positions = new Float32Array((strips + 1) * rows * 3),
    colors = new Float32Array(positions.length);
  const indices: number[] = [];
  const dye = new T.Color(color),
    stripe = new T.Color(cream);
  for (let col = 0; col <= strips; col++) {
    for (let row = 0; row < rows; row++) {
      const i = col * rows + row,
        f = col / strips;
      const tail = row === 1 && col > strips - 3 ? (0.29 * (col - strips + 3)) / 3 : 0;
      const tone = col < 2 || col === 6 ? stripe : dye;
      tone.toArray(colors, i * 3);
      positions[i * 3] = width * (f - tail);
      positions[i * 3 + 1] = -row * height * 0.5 * (1 - 0.18 * f) - height * 0.14 * f * f;
      if (col < strips && row < rows - 1) indices.push(i, i + rows, i + 1, i + 1, i + rows, i + rows + 1);
    }
  }
  const coordinates = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', coordinates);
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const flag = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  flag.position.set(...at);
  flag.frustumCulled = false;
  root.add(flag);
  return (time: number) => {
    for (let i = 0; i < coordinates.count; i++) {
      const f = positions[i * 3] / width;
      coordinates.setZ(
        i,
        f *
          (0.22 * Math.sin(time * 3.6 - f * 6.8) + 0.11 * Math.sin(time * 5.3 - f * 9.4 + (i % rows) * 0.42))
      );
    }
    coordinates.needsUpdate = true;
  };
}

function buildTrophy(group: T.Group, historicalCrest: number, name: string) {
  const clay = new Clay(enamel);
  const award = new T.Group();
  award.scale.setScalar(0.78);
  group.add(award);
  clay.drum([0, 0.1, 0], 0.72, 0.88, 0.3, iron, [0, 0.2, 0], 12);
  clay.drum([0, 0.221, 0], 0.748, 0.773, 0.064, brass, [0, 0.2, 0], 12);
  // The trophy's plinth is a stack of heavily cited volumes. Their gilt spines face the climb.
  for (let i = 0; i < 3; i++) {
    const angle = (i - 1) * 0.115,
      y = 0.34 + i * 0.16;
    clay.box([0, y, 0], [1.13 - i * 0.08, 0.17, 0.81 - i * 0.045], [0x6f4850, patina, 0x855d43][i], [
      0,
      angle,
      0,
    ]);
    clay.box([0, y + 0.007, 0.018], [1.0 - i * 0.08, 0.082, 0.79 - i * 0.045], cream, [0, angle, 0]);
  }
  clay.lathe(
    [0, 0.72, 0],
    [
      [0.31, 0],
      [0.34, 0.07],
      [0.145, 0.16],
      [0.13, 0.34],
      [0.22, 0.39],
      [0.36, 0.52],
      [0.415, 0.74],
      [0.39, 0.78],
      [0.32, 0.75],
      [0.27, 0.59],
      [0, 0.52],
    ],
    gold,
    22
  );
  clay.rim([0, 1.49, 0], 0.4, 0.035, brass, [Math.PI * 0.5, 0, 0]);
  for (const s of [-1, 1]) {
    clay.tube(
      [
        [s * 0.365, 1.39, 0],
        [s * 0.58, 1.48, 0.014],
        [s * 0.6, 1.23, 0.025],
        [s * 0.33, 1.17, 0],
      ],
      [0.055, 0.046, 0.042, 0.057],
      gold
    );
  }
  clay.beam([0, -0.13, 0.53], [0, 0.83, 0.53], 0.078, timber);
  clay.box([0, 0.64, 0.56], [1.79, 0.54, 0.085], 0x3e5a50);
  plate(award, [0, 0.64, 0.606], 1.77, name, 'Highest point in our sample', '#173d44');
  clay.finish(award);
  // A paper and strands of reed are still snagged on the old drift line beside the cup.
  const snag = Math.max(0.45, historicalCrest);
  clay.beam([-0.87, -0.15, -0.14], [-0.92, snag + 0.28, -0.16], 0.065, timber, 0.044, 7);
  clay.beam([-0.91, snag - 0.34, -0.15], [-1.25, snag + 0.07, -0.13], 0.052, timber, 0.022, 6);
  clay.beam([-0.91, snag - 0.16, -0.15], [-0.61, snag + 0.08, -0.34], 0.05, timber, 0.019, 6);
  clay.beam([-0.92, snag - 0.13, -0.16], [-0.92, snag + 0.015, -0.16], 0.07, 0x685732, 0.065);
  clay.surface(
    [
      -1.25,
      snag + 0.06,
      -0.15,
      -0.91,
      snag + 0.04,
      -0.13,
      -1.12,
      snag - 0.28,
      -0.08,
      -0.87,
      snag - 0.2,
      -0.06,
    ],
    [0, 1, 2, 2, 1, 3, 2, 1, 0, 3, 1, 2],
    0xd5c69b
  );
  for (let i = 0; i < 3; i++)
    clay.beam(
      [-1.07 + 0.09 * i, snag - 0.03, -0.16],
      [-1.24 + 0.09 * i, snag - 0.13 - i * 0.018, -0.1],
      0.016,
      0x93905a,
      0.011,
      5
    );
  clay.finish(group);
}

function buildGauge(group: T.Group, historic: number) {
  const clay = new Clay(),
    height = Math.max(2.8, historic + 0.65);
  clay.drum([0, 0.12, 0], 0.34, 0.43, 0.3, 0x838276, [0, 0.2, 0], 6);
  clay.box([0, height * 0.5, 0], [0.32, height, 0.18], cream);
  for (let k = 0; k * 0.25 < height - 0.1; k++) {
    const y = 0.08 + k * 0.25;
    const width = k % 4 === 0 ? 0.29 : k % 2 === 0 ? 0.21 : 0.12;
    const offset = (0.31 - width) * 0.5;
    const col = Math.floor(k / 4) % 2 ? red : iron;
    for (const side of [-1, 1])
      clay.box([side * offset, y, side * 0.097], [width, k % 4 === 0 ? 0.075 : 0.052, 0.014], col);
  }
  clay.box([0, height + 0.05, 0], [0.43, 0.13, 0.25], rust);
  for (const side of [-1, 1]) clay.box([0, historic, side * 0.12], [0.57, 0.065, 0.03], red);
  clay.finish(group);
  const float = new T.Group();
  const band = new Clay();
  band.drum([0, 0, 0], 0.33, 0.28, 0.13, red);
  band.drum([0, 0.09, 0], 0.205, 0.29, 0.065, cream);
  band.finish(float);
  group.add(float);
  return (water: number) => {
    float.position.y = Math.max(0.24, Math.min(height - 0.1, water));
  };
}

export function makeRidgeMarkers(crossing: RidgeCrossing) {
  const { ground, heading, ring, mast, trophy, staff } = crossing;
  const root = new T.Group();
  root.position.set(ring.x, ring.y, ring.z);
  root.rotation.y = heading;
  const cs = Math.cos(heading),
    sn = Math.sin(heading);
  function relative(p: { x: number; y: number; z: number }): V {
    const x = p.x - ring.x,
      z = p.z - ring.z;
    return [x * cs - z * sn, p.y - ring.y, x * sn + z * cs];
  }
  function fixture(at: V) {
    const p = new T.Group();
    p.position.set(...at);
    root.add(p);
    return p;
  }
  buildTrophy(fixture(relative(trophy)), ground.crestLevel - trophy.y, crossing.names.knoll);
  const setGauge = buildGauge(fixture(relative(staff)), ground.crestLevel - staff.y);
  const foot = relative(mast),
    tower = fixture(foot);
  const cross = new Clay(enamel),
    signal = new Clay(lamps),
    knuckle = -foot[1] + 0.96;
  const legs: V[] = [
    [-0.62, -0.3, -0.47],
    [0.62, -0.3, -0.47],
    [0, -0.3, 0.65],
  ];
  legs.forEach(([x, , z], i) => {
    const nx = legs[(i + 1) % 3][0],
      nz = legs[(i + 1) % 3][2];
    cross.drum([x, 0.15, z], 0.214, 0.333, 0.6, iron, [0, 0.1, 0], 10);
    cross.drum([x, 0.387, z], 0.232, 0.25, 0.094, brass, [0, 0.1, 0], 10);
    cross.beam([x, 0.21, z], [x * 0.32, knuckle + 0.6, z * 0.32], 0.127, iron, 0.076);
    const axis = (t: number): V => [x * (1 - 0.68 * t), 0.21 + t * (knuckle + 0.39), z * (1 - 0.68 * t)];
    cross.beam(axis(0.061), axis(0.469), 0.152, cream, 0.133);
    cross.beam(axis(0.432), axis(0.487), 0.141, brass, 0.138);
    cross.beam(axis(0.535), axis(0.875), 0.129, cream, 0.116);
    signal.beam(axis(0.498), axis(0.52), 0.124, 0x73ffdf);
    cross.beam([x * 0.92, 0.64, z * 0.92], [nx * 0.67, knuckle * 0.52, nz * 0.67], 0.053, patina);
    cross.beam([nx * 0.92, 0.64, nz * 0.92], [x * 0.67, knuckle * 0.52, z * 0.67], 0.045, iron);
    cross.beam([x * 0.67, knuckle * 0.52, z * 0.67], [nx * 0.35, knuckle - 0.3, nz * 0.35], 0.045, patina);
  });
  const jibEnd: V = [-foot[0], -foot[1] + 0.97, -foot[2]];
  // Twin spars end directly above the moving game's exact rope constraint.
  for (const side of [-1, 1]) {
    cross.beam(
      [side * 0.29, knuckle - 0.06, 0.02],
      [jibEnd[0] + side * 0.115, jibEnd[1], jibEnd[2]],
      0.11,
      rust,
      0.075
    );
    cross.beam(
      [side * 0.32, knuckle - 1.18, 0.08],
      [jibEnd[0] * 0.68 + side * 0.1, knuckle - 0.14, jibEnd[2] * 0.68],
      0.07,
      patina
    );
    cross.beam(
      [side * 0.16, knuckle + 1.04, -0.03],
      [jibEnd[0] + side * 0.115, jibEnd[1], jibEnd[2]],
      0.034,
      iron
    );
  }
  cross.drum([0, knuckle + 0.55, 0], 0.58, 0.32, 0.27, cream, [0, 0, 0], 16);
  cross.drum([0, knuckle + 0.41, 0], 0.37, 0.338, 0.089, iron, [0, 0, 0], 16);
  cross.drum([0, knuckle + 0.76, 0], 0.38, 0.42, 0.19, brass, [0, 0, 0], 8);
  for (let i = 0; i < 6; i++) {
    const x = Math.cos((i * Math.PI) / 3) * 0.35,
      z = Math.sin((i * Math.PI) / 3) * 0.35;
    cross.beam([x, knuckle + 0.77, z], [x, knuckle + 1.42, z], 0.039, iron);
  }
  cross.drum([0, knuckle + 1.48, 0], 0.49, 0.51, 0.14, iron, [0, 0, 0], 8);
  cross.drum([0, knuckle + 1.7, 0], 0.065, 0.54, 0.31, rust, [0, 0, 0], 8);
  cross.beam([0, knuckle + 1.72, 0], [0, knuckle + 2.89, 0], 0.066, brass, 0.042);
  cross.egg([0, knuckle + 2.91, 0], [0.091, 0.106, 0.091], gold);
  // Mount a plate outside each face so the centre strut cannot hide the destination.
  for (const [z, reach] of [
    [0.794, 0.462],
    [-0.611, -0.329],
  ]) {
    cross.rounded([0, 1.67, z], [2.054, 0.674, 0.119], 0.058, iron);
    cross.box([0, 1.67, (z + reach) / 2], [1.025, 0.216, Math.abs(z - reach)], brass);
  }
  const district = ground.id.startsWith('survey:')
    ? 'Station ' + String(Number(ground.id.slice(7)) + 1).padStart(2, '0')
    : 'Grid ' + ground.id.split(':').at(-1);
  plate(tower, [0, 1.67, 0.86], 1.938, crossing.names.summit, district + ' · rescue line', '#173d44', 1.537);
  cross.finish(tower);
  signal.finish(tower);
  const lens = new T.Mesh(
    new T.CylinderGeometry(0.31, 0.31, 0.59, 12),
    new T.MeshBasicMaterial({ color: 0xffdb71, toneMapped: false })
  );
  lens.position.y = knuckle + 1.08;
  tower.add(lens);
  const flag = pennant(tower, [0.04, knuckle + 2.64, 0], 1.9, 0.66, red);
  const tail = pennant(tower, [0.04, knuckle + 1.97, 0], 1.14, 0.25, patina);
  const tackle = new T.Group(),
    pulley = new Clay(enamel);
  pulley.beam([0, 0.35, 0], [0, 0.91, 0], 0.085, iron);
  pulley.rim([0, 0.77, 0], 0.16, 0.062, brass);
  pulley.rim([0, 0, 0], 0.43, 0.088, gold);
  pulley.rim([0, 0, -0.016], 0.52, 0.039, iron);
  signal.rim([0, 0, 0], 0.353, 0.031, 0x73ffdf);
  signal.finish(tackle);
  for (const side of [-1, 1]) pulley.egg([side * 0.42, -0.035, 0.016], [0.089, 0.115, 0.105], cream);
  pulley.finish(tackle);
  // A hit on the painted tackle hooks the same ring as F/Line. Other scenery is independent.
  tackle.userData.entityId = crossing.id;
  root.add(tackle);
  return {
    root,
    tackle,
    update(time: number, waterAtStaff: number) {
      setGauge(waterAtStaff - staff.y);
      lens.material.color.setHSL(0.113, 0.91, 0.69 + 0.12 * Math.sin(time * 2.4));
      flag(time);
      tail(time + 0.43);
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.geometry.dispose();
        if (o.material instanceof T.MeshBasicMaterial && o.material !== lamps) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
