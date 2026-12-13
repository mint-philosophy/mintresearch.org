import * as T from 'three';
import { hash } from './terrain';

// The same sheet serves bark, branch sprays, the meadow and its flowers. The
// transparent spaces between the leaves also cut out the trees' cast shadows.
export const enum Swatch {
  Bark,
  Crown,
  Spray,
  Fir,
  Grass,
  Seeds,
  Rush,
  Fern,
  Daisy,
  Bluebell,
  Poppy,
  Buttercup,
}
export const columns = 4;
export const rows = 3;
const tile = 384;

export function botanicalAtlas() {
  const paper = document.createElement('canvas');
  paper.width = tile * columns;
  paper.height = tile * rows;
  const c = paper.getContext('2d')!;
  let index = 0;
  const roll = () => hash(8945, index++, 112);
  const grey = (v: number) => {
    const shade = Math.round(v);
    return `rgb(${shade},${shade},${shade})`;
  };
  function stroke(x: number, y: number, dx: number, dy: number, width: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
  }
  // Tapered curves, not rectangular stamps, keep the silhouette crisp at eye level.
  function leaf(x: number, y: number, dx: number, dy: number, width: number, color: string) {
    const radius = width / Math.max(1, Math.hypot(dx, dy));
    const nx = -dy * radius,
      ny = dx * radius;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + dx * 0.52 + nx, y + dy * 0.52 + ny, x + dx, y + dy);
    c.quadraticCurveTo(x + dx * 0.56 - nx * 0.8, y + dy * 0.56 - ny * 0.8, x, y);
    c.fill();
  }
  function crown(spread: boolean) {
    // A scalloped edge with small clusters of light-catching terminal leaves.
    for (let i = 0; i < (spread ? 26 : 73); i++) {
      const phi = roll() * Math.PI * 2;
      const radius = Math.sqrt(roll());
      const x = 192 + 139 * Math.cos(phi) * radius;
      const y = 189 + (spread ? 87 : 128) * Math.sin(phi) * radius + 22 * Math.sin(x * 0.049);
      const value = 165 + roll() * 42 - (y - 190) * 0.22;
      if (spread) stroke(192, 368, x - 192, y - 368, 2.1, '#68655b');
      for (let k = 0; k < 32; k++) {
        const off = (roll() - 0.5) * 60;
        const base = y + (roll() - 0.5) * 46 + Math.abs(off) * 0.28;
        const length = 14 + 17 * roll();
        leaf(
          x + off,
          base,
          (off + (roll() - 0.5) * 28) * 0.71,
          -length + Math.abs(off) * 0.6,
          6 + roll() * 9,
          grey(Math.min(255, value + (y - base) * 0.86 + roll() * 43)),
        );
      }
    }
  }
  function fir() {
    // An entire forked bough. Several inclined boughs form each tier of a fir.
    for (let i = 0; i < 21; i++) {
      const t = i / 21,
        y = 367 - t * 331,
        x = 192 + 9 * Math.sin(t * 5);
      stroke(x, y, 0, -24, 6 * (1 - t) + 1, '#625f54');
      for (const side of [-1, 1]) {
        const length = (119 + 60 * roll()) * Math.pow(1 - t, 0.7);
        const sweep = 44 + 39 * roll();
        for (let k = 0; k < 20; k++) {
          const u = k / 20;
          leaf(
            x + side * length * u,
            y - sweep * u,
            side * (16 + roll() * 26),
            -28 + roll() * 46,
            5 + 9 * roll(),
            grey(145 + 60 * t + roll() * 47),
          );
        }
      }
    }
  }
  function grass(type: Swatch) {
    const rush = type === Swatch.Rush;
    const count = rush ? 70 : 98;
    for (let i = 0; i < count; i++) {
      const x = 35 + roll() * 314;
      const h = ((rush ? 175 : 113) + roll() * (rush ? 115 : 200)) * (1.1 - Math.abs(x - 192) * 0.0021);
      const offset = (x - 192) * 0.2 + (roll() - 0.5) * (rush ? 62 : 147);
      const value = 188 + roll() * 67;
      const base = 382 - roll() * 18;
      c.fillStyle = grey(value);
      c.beginPath();
      c.moveTo(x, base);
      const arc = x + offset * 0.23;
      c.quadraticCurveTo(arc, base - h * 0.84, x + offset, base - h);
      c.quadraticCurveTo(arc + 9, base - h * 0.81, x + 4 + roll() * 8, base);
      c.fill();
      if (type !== Swatch.Grass && i % (rush ? 10 : 7) === 0) {
        const dx = offset * 0.43;
        stroke(x, base, dx, -h - 28, 2.7, '#dcc77e');
        leaf(x + dx, base - h - 23, offset * 0.11, -39, rush ? 11 : 6, rush ? '#bd674d' : '#fff4cb');
      }
    }
  }
  function fern() {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.189,
        length = 287 + roll() * 49 - Math.abs(i) * 26;
      const dx = Math.sin(a) * length,
        dy = -Math.cos(a) * length;
      stroke(192, 380, dx, dy, 3.2, '#99a784');
      for (let k = 0; k < 15; k++) {
        const t = 0.12 + k * 0.057;
        const w = (6 + 24 * Math.sin(Math.PI * Math.pow(t, 1.3))) / length;
        for (const side of [-1, 1]) {
          leaf(
            192 + dx * t,
            380 + dy * t,
            dx * 0.087 + side * dy * w,
            dy * 0.087 - side * dx * w,
            8,
            grey(122 + 98 * t + roll() * 33),
          );
        }
      }
    }
  }
  function flowers(type: Swatch) {
    const petals = ['#fffce9', '#b4b8ff', '#ff724e', '#ffcf36'][type - Swatch.Daisy];
    const n = type === Swatch.Poppy ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const base = 58 + i * (269 / n) + roll() * 25,
        x = base + (roll() - 0.5) * 56;
      const y = 51 + 147 * roll(),
        radius = (n === 4 ? 37 : 24) * (0.72 + roll() * 0.46);
      stroke(base, 379, x - base, y - 379, 3.8, '#639441');
      for (let k = 1; k < 6; k++) {
        const t = 0.51 + k * 0.07;
        leaf(
          x + (base - x) * t,
          y + (379 - y) * t,
          (k % 2 ? 1 : -1) * (21 + 29 * roll()),
          -30 - 41 * roll(),
          15,
          k % 2 ? '#8fbe52' : '#638b42',
        );
      }
      const rays = type === Swatch.Daisy ? 9 : 5;
      for (let j = 0; j < rays; j++) {
        const a = (j * 2 * Math.PI) / rays + i;
        c.fillStyle = petals;
        c.beginPath();
        c.ellipse(
          x + Math.cos(a) * radius * 0.47,
          y + Math.sin(a) * radius * 0.42,
          radius * 0.63,
          radius * (rays === 9 ? 0.24 : 0.51),
          a,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      c.fillStyle = type === Swatch.Poppy ? '#512b39' : '#ffad25';
      c.beginPath();
      c.arc(x, y, radius * 0.36, 0, Math.PI * 2);
      c.fill();
      stroke(x - 2, y - radius * 0.15, 4, 0, 3, '#fff1a5');
    }
  }
  c.lineCap = 'round';
  for (let type = 0; type < columns * rows; type++) {
    c.save();
    c.translate((type % columns) * tile, Math.floor(type / columns) * tile);
    c.beginPath();
    c.rect(0, 0, tile, tile);
    c.clip();
    c.translate(6, 6);
    c.scale((tile - 12) / tile, (tile - 12) / tile);
    if (type === Swatch.Bark) {
      c.fillStyle = '#e9e9e9';
      c.fillRect(-8, -8, 400, 400);
      for (let k = 0; k < 470; k++) {
        const x = roll() * 384,
          y = roll() * 510;
        leaf(x, y, (roll() - 0.5) * 21, -80 - roll() * 125, 1 + 8 * roll(), grey(135 + roll() * 118));
      }
      // The right third holds a weathered stone sample, including fine mineral veins.
      c.fillStyle = '#e9e9e9';
      c.fillRect(245, -8, 150, 400);
      for (let i = 0; i < 59; i++) {
        const y = i * 7 - 6;
        stroke(242, y, 161, -11, 1 + roll() * 14, grey(183 + roll() * 72));
      }
      for (let i = 0; i < 2400; i++) {
        const x = 248 + roll() * 137,
          y = roll() * 384;
        c.fillStyle = grey(139 + 116 * roll());
        c.fillRect(x, y, 1 + roll() * 3, 1 + roll() * 2);
      }
    } else if (type === Swatch.Crown || type === Swatch.Spray) crown(type === Swatch.Spray);
    else if (type === Swatch.Fir) fir();
    else if (type <= Swatch.Rush) grass(type);
    else if (type === Swatch.Fern) fern();
    else flowers(type);
    c.restore();
  }
  const texture = new T.CanvasTexture(paper);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
