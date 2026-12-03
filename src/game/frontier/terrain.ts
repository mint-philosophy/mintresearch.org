export type Biome = 'station' | 'delta' | 'exchange' | 'compute' | 'canopy' | 'uplands';
export type District = 'delta' | 'exchange' | 'compute';
export type Point = { x: number; z: number };
export type Vec3 = Point & { y: number };

export const CHUNK_SIZE = 28;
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
export function elevation(seed: number, x: number, z: number): number {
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
