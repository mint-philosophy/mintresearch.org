import { WATER_LEVEL } from './terrain';
import type { Biome } from './terrain';
import type { FrontierWorld } from './world';
import { ridgeNamesFor } from './ridge-route';

const interval = 2;
const landTints: Record<Biome, readonly [number, number, number]> = {
  delta: [29, 88, 86],
  canopy: [28, 82, 68],
  uplands: [46, 89, 78],
  compute: [30, 78, 85],
  exchange: [49, 83, 73],
  station: [41, 82, 74],
};
const metres = (n: number) => n.toFixed(1) + ' m';
type RidgePoint = 'knoll' | 'saddle' | 'summit';
export const ridgePoints: readonly RidgePoint[] = ['knoll', 'saddle', 'summit'];

type Grid = {
  seed: number;
  scale: number;
  x: number;
  z: number;
  cols: number;
  rows: number;
  height: Float32Array;
  slopes: Float32Array;
  contours: Path2D;
  land?: Uint8Array;
  flooded: Uint8Array;
  surface: HTMLCanvasElement;
  pixels: ImageData;
};
const grids = new WeakMap<HTMLCanvasElement, Grid>();

/** Sample at fixed world positions so the shore and contours stay still as Minty moves. */
export function drawRelief(ctx: CanvasRenderingContext2D, w: FrontierWorld, scale: number, mini: boolean) {
  const density = ctx.getTransform().a,
    width = ctx.canvas.width / density,
    height = ctx.canvas.height / density,
    pitch = mini ? 4 : 3,
    step = pitch / scale;
  const cols = Math.ceil(width / pitch) + 3,
    rows = Math.ceil(height / pitch) + 3;
  const x = Math.floor((w.player.x - width / (2 * scale)) / step) * step - step;
  const z = Math.floor((w.player.z - height / (2 * scale)) / step) * step - step;
  let grid = grids.get(ctx.canvas);
  if (
    !grid ||
    grid.seed !== w.seed ||
    grid.scale !== scale ||
    grid.x !== x ||
    grid.z !== z ||
    grid.cols !== cols ||
    grid.rows !== rows
  ) {
    const heights = new Float32Array(cols * rows),
      contours = new Path2D(),
      slopes = new Float32Array(heights.length);
    const surface =
      grid?.cols === cols && grid.rows === rows ? grid.surface : document.createElement('canvas');
    if (surface.width !== cols || surface.height !== rows) {
      surface.width = cols;
      surface.height = rows;
    }
    const pixels =
      grid?.surface === surface ? grid.pixels : surface.getContext('2d')!.createImageData(cols, rows);
    const land = mini ? undefined : new Uint8Array(cols * rows * 3);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i,
          h = w.heightAt(x + i * step, z + j * step);
        heights[k] = h;

        if (land) land.set(landTints[w.biomeAt(x + i * step, z + j * step)], k * 3);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i,
          left = i ? heights[k - 1] : heights[k],
          up = j ? heights[k - cols] : heights[k];
        slopes[k] = Math.max(-1, Math.min(1, (left + up - 2 * heights[k]) / step));
        if (!i || !j) continue;
        // Trace sub-cell height crossings once per tile, independently of the flood.
        const a = heights[k - cols - 1],
          b = up,
          c = heights[k],
          d = left;
        const start = Math.ceil(Math.min(a, b, c, d) / interval) * interval;
        const end = Math.max(a, b, c, d);
        for (let t = start; t <= end; t += interval) {
          let count = 0;
          const cross = (u: number, v: number) => {
            if (count++ % 2) contours.lineTo((i - 1 + u) * pitch, (j - 1 + v) * pitch);
            else contours.moveTo((i - 1 + u) * pitch, (j - 1 + v) * pitch);
          };
          if (a < t !== b < t) cross((t - a) / (b - a), 0);
          if (b < t !== c < t) cross(1, (t - b) / (c - b));
          if (c < t !== d < t) cross((t - d) / (c - d), 1);
          if (d < t !== a < t) cross(0, (t - a) / (d - a));
        }
      }
    grid = {
      seed: w.seed,
      scale,
      x,
      z,
      cols,
      rows,
      height: heights,
      contours,
      slopes,
      surface,
      pixels,
      land,
      flooded: new Uint8Array(cols * rows),
    };
    grids.set(ctx.canvas, grid);
  }
  const colors = grid.pixels.data,
    wet = grid.flooded;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i,
        h = grid.height[k],
        depth = w.surge.floodHeightAt(x + i * step, z + j * step) - h;
      const flooded = w.surge.strength > 0.01 && depth > 0.025;
      wet[k] = Number(flooded);
      const shore = flooded && ((i > 0 && !wet[k - 1]) || (j > 0 && !wet[k - cols]));
      const relief = Math.max(0, Math.min(1, (h + 2) / 15));
      let r: number, g: number, b: number;
      if (flooded) {
        const deep = Math.min(1, Math.max(0, depth / 4));
        r = 204 - deep * 72;
        g = 126 - deep * 67;
        b = 75 - deep * 37;
        if (shore) {
          r += 47;
          g += 40;
          b += 32;
        }
      } else if (h < WATER_LEVEL) {
        r = 13;
        g = 52;
        b = 70;
      } else {
        r = (grid.land?.[k * 3] ?? 23) + relief * 107;
        g = (grid.land?.[k * 3 + 1] ?? 77) + relief * 100;
        b = (grid.land?.[k * 3 + 2] ?? 72) + relief * 64;
        const light = grid.slopes[k] * 24;
        r += light;
        g += light;
        b += light;
      }
      const o = k * 4;
      colors[o] = r;
      colors[o + 1] = g;
      colors[o + 2] = b;
      colors[o + 3] = 255;
    }
  grid.surface.getContext('2d')!.putImageData(grid.pixels, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(width / 2 + (x - w.player.x) * scale, height / 2 + (z - w.player.z) * scale);
  ctx.drawImage(grid.surface, -pitch / 2, -pitch / 2, cols * pitch, rows * pitch);
  ctx.lineWidth = mini ? 0.75 : 0.95;
  ctx.strokeStyle = '#bbfbdc70';
  ctx.stroke(grid.contours);
  ctx.restore();
}

/** Transect through both actual summits. A low pass disappears before either peak. */
export function addRidgeProfile(parent: HTMLElement, w: FrontierWorld) {
  const s = w.surge,
    { knoll, saddle, summit } = s.highGround;
  const ridgeNames = ridgeNamesFor(s.highGround);
  const figure = document.createElement('figure');
  figure.className = 'fr-ridge-profile';
  const cap = document.createElement('figcaption');
  const title = document.createElement('strong');
  title.textContent = 'Ridge profile';
  const forecast = document.createElement('span');
  forecast.textContent =
    (s.state.outcome === 'filed' ? 'Next crest  ' : 'Predicted crest  ') + metres(s.crestLevel);
  cap.append(title, forecast);
  figure.append(cap);
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 176;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    ridgePoints.map((k) => ridgeNames[k] + ' ' + metres(s.highGround[k].y)).join(', ') +
      '. Predicted flood crest ' +
      metres(s.crestLevel) +
      '.'
  );
  figure.append(canvas);
  parent.append(figure);
  const c = canvas.getContext('2d')!,
    first = Math.hypot(knoll.x - saddle.x, knoll.z - saddle.z),
    second = Math.hypot(summit.x - saddle.x, summit.z - saddle.z);
  const split = first / Math.max(0.001, first + second),
    top = Math.max(knoll.y, summit.y, s.crestLevel) + 0.85;
  const pts = Array.from({ length: 111 }, (_, i) => {
    const progress = i / 110,
      near = progress <= split,
      start = near ? knoll : saddle,
      end = near ? saddle : summit;
    const t = near ? progress / Math.max(0.001, split) : (progress - split) / Math.max(0.001, 1 - split);
    const x = start.x + (end.x - start.x) * t,
      z = start.z + (end.z - start.z) * t;
    return { h: w.heightAt(x, z), water: s.floodHeightAt(x, z) };
  });
  const floor = Math.min(...pts.map((pt) => pt.h)) - 0.9,
    px = (i: number) => 8 + (i * 534) / 110;
  const py = (h: number) => Math.max(1, Math.min(88, 81 - ((h - floor) / (top - floor)) * 72));
  c.scale(2, 2);
  c.fillStyle = '#0d272b';
  c.fillRect(0, 0, 550, 88);
  c.strokeStyle = '#acdbe01c';
  c.lineWidth = 1;
  for (let h = Math.ceil(floor / interval) * interval; h <= top; h += interval) {
    c.beginPath();
    c.moveTo(0, py(h));
    c.lineTo(550, py(h));
    c.stroke();
  }
  c.beginPath();
  c.moveTo(8, 88);
  pts.forEach((pt, i) => c.lineTo(px(i), py(pt.h)));
  c.lineTo(px(110), 88);
  c.closePath();
  const fill = c.createLinearGradient(0, 0, 0, 88);
  fill.addColorStop(0, '#68cba4');
  fill.addColorStop(1, '#194747');
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = '#bcffe6';
  c.lineWidth = 2;
  c.beginPath();
  pts.forEach((pt, i) => (i ? c.lineTo(px(i), py(pt.h)) : c.moveTo(px(i), py(pt.h))));
  c.stroke();
  if (s.strength > 0.01) {
    for (let i = 1; i < pts.length; i++) {
      const l = pts[i - 1],
        r = pts[i];
      if (l.water <= l.h && r.water <= r.h) continue;
      c.fillStyle = '#e18752ba';
      c.beginPath();
      c.moveTo(px(i - 1), py(l.h));
      c.lineTo(px(i - 1), py(Math.max(l.h, l.water)));
      c.lineTo(px(i), py(Math.max(r.h, r.water)));
      c.lineTo(px(i), py(r.h));
      c.closePath();
      c.fill();
    }
  }
  c.setLineDash([5, 4]);
  c.strokeStyle = '#ffb071';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(1, py(s.crestLevel));
  c.lineTo(549, py(s.crestLevel));
  c.stroke();
  c.setLineDash([]);
  for (const [i, spot] of [
    [0, knoll],
    [Math.round(split * 110), saddle],
    [110, summit],
  ] as const) {
    c.fillStyle = '#fafff6';
    c.strokeStyle = '#1a6558';
    c.beginPath();
    c.arc(px(i), py(spot.y), 3.3, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
  }
}
