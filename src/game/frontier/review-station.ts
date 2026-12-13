import * as THREE from 'three';
import { Clay, drawPlaque, enamel as ceramic, lamps } from './models';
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
  c.width = 1024;
  c.height = 384;
  const pen = c.getContext('2d');
  if (!pen) return;
  pen.scale(2, 2);
  draw(pen);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const paint = new THREE.MeshBasicMaterial({ map, toneMapped: false });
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
  paintedPanel(parent, at, width, height, (ctx) => drawPlaque(ctx, 192, title, caption, base));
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
  const body = new Clay(ceramic),
    lampshade = new Clay(lamps);
  const corners: [number, number][] = [
    [-0.65, -0.37],
    [0.66, -0.36],
    [0.04, 0.48],
  ];
  for (const [x, z] of corners) {
    body.beam([x, -0.38, z], [x * 0.3, 1.09, z * 0.34], 0.061, blue, 0.055);
    body.beam([x * 0.821, -0.009, z * 0.833], [x * 0.461, 0.746, z * 0.496], 0.081, cream, 0.068);
    body.drum([x * 0.82, 0.037, z * 0.83], 0.106, 0.135, 0.168, blue);
    body.beam([x * 0.83, 0.27, z * 0.8], [0, 0.55, -0.05], 0.032, brass);
  }
  body.drum([0, 1.01, -0.09], 0.311, 0.27, 0.13, blue);
  body.rounded([0.026, 1.142, -0.121], [0.727, 0.246, 0.399], 0.064, blue);
  body.rounded([0.026, 1.246, -0.121], [0.762, 0.062, 0.411], 0.031, cream);
  body.box([0.11, 1.29, -0.14], [0.28, 0.07, 0.31], brass);
  body.drum([-0.18, 1.36, -0.1], 0.125, 0.105, 0.3, cream);
  body.drum([-0.18, 1.53, -0.1], 0.151, 0.143, 0.063, blue);
  body.rounded([0, 0.688, 0.43], [1.078, 0.14, 0.64], 0.069, cream);
  body.rounded([0, 0.661, 0.677], [0.817, 0.292, 0.162], 0.054, blue);
  body.beam([-0.47, 0.71, 0.53], [0, 0.36, 0.05], 0.039, blue);
  body.beam([0.47, 0.71, 0.53], [0, 0.36, 0.05], 0.039, blue);
  body.beam([-0.64, -0.18, -0.52], [-0.64, 1.89, -0.52], 0.052, blue);
  body.rounded([-0.64, 0.95, -0.449], [0.19, 1.73, 0.052], 0.024, cream);
  body.drum([-0.64, 1.865, -0.52], 0.126, 0.112, 0.127, blue);
  body.drum([-0.64, 2.175, -0.52], 0.068, 0.125, 0.083, brass);
  lampshade.drum([-0.64, 2.032, -0.52], 0.092, 0.094, 0.21, honey);
  for (const s of [-1, 1]) lampshade.box([s * 0.471, 0.674, 0.742], [0.064, 0.041, 0.038], 0x68ffe3);
  lampshade.finish(root);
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
  const robot = new Clay(ceramic);
  robot.egg([0, 0, 0], [0.148, 0.151, 0.127], cream);
  robot.rounded([0, 0.012, 0.11], [0.215, 0.103, 0.04], 0.019, blue, [0.02, 0, 0]);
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
  enamel(root, [0, 0.662, 0.765], 0.755, 0.248, 'SURVEY INSTRUMENT', 'Field notebook', '#173d44');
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

// Professor Quill. Anchor the pen at the actual page, so the writing
// animation, quill tip and inked lines agree even at the closest zoom.
function makeScientist(parent: THREE.Group) {
  const author = joint(parent, 'Professor Quill', 0.02, 0, -1.78);
  const coat = new Clay(),
    chestnut = 0x9c4527,
    cinnamon = 0xd56a32,
    feather = 0xffca83;
  coat.drum([0, 0.79, 0], 0.17, 0.24, 0.53, blue);
  coat.drum([0, 1.054, 0], 0.32, 0.32, 0.12, oak);
  coat.egg([0, 1.413, 0], [0.364, 0.415, 0.322], chestnut);
  coat.egg([0, 1.392, 0.092], [0.301, 0.336, 0.27], feather);
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      coat.egg([0.149 * side + 0.049 * i, 1.146, 0.216], [0.039, 0.053, 0.091], honey);
    }
    coat.egg([0.075 * side, 1.578, 0.342], [0.087, 0.063, 0.049], mint, [0, 0, 0.36 * side]);
    for (let i = 0; i < 2; i++)
      coat.egg([side * (0.1 - 0.036 * i), 1.47 - i * 0.069, 0.344], [0.026, 0.034, 0.015], cinnamon);
  }
  coat.egg([0, 1.577, 0.36], [0.044, 0.05, 0.034], 0x164347);
  coat.egg([-0.317, 1.49, 0.143], [0.106, 0.219, 0.13], cinnamon, [-0.72, 0, 0.2]);
  for (let i = 0; i < 3; i++) coat.egg([-0.323 + 0.042 * i, 1.414, 0.25], [0.053, 0.088, 0.088], chestnut);
  coat.finish(author);

  const head = joint(author, 'owl head', 0, 1.96, 0.012);
  const eyes = joint(head, 'blink', 0, 0.0, 0.325);
  const face = new Clay(),
    gaze = new Clay();
  face.egg([0, 0, 0], [0.445, 0.37, 0.358], cinnamon);
  for (const s of [-1, 1]) {
    face.tube(
      [
        [0.23 * s, 0.18, -0.09],
        [0.346 * s, 0.3, -0.08],
        [0.429 * s, 0.401, -0.135],
      ],
      [0.147, 0.079, 0.003],
      chestnut
    );
    face.egg([0.174 * s, 0, 0.192], [0.243, 0.274, 0.157], cream, [0, 0, -s * 0.32]);
    face.egg([0.29 * s, -0.094, 0.325], [0.061, 0.024, 0.013], 0xfb9669);
    face.egg([0.152 * s, 0.204, 0.291], [0.091, 0.024, 0.028], chestnut, [0, 0, s * 0.13]);
    // Big copper spectacles with an independent blinking pupil and glints.
    face.rim([0.175 * s, 0.019, 0.366], 0.157, 0.018, ink);
    face.rim([0.175 * s, 0.019, 0.379], 0.155, 0.011, brass);
    face.beam([0.331 * s, 0.021, 0.356], [0.422 * s, 0.056, 0.028], 0.014, brass);
    gaze.egg([0.17 * s, 0.013, 0.025], [0.082, 0.102, 0.043], 0x183345);
    gaze.egg([0.17 * s - 0.024, 0.049, 0.068], [0.025, 0.028, 0.009], 0xfaffed);
    gaze.egg([0.17 * s + 0.021, -0.01, 0.068], [0.01, 0.011, 0.005], 0x7ce4d4);
  }
  face.beam([-0.039, 0.026, 0.36], [0.039, 0.026, 0.36], 0.016, brass);
  face.beam([0, -0.049, 0.351], [0, -0.142, 0.423], 0.071, 0xffaa26, 0.005);
  face.egg([0, 0.318, 0.013], [0.23, 0.086, 0.194], blue);
  face.drum([0, 0.342, 0.03], 0.16, 0.183, 0.047, brass);
  face.box([0, 0.382, 0.012], [0.43, 0.044, 0.425], blue, [0, 0.63, -0.064]);
  face.beam([0, 0.413, 0.025], [0.219, 0.435, 0.129], 0.014, honey);
  face.beam([0.219, 0.435, 0.129], [0.253, 0.281, 0.157], 0.014, honey, 0.033);
  face.finish(head);
  gaze.finish(eyes);

  const hand = joint(author, 'writing wing', 0.209, 1.64, 0.041);
  const writing = new Clay();
  writing.egg([0.116, -0.086, 0.124], [0.127, 0.118, 0.223], cinnamon, [0.44, 0.18, 0.0]);
  for (let i = 0; i < 3; i++) {
    writing.egg(
      [0.061 + i * 0.047, -0.155, 0.28 - i * 0.026],
      [0.06, 0.07, 0.149],
      chestnut,
      [0.45, -0.47, 0.0]
    );
  }
  writing.beam([-0.125, -0.238, 0.457], [0.166, 0.114, 0.316], 0.014, honey, 0.021, 8);
  writing.egg([0.136, 0.08, 0.33], [0.047, 0.138, 0.028], 0x15af95, [0, 0, -0.73]);
  writing.beam([-0.134, -0.251, 0.469], [-0.097, -0.203, 0.449], 0.003, ink, 0.016);
  writing.finish(hand);
  return { head, hand, eyes };
}

function makeDesk() {
  const root = new THREE.Group();
  root.name = 'Review desk';
  const table = new Clay(ceramic),
    lights = new Clay(lamps);
  // Deep feet allow the narrow boardwalk to settle on the generated banks.
  for (const x of [-1.41, 1.47])
    for (const z of [-2.46, -0.57]) {
      table.beam([x, -1.02, z], [x, 0.51, z], 0.1, blue);
      table.drum([x, 0.29, z], 0.169, 0.127, 0.166, brass);
    }
  table.rounded([0, 0.387, -1.483], [3.307, 0.185, 2.517], 0.083, cream);
  for (let i = 0; i < 10; i++) {
    table.box([0, 0.467, -2.58 + i * 0.242], [3.19, 0.108, 0.224], i % 3 === 1 ? 0xac7954 : oak);
  }
  for (let i = 0; i < 3; i++) {
    table.rounded([0, 0.363 - i * 0.133, -0.198 + i * 0.16], [1.11, 0.14, 0.241], 0.038, blue);
    table.box([0, 0.367 - i * 0.133, -0.075 + i * 0.16], [0.93, 0.032, 0.019], honey);
  }
  table.beam([-1.36, 0.42, -0.6], [-1.36, 1.28, -0.6], 0.042, blue);
  table.beam([-1.36, 0.42, -2.42], [-1.36, 1.28, -2.42], 0.042, blue);
  table.beam([-1.36, 1.17, -2.42], [-1.36, 1.17, -0.6], 0.038, brass);
  table.rounded([0.025, 1.278, -1.21], [1.54, 0.113, 0.685], 0.05, blue);
  table.rounded([0.025, 1.341, -1.21], [1.57, 0.036, 0.704], 0.018, cream);
  table.rounded([0.018, 1.062, -0.976], [1.269, 0.357, 0.099], 0.049, blue);
  // Readout across the front apron, clear of the writer and the two sorting trays.
  for (let i = 0; i < 19; i++) {
    const h = 0.047 + 0.161 * Math.abs(Math.sin(i * 0.61) * Math.sin(i * 1.53));
    lights.box([-0.486 + i * 0.056, 1.065, -0.921], [0.029, h, 0.023], i > 14 ? honey : 0x78ffe1);
  }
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
  // A narrow solar awning leaves the writer and loose papers visible from the path.
  for (const x of [-1.1, 1.12]) {
    table.beam([x, 0.48, -2.36], [x, 3.0, -2.36], 0.065, blue);
    table.beam([x, 2.22, -2.36], [x, 2.88, -1.61], 0.044, brass);
  }
  table.rounded([0, 2.895, -2.115], [2.628, 0.163, 1.152], 0.078, blue, [0.111, 0, 0]);
  table.rounded([0, 2.993, -2.115], [2.752, 0.187, 1.235], 0.091, cream, [0.111, 0, 0]);
  lights.box([0, 2.836, -1.546], [2.458, 0.049, 0.066], 0x78ffe1);
  for (let i = 0; i < 9; i++) {
    const stripX = -1.08 + i * 0.27;
    table.box([stripX, 3.097, -2.101], [0.239, 0.032, 0.935], blue, [0.111, 0, 0]);
  }
  for (const x of [-1.178, -0.172]) table.beam([x, 2.885, -1.61], [x, 2.579, -1.61], 0.018, brass);
  table.rounded([-0.675, 2.464, -1.61], [1.245, 0.397, 0.107], 0.051, blue);
  enamel(root, [-0.675, 2.464, -1.55], 1.196, 0.337, 'HIGH WATER STATION', 'Author’s desk', '#173c47');
  // The high brass fog lamp and long pennant can be spotted above the reedbeds.
  table.beam([1.46, 0.47, -2.37], [1.46, 3.78, -2.37], 0.074, blue, 0.052);
  table.drum([1.46, 3.46, -2.37], 0.205, 0.145, 0.105, brass);
  lights.drum([1.46, 3.59, -2.37], 0.121, 0.121, 0.204, honey);
  lights.finish(root);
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
    const greeting = Math.max(0, Math.cos(time * 3.4)) * Math.min(1, cheer);
    desk.head.rotation.y = writing ? -0.06 : 0.24 * Math.sin(time * 1.4);
    desk.head.rotation.z = 0.08 * Math.sin(time * 2.3) + greeting * 0.16;
    desk.head.position.y = 1.96 + 0.014 * Math.sin(time * 3.6) + greeting * 0.115;
    desk.eyes.scale.y = Math.max(
      0.055,
      Math.min(1, 11 * Math.abs(Math.sin(time * 1.27 + 0.4 * Math.sin(time * 0.8))))
    );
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
    const pad = world.dash.pad;
    const towardPad =
      pad &&
      !world.dash.flight &&
      !world.dash.onPad &&
      Math.hypot(player.x - target.x, player.z - target.z) >
        Math.hypot(pad.x - target.x, pad.z - target.z) - 1.7;
    focus.set(towardPad ? pad.x : at.x, towardPad ? pad.z : at.z);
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
