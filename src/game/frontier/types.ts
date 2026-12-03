import type { Biome, District, Vec3 } from './terrain';
export type { Biome, District, Vec3 };

export type Species = 'reedskipper' | 'tickerjay' | 'coilback';
export type EntityKind = 'anchor' | 'cargo' | 'track' | 'creature' | 'landmark';
export type EntityState =
  | 'idle'
  | 'hidden'
  | 'seen'
  | 'calling'
  | 'wary'
  | 'friendly'
  | 'primed'
  | 'ready'
  | 'repaired';
export interface FrontierEntity {
  id: string;
  kind: EntityKind;
  pos: Vec3;
  label: string;
  variant: string;
  phase: number;
  state: EntityState;
  heading: number;
  siteId?: string;
  district?: District;
  species?: Species;
  /** Exchange bell motion, from 0 to 1. */
  meter?: number;
}
export interface Player extends Vec3 {
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  grounded: boolean;
}
export interface FrontierInput {
  /** Ground-plane movement in world axes, each from -1 to 1. */
  x: number;
  z: number;
  /** Edge-triggered buttons. */
  jump?: boolean;
  grapple?: boolean;
  interact?: boolean;
  replay?: boolean;
  cancel?: boolean;
  callTap?: boolean;
  /** Held, positive to shorten, negative to pay out. */
  reel?: number;
  /** Optional visible entity selected by a ray or pointer. Empty uses generous aim assist. */
  targetId?: string;
  /** A deliberate tap/click on an actor. Hovering alone keeps the usual contextual action. */
  actionTargetId?: string;
}
export interface Rope {
  targetId: string;
  kind: 'swing' | 'haul';
  length: number;
}
export interface CallState {
  creatureId: string;
  species: Species;
  mode: 'listen' | 'answer' | 'success' | 'retry';
  /** Times in seconds from each phase start. The exact same beat times play in both phases. */
  beats: readonly number[];
  pitches: readonly number[];
  elapsed: number;
  hits: number;
}
export interface JournalEntry {
  id: string;
  kind: 'repair' | 'friend' | 'finding';
  title: string;
  text: string;
  species?: Species;
}
export interface Waypoint {
  id: string;
  x: number;
  z: number;
  label: string;
  district?: District;
  repaired: boolean;
}
