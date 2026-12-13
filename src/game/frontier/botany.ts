import * as T from 'three';
import { CHUNK_SIZE, TERRAIN_STEPS, WATER_LEVEL, biome, elevation, hash } from './terrain';
import { makeEntities } from './sites';
import { Swatch, botanicalAtlas } from './botany-atlas';
import { makeFlight, type Bloom } from './botany-flight';
import { makeMarsh, marshSites, type MarshSite } from './botany-marsh';
import { GroveMesh, MeadowBlades, bladeMaterial, leafMaterial, positionWind } from './botany-mesh';

type Roll = () => number;
const circle = Math.PI * 2;
const palette = (...colors: string[]) => colors.map((c) => new T.Color(c));
const spruce = palette('#4e9f87', '#5eaa87', '#498f85', '#669d7a');
const canopy = palette('#92c95a', '#7fbd6a', '#68b472', '#b5ce54');
const maple = palette('#ff8662', '#f9bd49', '#ff9d52');
const turf = palette('#91bb57', '#89bd50', '#98c565', '#bfd067');
const ferns = palette('#5cb47b', '#70c67a', '#80af56');
const shale = palette('#ab9988', '#869293', '#9c9a8f');
const lichen = palette('#a5b95f', '#81a956', '#bea98c');
const white = new T.Color(1, 1, 1);
const pick = (set: T.Color[], roll: Roll) => set[Math.floor(roll() * set.length)];

function trunk(m: GroveMesh, base: T.Vector3, top: T.Vector3, girth: number, taper: number) {
  const knee = base.clone().lerp(top, 0.22);
  knee.x -= girth * 0.37;
  knee.z += girth * 0.32;
  m.wood(base, knee, girth * 1.46, girth, 8);
  m.wood(knee.clone().lerp(base, 0.11), top, girth * 1.035, taper, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.38 + base.x;
    const root = base.clone();
    root.x += Math.cos(a) * girth * 3.7;
    root.z += Math.sin(a) * girth * 3.7;
    root.y -= girth * 0.58;
    m.wood(base.clone().lerp(knee, 0.54), root, girth * 0.66, girth * 0.31, 4);
  }
}

function fir(m: GroveMesh, x: number, y: number, z: number, h: number, roll: Roll) {
  const base = new T.Vector3(x, y - 0.28, z);
  const dx = h * (roll() - 0.5) * 0.073,
    dz = h * (roll() - 0.5) * 0.073;
  const tint = pick(spruce, roll);
  trunk(m, base, new T.Vector3(x + dx, y + h, z + dz), h * 0.022, h * 0.003);
  // Irregular whorls graduate from long drooping branches to a narrow upright leader.
  const width = h * (0.22 + 0.105 * roll());
  const skirt = 0.13 + roll() * 0.2;
  const tiers = Math.ceil(7 + h * 0.56);
  let spin = roll() * circle;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const level = skirt + t * (0.92 - skirt);
    const arms = Math.ceil(6.5 - 2.5 * t);
    const reach = width * (1 - 0.89 * t);
    spin += 2.4;
    for (let j = 0; j < arms; j++) {
      const a = spin + (j * circle) / arms + roll() * 0.55;
      const root = y + h * (level + roll() * 0.054);
      const span = reach * (0.84 + roll() * 0.33);
      const pitch = h * (t * 0.068 + 0.085 + roll() * 0.065);
      m.spray(
        Swatch.Fir,
        x + dx * level,
        root,
        z + dz * level,
        reach * (0.94 + roll() * 0.43),
        pitch * 0.81,
        a,
        span,
        tint,
        0.28 + 0.4 * t,
        0.96 + 0.46 * t + roll() * 0.24,
        0.035 + 0.02 * t,
      );
      if (j % 2 === 0 && t < 0.87) {
        m.spray(
          Swatch.Fir,
          x + dx * level,
          root + h * 0.045,
          z + dz * level,
          span * 0.98,
          -pitch * 0.72,
          a - 0.29,
          span * 0.78,
          tint,
          0.65 + 0.3 * t,
          0.55 + 0.37 * t,
          0.038,
        );
      }
    }
  }
}

function broadleaf(m: GroveMesh, x: number, y: number, z: number, h: number, tint: T.Color, roll: Roll) {
  const angle = roll() * circle;
  const drift = h * (0.025 + roll() * 0.088);
  const base = new T.Vector3(x, y - 0.26, z);
  const fork = new T.Vector3(x + Math.cos(angle) * drift, y + h * 0.37, z + Math.sin(angle) * drift);
  trunk(m, base, fork, h * 0.032, h * 0.022);
  const count = 7 + Math.floor(roll() * 3);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = i * 2.4 + angle + roll() * 0.47;
    const reach = h * (0.2 + 0.17 * roll()) * (1 - t * 0.91);
    const dx = Math.cos(a) * reach,
      dz = Math.sin(a) * reach;
    const tip = new T.Vector3(fork.x + dx, y + h * (0.55 + t * 0.33 + roll() * 0.073), fork.z + dz);
    const start = base.clone().lerp(fork, 0.68 + 0.32 * t);
    const elbow = start.clone().lerp(tip, 0.43);
    elbow.y -= h * 0.036;
    elbow.x -= dz * 0.22;
    elbow.z += dx * 0.22;
    m.wood(start, elbow, h * 0.015, h * 0.009);
    m.wood(elbow, tip, h * 0.0095, h * 0.0035);
    // Each fork ends in its own rounded, layered tuft with a separate fringe of twigs.
    const size = h * (0.29 + roll() * 0.16);
    for (let k = 0; k < 5; k++) {
      const b = a + (k * circle) / 5;
      m.spray(
        Swatch.Crown,
        tip.x,
        tip.y - size * 0.32,
        tip.z,
        size * (1.08 + roll() * 0.38),
        size * (0.57 + roll() * 0.34),
        b,
        size * (0.12 + roll() * 0.54),
        tint,
        0.29 + 0.22 * t,
        0.82 + 0.43 * t + roll() * 0.28,
        0.071,
      );
    }
    m.spray(
      Swatch.Spray,
      elbow.x,
      elbow.y,
      elbow.z,
      size * 0.87,
      size * 0.58,
      a + 0.18,
      size * 0.68,
      tint,
      0.42,
      1.16,
      0.088,
    );
  }
}

// Preserve lines of sight between the station, first hook, knoll and newspaper mill.
const gateTrees = [
  { x: -4.5, z: -6.55, h: 6.6, tint: canopy[0] },
  { x: 5.3, z: 3.3, h: 7.2, tint: maple[0] },
  { x: 8.6, z: 4.1, h: 5.3, tint: maple[1] },
];

function forest(
  m: GroveMesh,
  seed: number,
  cx: number,
  cz: number,
  roll: Roll,
  trailDistance: (x: number, z: number) => number,
) {
  // Reserve the actual generated interactive locations, including line rings
  // and animal signs outside a station's main footprint.
  const middleX = (cx + 0.5) * CHUNK_SIZE,
    middleZ = (cz + 0.5) * CHUNK_SIZE;
  const sites = makeEntities(seed, cx, cz).filter(
    ({ pos }) =>
      Math.abs(pos.x - middleX) < CHUNK_SIZE * 0.5 + 5 && Math.abs(pos.z - middleZ) < CHUNK_SIZE * 0.5 + 5,
  );
  const nearSite = (x: number, z: number, extra: number) =>
    sites.some(
      ({ kind, pos }) => Math.hypot(x - pos.x, z - pos.z) < extra + (kind === 'landmark' ? 2.84 : 0.85),
    );
  const clear = (x: number, z: number) =>
    x * x + z * z < 39 ||
    (x > -9 && x < 11 && Math.abs(z + x * 0.63) < 3.65) ||
    nearSite(x, z, 2) ||
    gateTrees.some((p) => Math.hypot(p.x - x, p.z - z) < 3.1);
  for (const tree of gateTrees) {
    const { x, z, h, tint } = tree;
    if (cx === Math.floor(x / CHUNK_SIZE) && cz === Math.floor(z / CHUNK_SIZE)) {
      broadleaf(m, x, elevation(seed, x, z), z, h, tint, roll);
    }
  }
  for (let i = 0; i < 49; i++) {
    const x = (cx + ((i % 7) + 0.14 + roll() * 0.72) / 7) * CHUNK_SIZE;
    const z = (cz + (Math.floor(i / 7) + 0.14 + roll() * 0.72) / 7) * CHUNK_SIZE;
    const y = elevation(seed, x, z);
    if (y < WATER_LEVEL + 0.65 || y > 6.8 || clear(x, z) || trailDistance(x, z) < 3.15) continue;
    // Leave cliff faces to the stone shelves. A buttress root can span ~70 cm.
    if (Math.hypot(elevation(seed, x + 0.7, z) - y, elevation(seed, x, z + 0.7) - y) > 0.43) continue;
    const district = biome(seed, x, z);
    const density = 0.36 + 0.21 * Math.sin(x * 0.23 + z * 0.36) + 0.19 * Math.cos(z * 0.47 - x * 0.13);
    if (roll() > density + (district === 'canopy' ? 0.14 : 0) - Math.max(0, y - 3.6) * 0.075) continue;
    const h = 3.2 + roll() * 4.5;
    if (district === 'uplands' || roll() < 0.45 + 0.3 * Math.sin(x * 0.22 - z * 0.07)) {
      fir(m, x, y, z, h * (0.87 + roll() * 0.63), roll);
    } else {
      const autumn = district === 'exchange' || Math.sin(x * 0.145 + z * 0.076) > 0.91;
      broadleaf(m, x, y, z, h, pick(autumn ? maple : canopy, roll), roll);
    }
  }
  for (let i = 0; i < 15; i++) {
    const x = (cx + roll()) * CHUNK_SIZE,
      z = (cz + roll()) * CHUNK_SIZE;
    const y = elevation(seed, x, z);
    if (y < WATER_LEVEL - 0.45 || trailDistance(x, z) < 1.55) continue;
    const steep = Math.hypot(elevation(seed, x + 0.66, z) - y, elevation(seed, x, z + 0.66) - y) > 0.28;
    const big = steep && !clear(x, z);
    const size = (big ? 1.27 : 0.72) * (0.28 + roll() * 0.79);
    const stone = pick(shale, roll);
    const cap = steep && roll() > 0.48 ? shale[2] : pick(lichen, roll);
    const group = big ? 4 : 2;
    for (let j = 0; j < group; j++) {
      const dx = x + (roll() - 0.5) * size * 1.65,
        dz = z + (roll() - 0.5) * size * 1.65;
      const r = size / (1 + j * 0.67);
      if (!nearSite(dx, dz, r) && trailDistance(dx, dz) > r + 0.97) {
        m.outcrop(dx, elevation(seed, dx, dz), dz, r, r * (0.31 + roll() * 0.53), stone, cap, roll);
      }
    }
  }
}

function groundcover(
  m: GroveMesh,
  blades: MeadowBlades,
  flowers: Bloom[],
  cx: number,
  cz: number,
  roll: Roll,
  terrain: T.BufferGeometry,
) {
  const steps = 38;
  const ground = terrain.getAttribute('position');
  const trail = terrain.getAttribute('track');
  const colors = terrain.getAttribute('color');
  const spacing = CHUNK_SIZE / TERRAIN_STEPS;
  for (let i = 0; i < steps * steps; i++) {
    const col = (((i % steps) + roll()) * TERRAIN_STEPS) / steps;
    const row = ((Math.floor(i / steps) + roll()) * TERRAIN_STEPS) / steps;
    const x = cx * CHUNK_SIZE + col * spacing,
      z = cz * CHUNK_SIZE + row * spacing;
    // Reuse the actual terrain triangle, including its alternating diagonal.
    // Both sides of a tuft now follow the slope even on a steep river bank.
    const ix = Math.floor(col),
      iz = Math.floor(row),
      u = col - ix,
      v = row - iz;
    const odd = (ix + iz) % 2;
    const right = odd ? u + v > 1 : u > v;
    const bottom = odd ? right : !right;
    const du = right ? 1 - u : u,
      dv = bottom ? 1 - v : v;
    const origin = (iz + Number(bottom)) * (TERRAIN_STEPS + 1) + ix + Number(right);
    const b = origin + (right ? -1 : 1),
      c = origin + (bottom ? -1 : 1) * (TERRAIN_STEPS + 1);
    const dx = ground.getY(b) - ground.getY(origin),
      dz = ground.getY(c) - ground.getY(origin);
    const y = ground.getY(origin) + du * dx + dv * dz;
    if (y < WATER_LEVEL - 0.16) continue;
    const slopeX = (right ? -dx : dx) / spacing,
      slopeZ = (bottom ? -dz : dz) / spacing;
    const incline = slopeX * slopeX + slopeZ * slopeZ;
    if (incline > 0.69 || (incline > 0.24 && roll() < incline)) continue;
    const path = trail.getX(origin) * (1 - du - dv) + du * trail.getX(b) + dv * trail.getX(c);
    if (path < 0.62 + roll() * 0.4 || x * x + z * z < 0.83) continue;
    const bank = y < WATER_LEVEL + 0.64;
    const wave = Math.sin(x * 1.24 + Math.sin(z * 0.9)) + Math.cos(z * 1.7 - x * 0.33);
    const height = (0.37 + wave * 0.085 + roll() * 0.22) * Math.min(1, path * 0.67);
    const a = roll() * circle,
      w = 0.68 + roll() * 0.58;
    const tint = pick(colors.getX(origin) < colors.getY(origin) * 0.41 ? ferns : turf, roll);
    if (!bank) blades.add(x, y, z, height, a, slopeX, slopeZ, tint);
    const spray = (tile: Swatch, width: number, h: number, tint: T.Color, angle: number, glow = 1) =>
      m.spray(
        tile,
        x,
        y - 0.055,
        z,
        width,
        h,
        angle,
        h * 0.26,
        tint,
        0.61,
        1.24 * glow,
        h * 0.147,
        slopeX,
        slopeZ,
      );
    if (bank) {
      spray(Swatch.Rush, w * 0.75, height * 2.34, tint, a);
      spray(Swatch.Rush, w * 0.71, height * 2.09, tint, a + 1.6);
    } else if (wave < -0.82 && roll() > 0.52) {
      const frond = pick(ferns, roll);
      spray(Swatch.Fern, w, height * 1.91, frond, a);
      spray(Swatch.Fern, w * 0.88, height * 1.8, frond, a + 2.15);
      spray(Swatch.Fern, w * 0.69, height * 1.36, frond, a + 4.01);
    } else {
      spray(roll() < 0.24 ? Swatch.Seeds : Swatch.Grass, w, height, tint, a);
      if (roll() < 0.58) spray(Swatch.Grass, w * 0.74, height * 0.82, tint, a + 2.04);
      // Ribbon-like patches of one species along a bank or a trail.
      const patch = Math.sin(x * 0.93 + z * 0.83) + Math.sin(z * 0.51 - x * 0.43);
      if (patch > 0.7 || (path < 2.65 && roll() < 0.31)) {
        const species = Math.floor(4 + 1.29 * Math.sin(x * 0.46) + 1.55 * Math.cos(z * 0.67)) % 4;
        const size = height * 0.69 + 0.25;
        if (Math.sin(x * 71.86 + z * 53.42) > 0.994)
          flowers.push({ x, y: y + size * 0.79, z, phase: a, escape: 0, awayX: 0, awayZ: 0 });
        spray(Swatch.Daisy + species, size * 1.21, size, white, a + 0.66, 1.52);
        if (patch > 1.16) spray(Swatch.Daisy + species, size, size * 0.89, white, a + 2.09, 1.48);
      }
    }
  }
}

function materials(seed: number) {
  const atlas = botanicalAtlas();
  return {
    atlas,
    flight: makeFlight(seed),
    marsh: makeMarsh(seed),
    woods: leafMaterial(atlas, false),
    grass: leafMaterial(atlas, true),
    blades: bladeMaterial(),
  };
}
let shared: ReturnType<typeof materials> | undefined;
const meadows = new Map<T.Mesh, { blades: T.Mesh; flowers: Bloom[]; sites: MarshSite[] }>();

export function populateBotany(
  group: T.Group,
  seed: number,
  cx: number,
  cz: number,
  trailDistance: (x: number, z: number) => number,
  terrain: T.BufferGeometry,
) {
  shared ??= materials(seed);
  const woodland = new GroveMesh(),
    grasses = new GroveMesh(),
    tufts = new MeadowBlades();
  const salt = hash(seed + 46891, cx, cz) * 4294967296;
  let index = 0;
  forest(woodland, seed, cx, cz, () => hash(salt, index++, 0), trailDistance);
  index = 0;
  const flowers: Bloom[] = [];
  groundcover(grasses, tufts, flowers, cx, cz, () => hash(salt, index++, 1), terrain);
  const trees = woodland.finish(shared.woods, true);
  const meadow = grasses.finish(shared.grass, false);
  const blades = tufts.finish(shared.blades, meadow.geometry.boundingSphere!);
  group.add(trees, meadow, blades);
  meadows.set(meadow, { blades, flowers, sites: marshSites(seed, cx, cz, terrain) });
  group.userData.disposeBotany = () => {
    if (!meadows.delete(meadow)) return;
    if (shared?.flight.group.parent === group) group.remove(shared.flight.group);
    if (shared?.marsh.group.parent === group) group.remove(shared.marsh.group);
    group.remove(trees, meadow, blades);
    blades.geometry.dispose();
    meadow.geometry.dispose();
    trees.geometry.dispose();
    if (!meadows.size && shared) {
      shared.woods.dispose();
      shared.grass.dispose();
      shared.blades.dispose();
      shared.atlas.dispose();
      shared.flight.dispose();
      shared.marsh.dispose();
      shared = undefined;
    }
  };
}

export function updateBotany(
  time: number,
  player: T.Vector3,
  camera: T.Vector3,
  floodAt: (x: number, z: number) => number = () => -Infinity,
) {
  positionWind(time, player, camera);
  // A single moving flock can cross tiles as they stream in or out.
  if (shared) {
    if (!shared.flight.group.parent)
      meadows.keys().next().value?.parent?.add(shared.flight.group, shared.marsh.group);
    shared.flight.update(time, player, camera, meadows.values());
    shared.marsh.update(time, player, camera, meadows.values(), floodAt);
  }
  for (const [meadow, { blades }] of meadows) {
    const { center, radius } = meadow.geometry.boundingSphere!;
    const dx = center.x - camera.x,
      dz = center.z - camera.z;
    meadow.visible = dx * dx + dz * dz < (40 + radius) ** 2;
    blades.visible = dx * dx + dz * dz < (14 + radius) ** 2;
  }
}
