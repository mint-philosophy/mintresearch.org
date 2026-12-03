// ═══════════════════════════════════════════════════
// RUN! bonus — canvas-drawn characters built from the canonical Minty sprite
//   run-slop-minty     rotten Minty with seaweed draped over its head
//   run-outback-minty  Outback Minty: bush hat with corks, neckerchief, paper knife
// ═══════════════════════════════════════════════════
import Phaser from 'phaser';
import { GLYPH_WIDTH, glyphCount, type Solid } from './runCourse';

export const SLOP_TEXTURE = 'run-slop-minty';
export const OUTBACK_TEXTURE = 'run-outback-minty';
export const SIXTY_SEVEN_TEXTURE = 'run-rainbow-67';

/** Trim the transparent margin of the sign; the landing surfaces use this same frame. */
export function makeRainbowPad(scene: Phaser.Scene, s: Solid): Phaser.GameObjects.Container {
  const texture = scene.textures.get(SIXTY_SEVEN_TEXTURE);
  if (!texture.has('ink')) texture.add('ink', 0, 30, 9, GLYPH_WIDTH, 241);
  const count = glyphCount(s), width = s.w / count;
  const pad = scene.add.container(s.x, s.y).setDepth(s.kind === 'mover' ? 3 : 2);
  for (let i = 0; i < count; i++) {
    pad.add(scene.add.image(i * width, 0, SIXTY_SEVEN_TEXTURE, 'ink')
      .setOrigin(0, 0).setScale(width / GLYPH_WIDTH));
  }
  return pad;
}

type Ctx = CanvasRenderingContext2D;

function mintySource(scene: Phaser.Scene): CanvasImageSource | null {
  if (!scene.textures.exists('minty-teal')) return null;
  return scene.textures.get('minty-teal').getSourceImage() as CanvasImageSource;
}

// Small deterministic hash so the rot pattern is the same every visit.
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

export function makeSlopMintyTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SLOP_TEXTURE)) return;
  const src = mintySource(scene);
  if (!src) return;
  const W = 114, H = 124;
  const tex = scene.textures.createCanvas(SLOP_TEXTURE, W, H);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const px = (i / 4) % W, py = Math.floor(i / 4 / W);
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    if (r > 150 && g < 100) {           // red eye → jaundiced, bloodshot yellow
      d[i] = 214; d[i + 1] = 200; d[i + 2] = 96;
      continue;
    }
    if (b > 90 && b > r + 40 && b > g + 10 && lum < 0.45) { // blue eye → murky
      d[i] = 70; d[i + 1] = 62; d[i + 2] = 40;
      continue;
    }
    if (lum < 0.18) { d[i] = 32; d[i + 1] = 26; d[i + 2] = 16; continue; }
    // Teal flesh → olive-grey rot, with blotchy brown patches.
    const blotch = hash(Math.floor(px / 9), Math.floor(py / 9)) > 0.62;
    const speck = hash(px, py) > 0.93;
    const lo = blotch ? [70, 52, 30] : [62, 74, 38];
    const hi = blotch ? [140, 110, 66] : [150, 160, 92];
    const t = Math.min(1, lum * 1.15);
    d[i] = lo[0] + (hi[0] - lo[0]) * t - (speck ? 30 : 0);
    d[i + 1] = lo[1] + (hi[1] - lo[1]) * t - (speck ? 30 : 0);
    d[i + 2] = lo[2] + (hi[2] - lo[2]) * t - (speck ? 18 : 0);
  }
  ctx.putImageData(img, 0, 0);

  // Slime dripping from the tentacle tips.
  ctx.fillStyle = '#9db43c';
  for (const [x, y, len] of [[22, 104, 12], [46, 112, 16], [67, 113, 10], [90, 106, 14]]) {
    ctx.fillRect(x, y, 4, len);
    ctx.beginPath(); ctx.arc(x + 2, y + len, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  // Seaweed draped over the dome: wavy fronds hanging past the eyes.
  const frond = (x0: number, y0: number, len: number, sway: number, width: number, colour: string) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let s = 1; s <= 8; s++) {
      const t = s / 8;
      ctx.lineTo(x0 + Math.sin(t * Math.PI * 2.2) * sway + t * sway * 0.6, y0 + t * len);
    }
    ctx.stroke();
  };
  ctx.fillStyle = '#244f22';
  ctx.beginPath(); ctx.ellipse(57, 13, 38, 12, 0, 0, Math.PI * 2); ctx.fill();
  frond(24, 14, 52, -5, 7, '#244f22');
  frond(33, 10, 38, 4, 6, '#3b7a2c');
  frond(46, 8, 22, -3, 6, '#2f6427');
  frond(68, 8, 26, 4, 6, '#3b7a2c');
  frond(81, 10, 44, -4, 6, '#2f6427');
  frond(92, 14, 58, 5, 7, '#244f22');
  frond(56, 6, 14, 3, 5, '#4f9a3a');
  // Bladder bulbs and a highlight on the clump.
  ctx.fillStyle = '#8fa833';
  for (const [x, y] of [[30, 20], [52, 12], [74, 15], [88, 22], [40, 34], [86, 46]]) {
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190, 230, 120, 0.5)';
  ctx.fillRect(40, 5, 18, 3);
  tex.refresh();
}

export function makeOutbackMintyTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(OUTBACK_TEXTURE)) return;
  const src = mintySource(scene);
  if (!src) return;
  const W = 330, H = 330;
  const tex = scene.textures.createCanvas(OUTBACK_TEXTURE, W, H);
  if (!tex) return;
  const ctx: Ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  // Minty at 2× (228×248) standing on the bottom edge.
  const mx = 30, my = H - 248, k = 2;
  ctx.drawImage(src, mx, my, 114 * k, 124 * k);

  // Red neckerchief knotted under the face.
  ctx.fillStyle = '#c8402f';
  ctx.beginPath();
  ctx.moveTo(mx + 30 * k, my + 86 * k);
  ctx.quadraticCurveTo(mx + 57 * k, my + 96 * k, mx + 84 * k, my + 86 * k);
  ctx.lineTo(mx + 84 * k, my + 92 * k);
  ctx.quadraticCurveTo(mx + 57 * k, my + 102 * k, mx + 30 * k, my + 92 * k);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mx + 50 * k, my + 93 * k); ctx.lineTo(mx + 64 * k, my + 93 * k); ctx.lineTo(mx + 57 * k, my + 110 * k);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3e3c2';
  for (const [x, y] of [[40, 89], [52, 92], [66, 92], [76, 89], [57, 101]]) ctx.fillRect(mx + x * k, my + y * k, 4, 4);

  // The paper knife, held out by the right tentacle.
  ctx.save();
  ctx.translate(mx + 104 * k, my + 104 * k);
  ctx.rotate(-0.95);
  ctx.fillStyle = '#5a3720'; ctx.fillRect(-6, -9, 40, 18);           // handle
  ctx.fillStyle = '#c99b55'; for (let i = 0; i < 4; i++) ctx.fillRect(2 + i * 9, -9, 3, 18);
  ctx.fillStyle = '#8b8f99'; ctx.fillRect(32, -16, 9, 32);            // guard
  ctx.fillStyle = '#e8edf6';
  ctx.beginPath(); ctx.moveTo(41, -11); ctx.lineTo(150, -9); ctx.lineTo(176, 0); ctx.lineTo(150, 11); ctx.lineTo(41, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8c1d1'; ctx.fillRect(44, 3, 104, 5);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(46, -7, 90, 3);
  ctx.fillStyle = '#4a5468'; ctx.font = 'bold 10px "JetBrains Mono", monospace';
  ctx.fillText('RED TAPE CUTTER', 52, 1);
  ctx.restore();
  // Tentacle wrapped round the handle.
  ctx.fillStyle = '#2ec4b6';
  ctx.beginPath(); ctx.ellipse(mx + 106 * k, my + 102 * k, 15, 11, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26a89c';
  ctx.fillRect(mx + 100 * k, my + 100 * k, 14, 4);

  // Wide-brimmed bush hat with corks on strings.
  const brimY = my + 30 * k;
  ctx.fillStyle = '#5b3a1f';
  ctx.beginPath(); ctx.ellipse(mx + 57 * k, brimY + 4, 150, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a2f';
  ctx.beginPath(); ctx.ellipse(mx + 57 * k, brimY, 146, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9c6a3a';
  ctx.beginPath();
  ctx.moveTo(mx + 57 * k - 70, brimY - 4);
  ctx.bezierCurveTo(mx + 57 * k - 74, brimY - 70, mx + 57 * k + 74, brimY - 70, mx + 57 * k + 70, brimY - 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4d27';                                    // crown dent
  ctx.beginPath(); ctx.ellipse(mx + 57 * k, brimY - 52, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d2614'; ctx.fillRect(mx + 57 * k - 71, brimY - 20, 142, 13);   // band
  ctx.fillStyle = '#d6a64f'; ctx.fillRect(mx + 57 * k + 34, brimY - 20, 13, 13);    // buckle
  ctx.fillStyle = '#3d2614'; ctx.fillRect(mx + 57 * k + 38, brimY - 16, 5, 5);
  ctx.fillStyle = 'rgba(255, 230, 180, 0.25)';
  ctx.beginPath(); ctx.ellipse(mx + 57 * k - 30, brimY - 40, 22, 8, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2116'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const cx = mx + 57 * k - 132 + i * 33;
    const len = 18 + (i % 3) * 9;
    const top = brimY + 14 - Math.abs(i - 4) * 2;
    ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, top + len); ctx.stroke();
    ctx.fillStyle = '#d9a66b'; ctx.fillRect(cx - 5, top + len, 10, 15);
    ctx.fillStyle = '#b07a43'; ctx.fillRect(cx - 5, top + len + 11, 10, 4);
  }
  tex.refresh();
}
