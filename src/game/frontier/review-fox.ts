import { Group } from 'three';
import { Clay } from './models';

type Point = [number, number, number];
const fur = 0xff7833;
const shade = 0xd65724;
const cream = 0xffefcf;
const ink = 0x222b50;
const gold = 0xf0b246;

export function joint(parent: Group, name: string, x = 0, y = 0, z = 0) {
  const g = new Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// The original film gives the ears a cream centre and a dark cap. The ridge keeps
// both colours readable from the front, and the ear has a solid back in profile.
function foxEar(parent: Group, side: number) {
  const root = joint(parent, 'ear', side * 0.16, 0.16, -0.035);
  const clay = new Clay();
  const verts = [
    -0.115, 0, 0.042, 0.105, 0, 0.042, 0.05, 0.33, 0.02, -0.05, 0.33, 0.02, 0, 0.23, 0.072, 0, 0.18, -0.09,
  ];
  clay.surface(verts, [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 0, 5, 1, 1, 5, 2, 2, 5, 3, 3, 5, 0], fur);
  clay.surface(
    [-0.072, 0.045, 0.061, 0.069, 0.045, 0.061, 0, 0.302, 0.061, 0, 0.16, 0.088],
    [0, 1, 3, 1, 2, 3, 2, 0, 3],
    cream
  );
  clay.surface(
    [-0.053, 0.314, 0.03, 0.052, 0.314, 0.03, 0.004, 0.435, -0.016, 0, 0.3, -0.045],
    [0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0],
    ink
  );
  clay.finish(root);
  root.rotation.z = -side * 0.25;
  return root;
}

/** Original 3D puppet of the monocled, orange-red scout from So I Can Find You. */
export function makeDetectorFox() {
  const root = new Group();
  root.name = 'Detector Fox';
  const body = joint(root, 'fox-body');
  const clay = new Clay();
  clay.egg([0, 0.43, -0.065], [0.224, 0.234, 0.375], fur, [-0.11, 0, 0]);
  clay.egg([0, 0.465, 0.165], [0.204, 0.235, 0.176], cream, [0.13, 0, 0]);
  clay.egg([0, 0.59, 0.14], [0.208, 0.115, 0.18], 0xe13c34, [0.08, 0, 0]);
  clay.surface(
    [-0.151, 0.601, 0.253, 0.164, 0.601, 0.247, -0.026, 0.405, 0.345, -0.003, 0.535, 0.337],
    [0, 2, 3, 2, 1, 3, 1, 0, 3],
    0xf04c3d
  );
  clay.egg([-0.017, 0.536, 0.332], [0.042, 0.044, 0.017], gold);
  clay.egg([-0.017, 0.536, 0.349], [0.023, 0.023, 0.007], 0x81dcdd);
  clay.finish(body);
  const tail = joint(body, 'fox-tail', 0, 0.39, -0.26);
  const brush = new Clay();
  brush.tube(
    [
      [0, 0, 0],
      [-0.05, 0.002, -0.16],
      [-0.12, 0.09, -0.34],
      [-0.17, 0.25, -0.44],
      [-0.15, 0.37, -0.48],
    ],
    [0.073, 0.115, 0.155, 0.15, 0.111],
    fur,
    12
  );
  brush.tube(
    [
      [-0.15, 0.357, -0.477],
      [-0.118, 0.443, -0.501],
      [-0.08, 0.509, -0.545],
      [-0.07, 0.556, -0.57],
    ],
    [0.113, 0.085, 0.042, 0.002],
    cream,
    12
  );
  brush.finish(tail);
  const legs: Group[] = [];
  for (const z of [-0.225, 0.177])
    for (const s of [-1, 1]) {
      const g = joint(body, 'fox-paw', s * 0.141, 0.382, z),
        leg = new Clay();
      leg.egg([0, -0.085, 0], [0.069, 0.115, 0.077], z < 0 ? shade : fur);
      leg.beam([0, -0.14, 0], [s * 0.009, -0.273, 0.018], 0.05, fur, 0.041);
      leg.beam([s * 0.009, -0.243, 0.012], [s * 0.012, -0.337, 0.025], 0.046, ink, 0.04);
      leg.egg([s * 0.012, -0.349, 0.05], [0.054, 0.035, 0.075], ink);
      leg.finish(g);
      legs.push(g);
    }
  const head = joint(body, 'fox-head', 0, 0.72, 0.183);
  const face = new Clay();
  face.egg([0, 0.029, 0], [0.26, 0.231, 0.213], fur);
  for (const s of [-1, 1]) {
    face.egg([s * 0.101, -0.047, 0.106], [0.141, 0.104, 0.131], cream, [0, 0, s * 0.15]);
    const cheek = [s * 0.14, -0.075, 0.075] as Point;
    face.beam(cheek, [s * 0.275, -0.121, 0.066], 0.078, cream, 0.004, 7);
    face.beam([s * 0.145, -0.051, 0.036], [s * 0.28, -0.078, 0.01], 0.064, fur, 0.005, 7);
  }
  face.egg([0, -0.036, 0.19], [0.114, 0.073, 0.151], cream);
  face.egg([0, -0.018, 0.317], [0.057, 0.04, 0.043], ink);
  face.egg([-0.014, -0.001, 0.35], [0.013, 0.009, 0.007], 0xf8ebc9);
  face.tube(
    [
      [0, -0.057, 0.322],
      [0, -0.072, 0.302],
      [-0.027, -0.077, 0.294],
    ],
    [0.007, 0.008, 0.003],
    ink,
    6
  );
  const eyes = joint(head, 'fox-eyes', 0, 0.06, 0);
  const iris = new Clay();
  for (const s of [-1, 1]) {
    iris.egg([s * 0.125, 0, 0.167], [0.044, 0.052, 0.034], ink);
    iris.egg([s * 0.125 - 0.008, 0.017, 0.195], [0.012, 0.013, 0.006], 0xfff6e1);
    face.beam([s * 0.085, 0.124, 0.173], [s * 0.148, 0.129, 0.145], 0.012, shade, 0.01);
  }
  iris.finish(eyes);
  const lensX = -0.125,
    lensY = 0.061;
  face.rim([lensX, lensY, 0.21], 0.073, 0.014, ink);
  face.rim([lensX, lensY, 0.225], 0.073, 0.011, gold);
  face.tube(
    [
      [-0.197, 0.061, 0.205],
      [-0.231, -0.012, 0.123],
      [-0.237, 0.035, 0.04],
      [-0.218, 0.117, -0.016],
    ],
    [0.006, 0.006, 0.006, 0.007],
    gold,
    6
  );
  face.beam([-0.17, 0.108, 0.224], [-0.213, 0.162, 0.21], 0.008, ink);
  face.egg([-0.213, 0.167, 0.211], [0.013, 0.014, 0.012], 0xf14a38);
  face.finish(head);
  const glass = joint(head, 'monocle-scan', lensX, lensY, 0.236);
  const glint = new Clay();
  glint.beam([-0.044, 0, 0], [0.038, 0, 0], 0.0045, 0xaaf9ea, 0.004);
  glint.egg([-0.041, 0.035, -0.003], [0.012, 0.007, 0.004], 0xfff6cb);
  glint.finish(glass);
  const ears = [foxEar(head, -1), foxEar(head, 1)];
  let stride = 0;
  function pose(
    dt: number,
    time: number,
    speed: number,
    sniff: boolean,
    lookingBack: number,
    celebrating: boolean
  ) {
    const moving = Math.min(1, speed / 2.2);
    stride += dt * speed * 5.9;
    const nose = sniff ? 0.5 + 0.5 * Math.sin(time * 5.5) : 0;
    body.position.y = 0.008 * Math.sin(time * 2.6) + moving * Math.abs(Math.sin(stride)) * 0.06;
    if (celebrating) body.position.y += 0.11 * Math.abs(Math.sin(time * 7));
    head.rotation.x = 0.11 + 0.58 * nose + 0.045 * Math.sin(time * 2.4);
    head.rotation.y = lookingBack * 0.45 + 0.13 * Math.sin(time * 2.3);
    head.rotation.z = 0.035 * Math.sin(time * 2.5) + (celebrating ? 0.13 : 0);
    tail.rotation.y = Math.sin(time * (celebrating ? 7 : 3.4)) * (celebrating ? 0.7 : 0.3);
    tail.rotation.x = moving * 0.35 - 0.05 * Math.cos(time * 3);
    for (let i = 0; i < legs.length; i++) {
      const diag = i === 1 || i === 2 ? -1 : 1;
      legs[i].rotation.x = moving * diag * Math.sin(stride) * 0.64;
    }
    ears.forEach((ear, i) => {
      ear.rotation.x = -0.27 * moving + 0.06 * Math.sin(time * 3 + i * 1.8);
      ear.rotation.z = (i === 0 ? 1 : -1) * (0.25 + nose * 0.095);
    });
    eyes.scale.y = time % 4.1 > 3.95 && !celebrating ? 0.12 : 1;
    glass.position.y = lensY + 0.034 * Math.sin(time * 3.6);
  }
  return { root, pose };
}
