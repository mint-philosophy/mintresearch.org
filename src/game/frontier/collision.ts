import type { FrontierEntity, Vec3 } from './types';

/** Footprints correspond to the visible supports. The open contact disc stays usable from the front. */
type Support = {
  x: number;
  z: number;
  base: number;
  top: number;
  sin: number;
  cos: number;
  halfX: number;
  halfZ: number;
  round: boolean;
};
type Shape = [x: number, z: number, halfX: number, halfZ: number, height: number];
const FORMS: Record<string, Shape[]> = {
  station: [[0.03, -2.53, 1.28, 0.46, 2.55]],
  delta: [
    [0.55, -2.91, 1.26, 0.85, 2.35],
    [-1.51, -1.46, 1.02, 0.22, 2.3],
  ],
  exchange: [
    [-1.3, -1.87, 0.27, 0, 3.15],
    [1.3, -1.87, 0.27, 0, 3.15],
    [-1.3, -3.55, 0.27, 0, 3.15],
    [1.3, -3.55, 0.27, 0, 3.15],
  ],
  compute: [
    [-1.6, -3.63, 1.16, 0, 4.2],
    [0.95, -4.07, 1.24, 0, 4.2],
    [0.91, -1.81, 1.33, 0.375, 1.65],
  ],
  benchmark: [
    [-0.95, -1.65, 0.14, 0, 2.8],
    [0.95, -1.65, 0.14, 0, 2.8],
  ],
  interview: [[0, -1.38, 1.12, 0.47, 1.3]],
  source: [[0, -1.6, 0.73, 0.39, 1.55]],
  quiet: [
    [-1.08, -1.63, 0.15, 0, 2.65],
    [1.08, -1.63, 0.15, 0, 2.65],
  ],
  mast: [
    [-0.93, -0.28, 0.22, 0, 0],
    [-1.48, -0.36, 0.14, 0, 0],
  ],
  bough: [[-1.93, -0.24, 0.61, 0, 0]],
};
export function makeSupports(entities: FrontierEntity[], floor: (x: number, z: number) => number): Support[] {
  const supports: Support[] = [];
  for (const e of entities) {
    if (e.kind !== 'landmark' && e.kind !== 'anchor') continue;
    const sin = Math.sin(e.heading),
      cos = Math.cos(e.heading);
    for (const [dx, dz, halfX, halfZ, height] of FORMS[e.variant] ?? []) {
      const x = e.pos.x + dx * cos + dz * sin,
        z = e.pos.z + dz * cos - dx * sin;
      const base = e.kind === 'anchor' ? floor(e.pos.x, e.pos.z) : e.pos.y;
      const top = e.kind === 'anchor' ? e.pos.y : base + height;
      supports.push({ x, z, base, top, sin, cos, halfX, halfZ, round: halfZ === 0 });
    }
  }
  return supports;
}

/** Slide along the solid perimeter. Falling or walking on top supplies a real landing surface. */
export function resolveSupports(
  pos: Vec3,
  velocity: { x: number; z: number },
  radius: number,
  previousY: number,
  supports: Support[]
) {
  let stand = -Infinity;
  for (const s of supports) {
    const dx = pos.x - s.x,
      dz = pos.z - s.z;
    if (Math.abs(dx) > 3.1 || Math.abs(dz) > 3.1 || pos.y > s.top + 0.14 || pos.y + 1.15 < s.base) continue;
    const lx = dx * s.cos - dz * s.sin,
      lz = dx * s.sin + dz * s.cos;
    let nx: number, nz: number, push: number, withinTop: boolean;
    if (s.round) {
      const distance = Math.hypot(lx, lz);
      push = s.halfX + radius - distance;
      if (push <= 0) continue;
      nx = distance > 0.0001 ? lx / distance : 0;
      nz = distance > 0.0001 ? lz / distance : 1;
      withinTop = distance <= s.halfX + radius * 0.35;
    } else {
      const nearestX = Math.max(-s.halfX, Math.min(s.halfX, lx));
      const nearestZ = Math.max(-s.halfZ, Math.min(s.halfZ, lz));
      const vx = lx - nearestX,
        vz = lz - nearestZ,
        distance = Math.hypot(vx, vz);
      if (distance >= radius) continue;
      if (distance > 0.0001) {
        nx = vx / distance;
        nz = vz / distance;
        push = radius - distance;
      } else if (s.halfX - Math.abs(lx) < s.halfZ - Math.abs(lz)) {
        nx = lx < 0 ? -1 : 1;
        nz = 0;
        push = radius + s.halfX - Math.abs(lx);
      } else {
        nx = 0;
        nz = lz < 0 ? -1 : 1;
        push = radius + s.halfZ - Math.abs(lz);
      }
      withinTop = distance <= radius * 0.35;
    }
    if (withinTop && previousY >= s.top - 0.06 && pos.y >= s.top - 0.18) {
      stand = Math.max(stand, s.top);
      continue;
    }
    const normalX = nx * s.cos + nz * s.sin,
      normalZ = nz * s.cos - nx * s.sin;
    pos.x += normalX * push;
    pos.z += normalZ * push;
    const inward = Math.min(0, velocity.x * normalX + velocity.z * normalZ);
    velocity.x -= normalX * inward;
    velocity.z -= normalZ * inward;
  }
  return stand;
}
