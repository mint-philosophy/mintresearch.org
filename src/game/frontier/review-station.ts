import * as THREE from 'three';
import { Clay } from './models';
import { joint, makeDetectorFox } from './review-fox';
import type { FrontierWorld } from './world';
import { WATER_LEVEL } from './terrain';

const blue = 0x254a56,
  brass = 0xd19b44,
  honey = 0xffcf67,
  cream = 0xffedc9;
const timber = 0x805a42,
  oak = 0xb47e50,
  mint = 0x4c9e89,
  ink = 0x263a44;
const tau = Math.PI * 2;

function paintedPanel(
  parent: THREE.Group,
  at: [number, number, number],
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
) {
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const pen = c.getContext('2d');
  if (!pen) return;
  draw(pen);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const paint = new THREE.MeshBasicMaterial({ map });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), paint);
  mesh.position.set(...at);
  parent.add(mesh);
  return (repaint: (ctx: CanvasRenderingContext2D) => void) => {
    repaint(pen);
    map.needsUpdate = true;
  };
}
function enamel(
  parent: THREE.Group,
  at: [number, number, number],
  width: number,
  height: number,
  caption: string,
  title: string,
  base: string
) {
  paintedPanel(parent, at, width, height, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#dac48d';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, 498, 178);
    ctx.fillStyle = '#fdf0c8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(caption, 256, 57, 472);
    ctx.font = 'bold 57px Georgia, serif';
    ctx.fillText(title, 256, 131, 470);
    for (const x of [19, 493])
      for (const y of [20, 172]) {
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, tau);
        ctx.fill();
      }
  });
}

function notebookPages(
  clay: Clay,
  x: number,
  y: number,
  z: number,
  scale: number,
  cover: number,
  blankRight = false
) {
  clay.box([x, y, z], [0.77 * scale, 0.046 * scale, 0.47 * scale], cover);
  for (const side of [-1, 1]) {
    const pageX = x + side * 0.176 * scale;
    clay.box([pageX, y + 0.037 * scale, z], [0.343 * scale, 0.046 * scale, 0.43 * scale], cream, [
      0,
      0,
      side * 0.045,
    ]);
    // A hand-drawn waveform, margins and four entries; readable even when the canvas is unavailable.
    for (let line = 0; line < 4; line++) {
      if (blankRight && side > 0) break;
      const dz = z + (-0.112 + line * 0.062) * scale;
      if (side < 0) {
        clay.box(
          [pageX, y + 0.064 * scale, dz],
          [scale * (0.157 + (line % 3) * 0.031), 0.006 * scale, 0.012 * scale],
          blue
        );
      } else {
        clay.beam(
          [pageX - 0.087 * scale, y + 0.062 * scale, dz],
          [pageX + 0.046 * scale, y + 0.067 * scale, dz - 0.03 * scale],
          0.007 * scale,
          mint
        );
      }
    }
  }
  clay.box(
    [x - 0.023 * scale, y + 0.064 * scale, z + 0.134 * scale],
    [0.024 * scale, 0.009 * scale, 0.218 * scale],
    0xbf5742
  );
}

// The lost notebook sits on the sill of the sampling tripod. The calibrated staff and
// autographic chart make this a place where someone has made an observation.
function fieldInstrument() {
  const root = new THREE.Group();
  root.name = 'Field observation';
  const body = new Clay();
  const corners: [number, number][] = [
    [-0.65, -0.37],
    [0.66, -0.36],
    [0.04, 0.48],
  ];
  for (const [x, z] of corners) {
    body.beam([x, -0.38, z], [x * 0.3, 1.09, z * 0.34], 0.061, timber, 0.055);
    body.drum([x, 0.03, z], 0.087, 0.102, 0.12, blue);
    body.beam([x * 0.83, 0.27, z * 0.8], [0, 0.55, -0.05], 0.032, brass);
  }
  body.drum([0, 1.01, -0.09], 0.311, 0.27, 0.13, blue);
  body.box([0, 1.16, -0.11], [0.59, 0.2, 0.36], mint);
  body.box([0.11, 1.29, -0.14], [0.28, 0.07, 0.31], brass);
  body.drum([-0.18, 1.36, -0.1], 0.125, 0.105, 0.3, cream);
  body.drum([-0.18, 1.53, -0.1], 0.151, 0.143, 0.063, blue);
  body.box([0, 0.72, 0.43], [0.98, 0.08, 0.58], oak);
  body.beam([-0.47, 0.71, 0.53], [0, 0.36, 0.05], 0.039, blue);
  body.beam([0.47, 0.71, 0.53], [0, 0.36, 0.05], 0.039, blue);
  body.beam([-0.64, -0.18, -0.52], [-0.64, 1.89, -0.52], 0.052, blue);
  body.box([-0.64, 0.95, -0.449], [0.19, 1.73, 0.052], cream);
  for (let i = 0; i < 14; i++) {
    body.box(
      [-0.69 + (i % 3 === 0 ? 0.035 : 0.015), 0.16 + i * 0.118, -0.416],
      [i % 3 === 0 ? 0.113 : 0.059, 0.019, 0.013],
      i % 3 === 0 ? 0xb04434 : ink
    );
  }
  body.beam([0.38, 0.93, -0.16], [0.38, 1.54, -0.16], 0.028, brass);
  body.box([0.38, 1.53, -0.16], [0.158, 0.048, 0.12], blue);
  body.finish(root);
  // The film's cheerful round research assistant tends the trial while the author does the writing.
  const helper = joint(root, 'survey helper', 0.7, 1.12, -0.29);
  const robot = new Clay();
  robot.egg([0, 0, 0], [0.148, 0.151, 0.127], cream);
  robot.box([0, 0.012, 0.11], [0.202, 0.086, 0.04], blue, [0.02, 0, 0]);
  for (const side of [-1, 1]) {
    robot.beam([side * 0.054 - 0.019, 0.012, 0.133], [side * 0.054, 0.03, 0.135], 0.005, 0x82e2cb);
    robot.beam([side * 0.054, 0.03, 0.135], [side * 0.054 + 0.018, 0.012, 0.133], 0.005, 0x82e2cb);
    robot.egg([side * 0.146, -0.015, 0], [0.036, 0.066, 0.049], mint, [0.05, 0, side * 0.3]);
    robot.drum([side * 0.061, -0.134, 0], 0.041, 0.035, 0.054, blue);
    robot.egg([side * 0.061, -0.173, 0], [0.02, 0.036, 0.021], 0x80d7c6);
  }
  robot.beam([0.015, 0.139, 0], [0.059, 0.205, -0.007], 0.009, brass);
  robot.egg([0.061, 0.21, -0.007], [0.021, 0.022, 0.021], honey);
  robot.finish(helper);
  const book = joint(root, 'field notebook', 0, 0.765, 0.43);
  const pages = new Clay();
  notebookPages(pages, 0, 0, 0, 1, blue);
  pages.finish(book);
  const needle = joint(root, 'chart needle', 0.065, 1.29, -0.025);
  const brassHand = new Clay();
  brassHand.beam([0, 0, 0], [0.26, 0.066, 0.13], 0.013, brass, 0.009);
  brassHand.egg([0.26, 0.066, 0.13], [0.021, 0.021, 0.021], ink);
  brassHand.finish(needle);
  enamel(root, [0, 0.662, 0.73], 0.73, 0.23, 'SURVEY INSTRUMENT', 'Field notebook', '#305d55');
  const dial = paintedPanel(root, [0.032, 1.155, 0.087], 0.57, 0.164, () => {});
  function recordReadings(probe: Probe, reading: number, control: number) {
    const captions =
      probe === 'detector'
        ? ['SAMPLE', 'SHUTTER']
        : probe === 'ballot'
          ? ['FOUNDER', 'PUBLIC']
          : ['NURSERY', 'BYPASS'];
    dial?.((ctx) => {
      ctx.fillStyle = '#183d41';
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = '#709d8d';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, 500, 180);
      ctx.fillStyle = '#d7efc2';
      ctx.textAlign = 'center';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(captions[0], 129, 55);
      ctx.fillText(captions[1], 383, 55);
      ctx.font = 'bold 76px monospace';
      ctx.fillText(String(reading), 129, 146);
      ctx.fillText(String(control), 383, 146);
    });
  }
  return { root, book, needle, recordReadings, helper };
}

function makeScientist(parent: THREE.Group) {
  const author = joint(parent, 'The author', 0.02, 0, -1.78);
  const coat = new Clay();
  const skin = 0xe9a479,
    hair = 0xb85127,
    highlight = 0xe5813c,
    jacket = 0xf7eee0;
  for (const side of [-1, 1]) {
    coat.beam([side * 0.13, 1.09, 0], [side * 0.18, 0.6, 0.06], 0.088, blue, 0.076);
    coat.egg([side * 0.18, 0.57, 0.1], [0.101, 0.062, 0.135], ink);
  }
  coat.hull(
    [
      [0.97, 0.268, 0.163],
      [1.08, 0.26, 0.181],
      [1.46, 0.224, 0.159],
      [1.62, 0.276, 0.163],
      [1.68, 0.157, 0.108],
      [1.69, 0.092, 0.093],
    ],
    jacket,
    16
  );
  coat.surface([-0.141, 1.67, 0.139, 0.141, 1.67, 0.139, 0, 1.46, 0.18], [0, 2, 1], mint);
  for (const s of [-1, 1]) {
    coat.beam([s * 0.144, 1.64, 0.15], [s * 0.068, 1.472, 0.178], 0.024, 0xe1d2b4, 0.017);
  }
  for (let i = 0; i < 3; i++) coat.egg([0.028, 1.39 - i * 0.098, 0.16], [0.016, 0.016, 0.011], brass);
  coat.box([-0.14, 1.45, 0.144], [0.096, 0.049, 0.014], honey, [0, -0.22, 0.05]);
  coat.beam([0.145, 1.439, 0.141], [0.156, 1.53, 0.14], 0.009, 0xae3b3f);
  coat.beam([0.164, 1.439, 0.136], [0.168, 1.52, 0.136], 0.007, blue);
  coat.beam([0, 1.635, 0], [0, 1.762, 0.024], 0.098, skin);
  coat.finish(author);
  const head = joint(author, 'author head', 0, 1.938, 0.036);
  const face = new Clay();
  face.egg([0, -0.004, 0], [0.219, 0.244, 0.191], skin);
  for (const s of [-1, 1]) {
    face.egg([s * 0.206, -0.006, -0.006], [0.039, 0.061, 0.037], skin);
    face.egg([s * 0.078, 0.005, 0.155], [0.033, 0.037, 0.025], cream);
    face.egg([s * 0.08, 0.003, 0.174], [0.018, 0.024, 0.011], 0x285e52);
    face.egg([s * 0.08 - 0.006, 0.011, 0.184], [0.006, 0.006, 0.003], cream);
    face.beam([s * 0.046, 0.058, 0.169], [s * 0.115, 0.066, 0.121], 0.012, 0x633924);
  }
  face.egg([0, -0.041, 0.187], [0.032, 0.044, 0.034], skin);
  face.tube(
    [
      [-0.055, -0.081, 0.169],
      [0, -0.099, 0.176],
      [0.052, -0.078, 0.169],
    ],
    [0.005, 0.008, 0.005],
    0x743e32,
    6
  );
  face.egg([0, 0.11, -0.035], [0.236, 0.177, 0.2], hair);
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11,
      x = Math.sin(a),
      z = Math.cos(a);
    face.beam(
      [x * 0.154, 0.146, z * 0.121 - 0.016],
      [x * 0.254, 0.091 + 0.077 * Math.sin(a * 3.0), z * 0.178 - 0.021],
      0.087,
      i % 3 === 0 ? highlight : hair,
      0.004,
      7
    );
  }
  face.tube(
    [
      [-0.024, 0.233, -0.037],
      [-0.013, 0.309, -0.014],
      [0.078, 0.326, 0.008],
      [0.104, 0.292, 0.028],
    ],
    [0.028, 0.026, 0.015, 0.002],
    highlight,
    7
  );
  face.finish(head);
  const holding = new Clay();
  holding.tube(
    [
      [-0.219, 1.581, 0.033],
      [-0.3, 1.455, 0.154],
      [-0.234, 1.422, 0.348],
    ],
    [0.078, 0.072, 0.052],
    jacket,
    10
  );
  holding.egg([-0.224, 1.417, 0.379], [0.061, 0.039, 0.081], skin);
  holding.finish(author);
  const hand = joint(author, 'writing arm', 0.209, 1.64, 0.041);
  const writing = new Clay();
  writing.tube(
    [
      [0, 0, 0],
      [0.101, -0.134, 0.116],
      [0.027, -0.178, 0.277],
      [-0.026, -0.198, 0.338],
    ],
    [0.075, 0.069, 0.057, 0.046],
    jacket,
    10
  );
  writing.egg([-0.054, -0.209, 0.371], [0.058, 0.045, 0.051], skin, [0.15, -0.2, 0]);
  writing.beam([-0.119, -0.247, 0.455], [-0.011, -0.101, 0.319], 0.014, honey, 0.015, 6);
  writing.beam([-0.119, -0.247, 0.455], [-0.129, -0.26, 0.469], 0.012, 0x674738, 0.002, 6);
  writing.finish(hand);
  return { head, hand };
}

function makeDesk() {
  const root = new THREE.Group();
  root.name = 'Review desk';
  const table = new Clay();
  // Deep feet allow the narrow boardwalk to settle on the generated banks.
  for (const x of [-1.41, 1.47])
    for (const z of [-2.46, -0.57]) {
      table.beam([x, -1.02, z], [x, 0.51, z], 0.1, timber);
      table.drum([x, 0.36, z], 0.123, 0.118, 0.155, brass);
    }
  for (let i = 0; i < 10; i++) {
    table.box([0, 0.467, -2.58 + i * 0.242], [3.19, 0.108, 0.224], i % 3 === 1 ? 0xac7954 : oak);
  }
  for (let i = 0; i < 3; i++) {
    table.box([0, 0.363 - i * 0.133, -0.27 + i * 0.16], [1.11, 0.14, 0.215], oak);
  }
  table.beam([-1.36, 0.42, -0.6], [-1.36, 1.28, -0.6], 0.042, blue);
  table.beam([-1.36, 0.42, -2.42], [-1.36, 1.28, -2.42], 0.042, blue);
  table.beam([-1.36, 1.17, -2.42], [-1.36, 1.17, -0.6], 0.038, brass);
  table.box([0.025, 1.278, -1.21], [1.54, 0.113, 0.685], blue);
  table.box([0.025, 1.341, -1.21], [1.57, 0.036, 0.704], oak);
  for (const x of [-0.622, 0.652])
    for (const z of [-1.483, -0.963]) table.beam([x, 0.51, z], [x, 1.26, z], 0.057, timber, 0.046);
  for (let i = 0; i < 3; i++)
    table.box([0.51, 1.383 + i * 0.043, -1.243], [0.28, 0.042, 0.206], i === 1 ? mint : cream, [
      0,
      0.13 * i,
      0,
    ]);
  notebookPages(table, 0.003, 1.37, -1.293, 0.9, 0x895637, true);
  const pennedLines: THREE.Group[] = [];
  for (let row = 0; row < 4; row++) {
    const stroke = joint(root, 'written methods', 0.051, 1.435, -1.385 + row * 0.054);
    const words = new Clay();
    for (let word = 0; word < 3; word++)
      words.beam(
        [word * 0.067, 0, 0],
        [word * 0.067 + 0.049 - row * 0.002, 0.004, -0.006],
        0.006,
        blue,
        0.004,
        6
      );
    words.finish(stroke);
    pennedLines.push(stroke);
  }
  // The rear uprights hold a narrow scalloped awning, leaving the writer and paper visible.
  for (const x of [-1.1, 1.12]) {
    table.beam([x, 0.48, -2.36], [x, 3.0, -2.36], 0.065, blue);
    table.beam([x, 2.22, -2.36], [x, 2.88, -1.61], 0.044, brass);
  }
  table.beam([-1.23, 2.91, -1.59], [1.23, 2.91, -1.59], 0.056, brass);
  for (let i = 0; i < 9; i++) {
    const stripX = -1.105 + i * 0.278;
    const cloth = i % 2 ? 0x578e80 : 0xe7d7a8;
    table.box([stripX, 2.971, -2.11], [0.281, 0.061, 1.05], cloth, [0.132, 0, 0]);
    table.box([stripX, 2.834, -1.59], [0.282, 0.114, 0.045], cloth);
    table.egg([stripX, 2.784, -1.59], [0.14, 0.082, 0.025], cloth);
  }
  table.beam([-1.13, 2.68, -1.61], [-1.13, 2.418, -1.61], 0.012, brass);
  table.beam([-0.1, 2.68, -1.61], [-0.1, 2.418, -1.61], 0.012, brass);
  table.box([-0.615, 2.321, -1.61], [1.19, 0.32, 0.065], blue);
  enamel(root, [-0.615, 2.321, -1.569], 1.17, 0.303, 'HIGH WATER STATION', 'Author’s desk', '#204c50');
  // The high brass fog lamp and long pennant can be spotted above the reedbeds.
  table.beam([1.46, 0.47, -2.37], [1.46, 3.78, -2.37], 0.074, blue, 0.052);
  table.drum([1.46, 3.46, -2.37], 0.205, 0.145, 0.105, brass);
  table.egg([1.46, 3.59, -2.37], [0.132, 0.161, 0.132], honey);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4;
    table.beam(
      [1.46 + Math.cos(a) * 0.132, 3.495, -2.37 + Math.sin(a) * 0.132],
      [1.46 + Math.cos(a) * 0.132, 3.688, -2.37 + Math.sin(a) * 0.132],
      0.015,
      blue
    );
  }
  table.drum([1.46, 3.714, -2.37], 0.047, 0.206, 0.097, blue);
  const flag = joint(root, 'review station pennant', 1.46, 3.28, -2.37);
  const cloth = new Clay();
  const flagPts = [0, 0, 0, 0, -0.32, 0, 0.33, -0.234, 0.04, 0.33, 0.015, 0.04, 0.74, -0.043, -0.04];
  cloth.surface(flagPts, [0, 1, 2, 0, 2, 3, 3, 2, 4, 2, 1, 0, 3, 2, 0, 4, 2, 3], 0xe28642);
  cloth.finish(flag);
  // An actual forked tray: one moving batch passes down the reject chute, an
  // authored sheet takes the reading tray when the fieldwork is handed over.
  const chuteZ = -0.99;
  table.box([1.265, 1.14, chuteZ], [0.65, 0.07, 1.01], blue, [-0.19, 0, 0]);
  for (const x of [0.95, 1.58]) table.box([x, 1.2, chuteZ], [0.043, 0.142, 1.05], brass, [-0.19, 0, 0]);
  table.beam([1.38, 0.5, -1.23], [1.38, 1.17, -1.23], 0.072, timber);
  table.box([1.45, 0.702, -0.44], [0.577, 0.348, 0.55], 0x9a614a);
  table.box([0.985, 0.722, -0.62], [0.278, 0.249, 0.425], mint);
  table.box([1.45, 0.884, -0.44], [0.484, 0.018, 0.441], 0x503f3b);
  table.box([0.985, 0.85, -0.62], [0.212, 0.017, 0.353], 0x3c6e65);
  const blade = joint(root, 'sorting gate', 1.265, 1.25, -0.77);
  const gate = new Clay();
  gate.beam([0, 0, 0], [0, 0.048, 0.23], 0.025, brass);
  gate.box([0, 0.093, 0.1], [0.042, 0.135, 0.21], 0xd6844a);
  gate.finish(blade);
  const paperwork: THREE.Group[] = [];
  for (let n = 0; n < 4; n++) {
    const slip = joint(root, 'sorting sheet'),
      sheet = new Clay();
    sheet.box([0, 0, 0], [0.19, 0.012, 0.242], n === 3 ? 0xf1c661 : cream);
    for (let i = 0; i < 3; i++)
      sheet.box([-0.013, 0.008, -0.066 + i * 0.044], [0.113 - i * 0.015, 0.005, 0.009], blue);
    sheet.finish(slip);
    paperwork.push(slip);
  }
  table.finish(root);
  const author = makeScientist(root);
  return { root, flag, blade, paperwork, pennedLines, ...author };
}

type Probe = 'detector' | 'ballot' | 'temperature';
function sampleTools(parent: THREE.Group) {
  const tools = {} as Record<Probe, THREE.Group>;
  // Two test positions on an optical bench, with a real sliding shutter.
  const detector = joint(parent, 'shuttered detector', 0.04, 1.35, -0.085),
    optical = new Clay();
  optical.box([0.033, 0.06, 0.022], [0.62, 0.072, 0.207], blue);
  for (const x of [-0.214, 0.202]) {
    optical.beam([x, 0.065, 0], [x, 0.232, 0], 0.036, brass);
    optical.drum([x, 0.247, 0], 0.101, 0.101, 0.18, blue, [0, 0, Math.PI / 2]);
    optical.egg([x + (x > 0 ? -0.09 : 0.09), 0.248, 0], [0.021, 0.085, 0.085], 0x8bd4d1);
  }
  optical.box([0.025, 0.111, 0.022], [0.096, 0.042, 0.15], 0xc96545);
  optical.finish(detector);
  const shutter = joint(detector, 'sample shutter', 0.076, 0.24, 0);
  const block = new Clay();
  block.box([0, 0, 0], [0.025, 0.23, 0.146], ink);
  block.beam([0, 0.116, 0], [0, 0.18, 0], 0.013, brass);
  block.egg([0, 0.181, 0], [0.038, 0.017, 0.027], honey);
  block.finish(shutter);
  tools.detector = detector;
  const ballot = joint(parent, 'founder-vote test balance', 0.052, 1.32, -0.11),
    scale = new Clay();
  scale.drum([0, 0.042, 0], 0.147, 0.179, 0.081, blue);
  scale.beam([0, 0.08, 0], [0, 0.462, 0], 0.043, brass, 0.019);
  scale.finish(ballot);
  const beam = joint(ballot, 'voting balance', 0, 0.435, 0),
    pans = new Clay();
  pans.beam([-0.297, 0.012, 0], [0.296, 0.012, 0], 0.021, blue);
  for (const sign of [-1, 1]) {
    const x = sign * 0.273;
    for (const side of [-1, 1]) pans.beam([x, 0.007, 0], [x + side * 0.097, -0.192, 0], 0.009, brass);
    pans.drum([x, -0.196, 0], 0.111, 0.075, 0.035, brass);
    if (sign < 0) {
      for (let i = 0; i < 3; i++)
        pans.box([x, -0.166 + i * 0.013, 0], [0.145, 0.012, 0.087], cream, [0, 0.13 * i, 0]);
    } else {
      pans.drum([x, -0.135, 0], 0.052, 0.079, 0.099, ink);
      pans.rim([x, -0.067, 0], 0.034, 0.013, brass);
    }
  }
  pans.finish(beam);
  tools.ballot = ballot;
  const temperature = joint(parent, 'paired nursery thermometers', 0.025, 1.34, -0.11),
    bulbs = new Clay();
  for (const sign of [-1, 1]) {
    const x = sign * 0.197;
    bulbs.drum([x, 0.109, 0], 0.125, 0.117, 0.211, sign < 0 ? 0x589cb3 : 0xbb7753);
    bulbs.rim([x, 0.218, 0], 0.12, 0.013, cream, [Math.PI / 2, 0, 0]);
    bulbs.box([x, 0.33, -0.04], [0.092, 0.41, 0.023], cream);
    bulbs.beam([x, 0.164, 0], [x, 0.497, 0], 0.014, 0x76bfc7);
    bulbs.beam([x, 0.167, 0.016], [x, sign < 0 ? 0.326 : 0.433, 0.016], 0.009, 0xb64238);
    bulbs.egg([x, 0.167, 0.018], [0.033, 0.037, 0.023], 0xac3b37);
    for (let i = 0; i < 4; i++)
      bulbs.box([x - 0.029, 0.269 + i * 0.058, -0.023], [0.023, 0.007, 0.006], blue);
  }
  bulbs.finish(temperature);
  tools.temperature = temperature;
  return { tools, shutter, beam };
}

/** Owns the ephemeral scenery of one active route; desk and instrument move only between sorties. */
export function createReviewStation(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'Sloplands fieldwork';
  const fox = makeDetectorFox(),
    field = fieldInstrument(),
    desk = makeDesk(),
    tools = sampleTools(field.root);
  const lastStation = desk.root.clone(true);
  lastStation.name = 'Last filed survey';
  root.add(lastStation, desk.root, field.root, fox.root);
  const carry = joint(root, 'Minty’s field notebook');
  const journal = new Clay();
  journal.box([0.404, 0.613, 0.048], [0.075, 0.313, 0.219], cream, [0.08, 0, -0.12]);
  for (const x of [0.365, 0.449])
    journal.box([x, 0.614, 0.048], [0.012, 0.326, 0.23], blue, [0.08, 0, -0.12]);
  journal.box([0.409, 0.613, -0.062], [0.088, 0.328, 0.019], 0x9d683d, [0.08, 0, -0.12]);
  journal.box([0.461, 0.643, 0.089], [0.018, 0.066, 0.081], honey, [0.08, 0, -0.12]);
  journal.tube(
    [
      [0.398, 0.764, -0.023],
      [0.365, 0.843, -0.06],
      [0.311, 0.848, -0.117],
    ],
    [0.014, 0.017, 0.013],
    oak,
    7
  );
  journal.finish(carry);
  scene.add(root);
  let placed = false,
    lastWave = -1,
    lastDesk = '',
    lastFiled = -1,
    lastSpill = -1,
    cheer = 0,
    pace = 0;
  let resting = false,
    foxTime = 0;
  const focus = new THREE.Vector2(),
    lead = new THREE.Vector2(),
    facing = new THREE.Vector2(),
    previous = new THREE.Vector2();
  const position = new THREE.Vector2();
  const update = (world: FrontierWorld, dt: number, time: number) => {
    const surge = world.surge,
      player = world.player;
    const { source, target, notebook } = surge;
    const atDispatch = surge.awaitingDispatch;
    const activeDesk = atDispatch ? surge.origin : target;
    if (lastDesk !== activeDesk.id) {
      if (lastDesk === surge.origin.id) lastStation.rotation.y = desk.root.rotation.y;
      desk.root.position.set(activeDesk.x, activeDesk.y, activeDesk.z);
      if (desk.root.userData.entityId !== activeDesk.id)
        desk.root.rotation.y = Math.atan2(source.x - activeDesk.x, source.z - activeDesk.z);
      desk.root.userData.entityId = activeDesk.id;
      lastDesk = activeDesk.id;
    }
    lastStation.visible = !atDispatch && surge.origin.id !== 'refuge:0';
    if (lastStation.visible) lastStation.position.set(surge.origin.x, surge.origin.y, surge.origin.z);
    if (lastWave !== surge.wave) {
      field.root.position.set(source.x, source.y - 0.015, source.z);
      field.root.rotation.y = Math.atan2(surge.origin.x - source.x, surge.origin.z - source.z);
      field.root.userData.entityId = source.id;
      lastWave = surge.wave;
      for (const [name, group] of Object.entries(tools.tools)) group.visible = name === notebook.probe;
      field.recordReadings(notebook.probe, notebook.reading, notebook.control);
    }
    // The gold-bound book physically leaves the survey sill when Minty obtains it.
    field.book.visible = !notebook.verified && surge.phase !== 'ebb';
    field.root.visible = surge.phase !== 'ebb';
    field.needle.rotation.y = 0.19 * Math.sin(time * 2.2);
    field.helper.position.y = 1.29 + 0.073 * Math.sin(time * 3.1);
    field.helper.position.x = 0.68 + 0.05 * Math.cos(time * 1.6);
    field.helper.rotation.set(
      0.07 * Math.cos(time * 4.7),
      notebook.verified ? 0.1 : -0.91 + 0.24 * Math.sin(time * 2.2),
      0.09 * Math.sin(time * 2.5)
    );
    carry.visible = notebook.verified && !notebook.written && !notebook.writing && !atDispatch;
    carry.position.set(player.x, player.y + 0.007 * Math.sin(time * 4), player.z);
    carry.rotation.y = player.heading;
    tools.shutter.position.y = 0.24 + 0.108 * Math.max(0, Math.sin(time * 1.55));
    tools.beam.rotation.z = -0.24 + 0.04 * Math.sin(time * 1.75);
    if (lastFiled >= 0 && surge.archived > lastFiled) cheer = 2.7;
    lastFiled = surge.archived;
    cheer = Math.max(0, cheer - dt);
    const writing = notebook.writing > 0 && notebook.writing < 1;
    // The writing hand scribbles as the author composes; the finished folio enters the reading tray.
    desk.hand.rotation.z = writing ? Math.sin(time * 15) * 0.095 : 0.012 * Math.sin(time * 4);
    desk.hand.rotation.x = writing ? -0.11 + 0.018 * Math.cos(time * 9) : -0.2;
    desk.hand.position.x = 0.209 + (writing ? 0.036 * Math.sin(time * 4.3) : 0);
    desk.head.rotation.x = writing ? 0.19 + 0.018 * Math.cos(time * 8) : 0.04 * Math.sin(time * 2.1);
    desk.head.rotation.y = writing ? -0.06 : 0.14 * Math.sin(time * 1.4);
    desk.pennedLines.forEach((line, i) => {
      const progress = atDispatch && surge.state.outcome === 'filed' ? 1 : notebook.writing;
      line.scale.x = Math.max(0.001, Math.min(1, 4 * progress - i));
    });
    desk.flag.rotation.y = Math.sin(time * (surge.phase === 'closing' ? 4.3 : 2.4)) * 0.3;
    desk.blade.rotation.y = cheer > 0 ? 0.61 : -0.54 + 0.075 * Math.sin(time * 4);
    desk.paperwork.forEach((sheet, i) => {
      const reading = i === 3 && (notebook.written || cheer > 0);
      const k = (time * (reading ? 0.37 : 0.63) + i * 0.233) % 1;
      const fork = Math.max(0, (k - 0.48) / 0.52);
      sheet.position.set(
        1.255 + fork * (reading ? -0.271 : 0.187),
        1.286 - 0.16 * k - 0.285 * fork * fork,
        -1.42 + k * (reading ? 0.81 : 0.994)
      );
      sheet.rotation.set(-0.19 + fork * 0.5, Math.sin(i + time * 2.4) * 0.07, -0.025 * i + 0.063 * fork);
    });
    const at = atDispatch ? surge.origin : notebook.verified ? target : source;
    focus.set(at.x, at.z);
    fox.root.userData.entityId = at.id;
    if (
      !placed ||
      (surge.spills !== lastSpill && lastSpill >= 0) ||
      Math.hypot(position.x - player.x, position.y - player.z) > 29
    ) {
      position.set(player.x - 1.55, player.z - 0.62);
      fox.root.rotation.y = Math.atan2(player.x - position.x, player.z - position.y);
      placed = true;
      resting = false;
      foxTime = 0;
    }
    foxTime += dt;
    lastSpill = surge.spills;
    const dx = focus.x - player.x,
      dz = focus.y - player.z,
      distance = Math.hypot(dx, dz);
    const ux = distance > 0.01 ? dx / distance : 0,
      uz = distance > 0.01 ? dz / distance : 1;
    const leadDistance = Math.min(Math.max(0, distance - 0.86), 4.05);
    // Use a side lane. At either station the fox can point with her nose without covering the notebook.
    lead.set(
      player.x + ux * leadDistance - uz * (distance < 2 ? 0.79 : 0.57),
      player.z + uz * leadDistance + ux * (distance < 2 ? 0.79 : 0.57)
    );
    const toPlayer = Math.hypot(position.x - player.x, position.y - player.z);
    if (distance > 3.8 && toPlayer > 3.75) resting = true;
    if (toPlayer < 2.55 || toPlayer > 6.8 || distance <= 3.8) resting = false;
    if (toPlayer > 6.8) lead.set(player.x + ux * 1.65 - uz * 0.81, player.z + uz * 1.65 + ux * 0.81);
    previous.copy(position);
    const gap = position.distanceTo(lead);
    if (!resting && foxTime > 0.75 && gap > 0.12)
      position.lerp(lead, Math.min(1, ((toPlayer > 6.8 ? 5.9 : 3.35) * dt) / gap));
    const travelled = position.distanceTo(previous);
    const speed = dt > 0 ? travelled / dt : 0;
    pace = THREE.MathUtils.lerp(pace, speed, 1 - Math.exp(-dt * 9));
    if (speed > 0.25) facing.copy(position).sub(previous);
    else if (resting || distance > 5 || foxTime < 0.75)
      facing.set(player.x - position.x, player.z - position.y);
    else facing.copy(focus).sub(position);
    if (facing.lengthSq() > 0.0001) {
      const heading = Math.atan2(facing.x, facing.y);
      const turn = Math.atan2(
        Math.sin(heading - fox.root.rotation.y),
        Math.cos(heading - fox.root.rotation.y)
      );
      fox.root.rotation.y += turn * (1 - Math.exp(-7 * dt));
    }
    const floor = world.heightAt(position.x, position.y);
    const isWading = floor < WATER_LEVEL;
    fox.root.position.set(
      position.x,
      Math.max(WATER_LEVEL - 0.075, floor) + (isWading ? Math.sin(time * 4) * 0.035 : 0),
      position.y
    );
    fox.pose(dt, time, pace, !resting && pace < 1.15 && distance < 5.5, resting ? 0.7 : 0, cheer > 0.25);
  };
  function dispose() {
    scene.remove(root);
    const geos = new Set<THREE.BufferGeometry>(),
      labelPaint = new Set<THREE.MeshBasicMaterial>();
    root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        geos.add(node.geometry);
        if (node.material instanceof THREE.MeshBasicMaterial && node.material.map)
          labelPaint.add(node.material);
      }
    });
    for (const geo of geos) geo.dispose();
    // Clay paints are shared with Minty, buildings and mobs.
    for (const material of labelPaint) {
      material.map?.dispose();
      material.dispose();
    }
  }
  return { update, dispose, targets: [fox.root, field.root, desk.root] };
}
