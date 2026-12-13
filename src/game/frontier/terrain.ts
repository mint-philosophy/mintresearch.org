export type Biome = 'station' | 'delta' | 'exchange' | 'compute' | 'canopy' | 'uplands';
export type District = 'delta' | 'exchange' | 'compute';
export type Point = { x: number; z: number };
export type Vec3 = Point & { y: number };
export interface HighGround {
  id: string;
  knoll: Vec3;
  saddle: Vec3;
  summit: Vec3;
  /** The design flood for this watershed, in world metres. */
  crestLevel: number;
}

export const CHUNK_SIZE = 28;
export const TERRAIN_STEPS = 32;
export const WATER_LEVEL = -1.5;
export const STARTER_SITES: ReadonlyArray<{ district: District; x: number; z: number }> = [
  { district: 'delta', x: 6, z: -13 },
  { district: 'exchange', x: -35, z: -26 },
  { district: 'compute', x: 35, z: -45 },
];

export function hash(seed: number, x: number, z: number): number {
  let n = (seed ^ Math.imul(x, 0x1f1f1f1f) ^ Math.imul(z, 0x6c8e9cf5)) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(a: number) {
  return a * a * (3 - 2 * a);
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function noise(seed: number, x: number, z: number): number {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    u = smooth(x - ix),
    v = smooth(z - iz);
  return mix(
    mix(hash(seed, ix, iz), hash(seed, ix + 1, iz), u),
    mix(hash(seed, ix, iz + 1), hash(seed, ix + 1, iz + 1), u),
    v
  );
}

export function biome(seed: number, x: number, z: number): Biome {
  if (Math.hypot(x, z) < 7.6) return 'station';
  for (const s of STARTER_SITES) if (Math.hypot(x - s.x, z - s.z) < 15) return s.district;
  const value = noise(seed + 917, x / 64, z / 64);
  if (value < 0.24) return 'delta';
  if (value < 0.39) return 'compute';
  if (value > 0.78) return 'uplands';
  return value > 0.64 ? 'exchange' : 'canopy';
}

/** Continuous across chunk boundaries. A wandering cut gives the line real banks to swing between. */
function nativeElevation(seed: number, x: number, z: number): number {
  const rolling = noise(seed, x / 33, z / 33) * 4.4 + noise(seed + 39, x / 11, z / 11) * 1.25 - 0.8;
  const channel = 15 + Math.sin(z / 14) * 2.1 + Math.sin(z / 34) * 3.5;
  const distance = Math.abs(x - channel);
  let cut = 4.4 * (1 - smooth(Math.min(1, Math.max(0, (distance - 0.9) / 4.3))));
  const radius = Math.hypot(x, z);
  const farFold = Math.max(0, Math.min(1, (radius - 35) / 35));
  const hills = (noise(seed + 1097, x / 56, z / 56) - 0.43) * 10 * farFold;
  if (radius > 68) {
    // Beyond the surveyed crossing the drainage network keeps winding into new long valleys.
    const warp = 43 * noise(seed + 2081, x / 99, z / 43) + 19 * Math.sin(z / 47);
    const spacing = 81 + 23 * hash(seed + 195, 0, 0);
    const reach = (x + warp) / spacing;
    const bank = Math.abs(reach - Math.round(reach)) * spacing;
    const channelDepth = 4.7 * (1 - smooth(Math.min(1, Math.max(0, (bank - 1.1) / 5.5))));
    cut = mix(cut, channelDepth, smooth(Math.min(1, (radius - 68) / 45)));
  }
  return rolling - cut + hills;
}

interface RidgeProfile extends HighGround {
  axisX: number;
  axisZ: number;
  length: number;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  lowShoulder: number;
  upperShoulder: number;
  terrace: number;
}
const RIDGE_CELL = 56;
const SHOULDER = 10.5;
const starterRidges = [
  [8.4, -6.1, 23, -13],
  [-10.5, -16.3, -25, -23.5],
  [14.5, -37.3, 29, -30.5],
] as const;

function formRidge(
  seed: number,
  id: string,
  kx: number,
  kz: number,
  sx: number,
  sz: number,
  sector?: Point
): RidgeProfile {
  const length = Math.hypot(sx - kx, sz - kz);
  const datum = Math.max(
    WATER_LEVEL + 0.72,
    0.45 * nativeElevation(seed, kx, kz) + 0.55 * nativeElevation(seed, sx, sz) - 0.65
  );
  const v = (salt: number) => (sector ? hash(seed + salt, sector.x, sector.z) : 0.5);
  const prominence = 2.82 + (v(3173) - 0.5) * 1.05;
  const col = 0.16 + (v(3191) - 0.5) * 0.8;
  const summitRise = 2.96 + (v(3203) - 0.5) * 1.08;
  const highMark = 1.27 + (v(3217) - 0.5) * 0.48;
  const upperShoulder = SHOULDER + (v(3229) - 0.5) * 1.9;
  return {
    id,
    knoll: { x: kx, y: datum + prominence, z: kz },
    saddle: { x: (kx + sx) / 2, y: datum + col, z: (kz + sz) / 2 },
    summit: { x: sx, y: datum + prominence + summitRise, z: sz },
    crestLevel: datum + prominence + highMark,
    axisX: (sx - kx) / length,
    axisZ: (sz - kz) / length,
    length,
    xMin: Math.min(kx, sx) - upperShoulder,
    xMax: Math.max(kx, sx) + upperShoulder,
    zMin: Math.min(kz, sz) - upperShoulder,
    zMax: Math.max(kz, sz) + upperShoulder,
    lowShoulder: 7.4 + (v(3251) - 0.5) * 1.8,
    upperShoulder,
    terrace: 3.6 + (v(3257) - 0.5) * 0.85,
  };
}

interface Geology {
  seed: number;
  fixed: RidgeProfile[];
  cells: Map<string, RidgeProfile | null>;
  lastX: number;
  lastZ: number;
  last: RidgeProfile | null;
}
const atlases = new Map<number, Geology>();
let recent: Geology | undefined;

function geology(seed: number): Geology {
  if (recent?.seed === seed) return recent;
  const known = atlases.get(seed);
  if (known) return (recent = known);
  const fixed = starterRidges.map(([kx, kz, sx, sz], i) => formRidge(seed, 'survey:' + i, kx, kz, sx, sz));
  recent = { seed, fixed, cells: new Map(), lastX: NaN, lastZ: NaN, last: null };
  if (atlases.size >= 6) atlases.delete(atlases.keys().next().value!);
  atlases.set(seed, recent);
  return recent;
}

function ridgeCell(atlas: Geology, ix: number, iz: number): RidgeProfile | null {
  if (atlas.lastX === ix && atlas.lastZ === iz) return atlas.last;
  const key = ix + ',' + iz;
  let ridge = atlas.cells.get(key);
  if (ridge === undefined) {
    const seed = atlas.seed;
    const x = (ix + (hash(seed + 3071, ix, iz) - 0.5) * 0.13) * RIDGE_CELL;
    const z = (iz + (hash(seed + 3079, ix, iz) - 0.5) * 0.13) * RIDGE_CELL;
    ridge = null;
    if (!atlas.fixed.some((r) => Math.hypot(x - r.saddle.x, z - r.saddle.z) < 38)) {
      const direction = hash(seed + 3119, ix, iz) * Math.PI * 2;
      const half = 7.8 + 0.7 * hash(seed + 3137, ix, iz);
      const dx = Math.cos(direction) * half,
        dz = Math.sin(direction) * half;
      ridge = formRidge(seed, 'ridge:' + key, x - dx, z - dz, x + dx, z + dz, { x: ix, z: iz });
    }
    if (atlas.cells.size >= 256) atlas.cells.delete(atlas.cells.keys().next().value!);
    atlas.cells.set(key, ridge);
  }
  atlas.lastX = ix;
  atlas.lastZ = iz;
  atlas.last = ridge;
  return ridge;
}

/** Persistent formations for signs, line anchors and survey dispatches. No active wave enters generation. */
export function ridgesNear(seed: number, x: number, z: number, radius = 64): HighGround[] {
  const atlas = geology(seed),
    range = Math.max(0, radius) + 9;
  const close = (r: RidgeProfile) => Math.hypot(r.saddle.x - x, r.saddle.z - z) <= range;
  const found = atlas.fixed.filter(close);
  for (let ix = Math.floor((x - range) / RIDGE_CELL); ix <= Math.ceil((x + range) / RIDGE_CELL); ix++)
    for (let iz = Math.floor((z - range) / RIDGE_CELL); iz <= Math.ceil((z + range) / RIDGE_CELL); iz++) {
      const r = ridgeCell(atlas, ix, iz);
      if (r && close(r)) found.push(r);
    }
  return found;
}

function ridgeElevation(r: RidgeProfile, x: number, z: number, original: number) {
  if (x < r.xMin || x > r.xMax || z < r.zMin || z > r.zMax) return original;
  const dx = x - r.knoll.x,
    dz = z - r.knoll.z;
  const along = dx * r.axisX + dz * r.axisZ;
  const across = dz * r.axisX - dx * r.axisZ;
  const beyond = Math.max(0, -along, along - r.length),
    radial = Math.hypot(across, beyond);
  const u = Math.max(0, Math.min(r.length, along)),
    half = r.length / 2;
  // The shorter low spur leaves the Field Station and its original launch gantry on their old bank.
  const shoulder = mix(r.lowShoulder, r.upperShoulder, smooth(u / r.length));
  if (radial >= shoulder) return original;
  // Along the spine both summits drain into the pass. The upper summit widens into a walkable desk terrace.
  const top =
    u < half
      ? mix(r.knoll.y, r.saddle.y, smooth(u / half))
      : mix(r.saddle.y, r.summit.y, smooth(Math.min(1, (u - half) / (half - 2.15))));
  const terrace = 0.6 + (r.terrace - 0.6) * smooth(Math.max(0, (u - half) / half));
  const cover = 1 - smooth(Math.max(0, (radial - terrace) / (shoulder - terrace)));
  return mix(original, top - 0.013 * Math.min(6, radial * radial), cover);
}

/** The seeded heightfield used by physics, meshes, instruments and the surveyor's staff. */
export function elevation(seed: number, x: number, z: number): number {
  const atlas = geology(seed);
  let y = nativeElevation(seed, x, z);
  for (const ridge of atlas.fixed) y = ridgeElevation(ridge, x, z, y);
  // Wilderness profiles fit wholly in their own cell; no neighbour enumeration in the per-vertex hot path.
  const ridge = ridgeCell(atlas, Math.round(x / RIDGE_CELL), Math.round(z / RIDGE_CELL));
  return ridge ? ridgeElevation(ridge, x, z, y) : y;
}
