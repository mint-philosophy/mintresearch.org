import { WATER_LEVEL } from './terrain';
import type { Biome } from './terrain';
import type { FrontierWorld } from './world';
import { ridgeNamesFor } from './ridge-route';

const interval = 2;
const landTints: Record<Biome, readonly [number, number, number]> = {
  delta: [137, 161, 130],
  canopy: [149, 170, 126],
  uplands: [182, 168, 126],
  compute: [151, 163, 148],
  exchange: [180, 167, 127],
  station: [187, 177, 141],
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
  bands: Int16Array;
  land?: Uint8Array;
  flooded: Uint8Array;
  surface: HTMLCanvasElement;
  pixels: ImageData;
};
const grids = new WeakMap<HTMLCanvasElement, Grid>();

/** Sample at fixed world positions so the shore and contours stay still as Minty moves. */
export function drawRelief(ctx: CanvasRenderingContext2D, w: FrontierWorld, scale: number, mini: boolean) {
  const { width, height } = ctx.canvas,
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
      bands = new Int16Array(heights.length),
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
        bands[k] = Math.floor(h / interval);
        if (land) land.set(landTints[w.biomeAt(x + i * step, z + j * step)], k * 3);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i,
          left = i ? heights[k - 1] : heights[k],
          up = j ? heights[k - cols] : heights[k];
        slopes[k] = Math.max(-1, Math.min(1, (left + up - 2 * heights[k]) / step));
      }
    grid = {
      seed: w.seed,
      scale,
      x,
      z,
      cols,
      rows,
      height: heights,
      bands,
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
      const contour =
        (i > 0 && grid.bands[k] !== grid.bands[k - 1]) || (j > 0 && grid.bands[k] !== grid.bands[k - cols]);
      const shore = flooded && ((i > 0 && !wet[k - 1]) || (j > 0 && !wet[k - cols]));
      const relief = Math.max(0, Math.min(1, (h + 2) / 15));
      let r: number, g: number, b: number;
      if (flooded) {
        const deep = Math.min(1, Math.max(0, depth / 4));
        r = (mini ? 130 : 157) - deep * 39;
        g = (mini ? 104 : 128) - deep * 42;
        b = (mini ? 74 : 100) - deep * 28;
        if (shore) {
          r += 43;
          g += 36;
          b += 24;
        }
      } else if (h < WATER_LEVEL) {
        r = mini ? 51 : 99;
        g = mini ? 99 : 150;
        b = mini ? 107 : 151;
      } else {
        r = (grid.land?.[k * 3] ?? 46) + relief * (mini ? 84 : 60);
        g = (grid.land?.[k * 3 + 1] ?? 82) + relief * (mini ? 57 : 43);
        b = (grid.land?.[k * 3 + 2] ?? 75) + relief * 33;
        const light = grid.slopes[k] * 19 - (contour ? (mini ? 16 : 26) : 0);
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
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    grid.surface,
    width / 2 + (x - w.player.x) * scale - pitch / 2,
    height / 2 + (z - w.player.z) * scale - pitch / 2,
    cols * pitch,
    rows * pitch
  );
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
  canvas.width = 550;
  canvas.height = 88;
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
  c.fillStyle = '#eae4cf';
  c.fillRect(0, 0, 550, 88);
  c.strokeStyle = '#d3ceb8';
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
  c.fillStyle = '#6b8572';
  c.fill();
  c.strokeStyle = '#37584c';
  c.lineWidth = 2;
  c.beginPath();
  pts.forEach((pt, i) => (i ? c.lineTo(px(i), py(pt.h)) : c.moveTo(px(i), py(pt.h))));
  c.stroke();
  if (s.strength > 0.01) {
    for (let i = 1; i < pts.length; i++) {
      const l = pts[i - 1],
        r = pts[i];
      if (l.water <= l.h && r.water <= r.h) continue;
      c.fillStyle = '#846347c9';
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
  c.strokeStyle = '#99582f';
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
    c.fillStyle = '#f8efd7';
    c.strokeStyle = '#355848';
    c.beginPath();
    c.arc(px(i), py(spot.y), 3.3, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
  }
}
