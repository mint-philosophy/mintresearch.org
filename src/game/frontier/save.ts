import { mergeDash, readDash, type DashSave } from './dash-trail';
import type { District, Point } from './terrain';
import type { EncounterId, Investigations } from './encounters';
import { mergeSurge, readSurge } from './surge';
import type { SurgeSave } from './surge';

export const FRONTIER_SAVE_KEY = 'mint-data-dash-frontier-v1';
export type WorldStorage = Pick<Storage, 'getItem' | 'setItem'>;
export type Fieldwork = { district: District; tracks: number; repaired: boolean; friend: boolean };
export type CargoPosition = Point & { time: number };
export interface SavedWorld {
  version: 1;
  seed: number;
  player: Point & { y?: number };
  heading: number;
  chunks: string[];
  work: Record<string, Fieldwork>;
  cargo: Record<string, CargoPosition>;
  investigations: Investigations;
  surge?: SurgeSave;
  dash?: DashSave;
  birds?: string[];
  places: Record<string, Point & { district: District }>;
}
export function blank(seed: number): SavedWorld {
  return {
    version: 1,
    seed: seed >>> 0,
    player: { x: 0, z: 0 },
    heading: 2.61,
    chunks: [],
    work: {},
    cargo: {},
    places: {},
    investigations: {},
  };
}
function point(value: unknown): value is Point {
  if (!value || typeof value !== 'object') return false;
  const p = value as Point;
  return Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x) < 1e7 && Math.abs(p.z) < 1e7;
}
function district(value: unknown): value is District {
  return value === 'delta' || value === 'exchange' || value === 'compute';
}
const siteKey = /^(?:delta|exchange|compute|outpost:-?\d+,-?\d+)$/;
const chunkKey = /^-?\d+,-?\d+$/;

export function readSave(storage: WorldStorage | null): SavedWorld | null {
  try {
    const raw = storage?.getItem(FRONTIER_SAVE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || v.version !== 1 || !Number.isInteger(v.seed) || v.seed < 0 || v.seed > 0xffffffff) return null;
    const result = blank(v.seed);
    result.surge = readSurge(v.surge);
    result.dash = readDash(v.dash);
    if (Array.isArray(v.birds)) result.birds = v.birds.filter((id: unknown) => typeof id === 'string');
    if (point(v.player)) {
      result.player = { x: v.player.x, z: v.player.z };
      const y = (v.player as Point & { y?: number }).y;
      if (typeof y === 'number' && Number.isFinite(y)) result.player.y = y;
    }
    if (Number.isFinite(v.heading)) result.heading = v.heading;
    if (Array.isArray(v.chunks))
      result.chunks = v.chunks.filter((s: unknown) => typeof s === 'string' && chunkKey.test(s));
    for (const id of ['benchmark', 'interview', 'quiet'] as const) {
      const stage = v.investigations?.[id];
      if (Number.isInteger(stage) && stage >= 0 && stage <= 3) result.investigations[id] = stage;
    }
    for (const [id, w] of Object.entries(v.work || {}) as [string, Fieldwork][]) {
      if (siteKey.test(id) && w && district(w.district))
        result.work[id] = {
          district: w.district,
          tracks: (Number(w.tracks) | 0) & 3,
          repaired: w.repaired === true,
          friend: w.friend === true,
        };
    }
    for (const [id, p] of Object.entries(v.places || {}) as [string, Point & { district: District }][]) {
      if (siteKey.test(id) && point(p) && district(p.district))
        result.places[id] = { x: p.x, z: p.z, district: p.district };
    }
    for (const [id, p] of Object.entries(v.cargo || {}) as [string, CargoPosition][]) {
      if (id.endsWith(':cargo') && siteKey.test(id.slice(0, -6)) && point(p) && Number.isFinite(p.time))
        result.cargo[id] = { x: p.x, z: p.z, time: p.time };
    }
    return result;
  } catch {
    return null;
  }
}

/** Discoveries compose across open tabs; a moved object's latest position wins. */
export function writeSave(storage: WorldStorage | null, current: SavedWorld) {
  const imported = { notes: false, surge: false, cargo: [] as string[] };
  if (!storage) return imported;
  try {
    const previous = readSave(storage);
    if (previous?.seed === current.seed) {
      if (current.surge && previous.surge) {
        const newest = mergeSurge(current.surge, previous.surge);
        if (newest !== current.surge) {
          imported.notes = newest.archive.length !== current.surge.archive.length;
          current.surge = newest;
          imported.surge = true;
        }
      }
      if (previous.birds) current.birds = [...new Set([...previous.birds, ...(current.birds ?? [])])];
      if (previous.dash) current.dash = current.dash ? mergeDash(current.dash, previous.dash) : previous.dash;
      current.chunks = [...new Set([...previous.chunks, ...current.chunks])];
      for (const [id, place] of Object.entries(previous.places)) {
        if (!current.places[id]) {
          current.places[id] = place;
          imported.notes = true;
        }
      }
      for (const [id, stage] of Object.entries(previous.investigations) as [EncounterId, number][]) {
        if (stage > (current.investigations[id] ?? 0)) {
          current.investigations[id] = stage;
          imported.notes = true;
        }
      }
      for (const [id, p] of Object.entries(previous.work)) {
        const here = current.work[id];
        if (!here || p.tracks & ~here.tracks || (p.repaired && !here.repaired) || (p.friend && !here.friend))
          imported.notes = true;
        current.work[id] = here
          ? {
              district: here.district,
              tracks: p.tracks | here.tracks,
              repaired: p.repaired || here.repaired,
              friend: p.friend || here.friend,
            }
          : p;
      }
      for (const [id, p] of Object.entries(previous.cargo)) {
        if (!current.cargo[id] || current.cargo[id].time < p.time) {
          current.cargo[id] = p;
          imported.cargo.push(id);
        }
      }
    }
    storage.setItem(FRONTIER_SAVE_KEY, JSON.stringify(current));
  } catch {
    /* The expedition still lasts for this tab in storage-limited browsers. */
  }
  return imported;
}
