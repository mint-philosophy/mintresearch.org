import { CHUNK_SIZE, STARTER_SITES, WATER_LEVEL, elevation, hash, ridgesNear } from './terrain';
import { EXHIBITS } from './encounters';
import type { District, FrontierEntity, Species } from './types';

export const RESEARCH: Record<
  District,
  {
    place: string;
    machine: string;
    cargo: string;
    cargoType: string;
    species: Species;
    name: string;
    signs: [string, string];
    clues: [string, string];
    fix: string;
    note: string;
    friend: string;
    beats: number[];
    pitches: number[];
  }
> = {
  delta: {
    place: 'Slop Delta',
    machine: 'Manuscript sluice',
    cargo: 'Bale of machine-written papers',
    cargoType: 'manuscript-bale',
    species: 'reedskipper',
    name: 'Reedskipper',
    signs: ['Three-toed prints', 'Bent reed stems'],
    clues: [
      'Three fine toes cross the same abstract forty times. The bird has left for the reeds.',
      'The stems bend in pairs. Above them a reedskipper answers the water with two whistles and a chirrup.',
    ],
    fix: 'The manuscript bale comes free. A side channel carries the paper pulp away from the nesting bed.',
    note: 'The night shift printed a million manuscripts. The journal had two reviewers. Under the last wet abstract was an observation with three toes.',
    friend:
      'The reedskipper spreads its long toes over soft mud. Follow the prints in pairs to find ground that will hold.',
    beats: [0.65, 1.32, 1.68],
    pitches: [620, 785, 910],
  },
  exchange: {
    place: 'Float Exchange',
    machine: 'Founders’ voting bell',
    cargo: 'Founder-vote counterweight',
    cargoType: 'vote-weight',
    species: 'tickerjay',
    name: 'Ticker Jay',
    signs: ['Striped blue feather', 'Scratches on the bell post'],
    clues: [
      'This blue feather vibrates whenever the exchange bell sounds. Somebody is learning its call.',
      'Two little claw marks sit on the quiet side of the bell. The jay has slipped a third note into its impression.',
    ],
    fix: 'The founder votes hold the bell still. Trading continues, and the marsh can finally hear its own birds.',
    note: 'At the IPO the public bought a mountain of shares. The founder kept one brass weight. Minty tried both on the bell scale. Only the brass moved it.',
    friend:
      'A ticker jay can copy the opening bell, but adds a low last note when calling its mate. Listen for the difference.',
    beats: [0.65, 1.1, 1.85],
    pitches: [784, 784, 523],
  },
  compute: {
    place: 'Depreciation Works',
    machine: 'Cooling-water permit valve',
    cargo: 'Spare cooling manifold',
    cargoType: 'coolant-cell',
    species: 'coilback',
    name: 'Coilback Newt',
    signs: ['A damp tail furrow', 'Spirals beside a warm pipe'],
    clues: [
      'A thin tail has drawn an S through the wet dust. The furrow leads toward the return pipe.',
      'A newt has curled against the dripping fitting. Its throat pulses in a slow pair followed by a quick pair.',
    ],
    fix: 'The permit valve opens to the nursery. A newt gets a cool pool before the racks finish depreciating.',
    note: 'The prospectus here budgets for trillions of dollars in sales. A replacement washer costs six cents. Minty found one in the manifold and got the newt pool running before the next chip write-off.',
    friend:
      'Coilbacks curl around cold pipes to keep their skin damp. Their throats make a muted click that carries along the water.',
    beats: [0.65, 1.33, 1.99, 2.31],
    pitches: [370, 440, 370, 494],
  },
};

const OUTPOST_NAMES: Record<District, string[]> = {
  delta: [
    'Carbon Copy Reach',
    'Silt Archive',
    'Footnote Fen',
    'Margin Marsh',
    'Duplicate Cut',
    'Reed Ledger',
  ],
  exchange: [
    'Split Share Bluff',
    'Closing Bell Grove',
    'Quiet Auction',
    'Settlement Hollow',
    'Proxy Ridge',
    'Float Landing',
  ],
  compute: [
    'North Spillway',
    'Copper Cooling Cut',
    'Residual Pool',
    'Winding Plant',
    'Return Flow',
    'Amortisation Spring',
  ],
};
export interface Outpost {
  id: string;
  district: District;
  x: number;
  z: number;
  phase: number;
}
const SPACING = CHUNK_SIZE * 3;
export function outpost(seed: number, sx: number, sz: number): Outpost | null {
  let x = (sx + 0.18 + 0.65 * hash(seed + 50, sx, sz)) * SPACING;
  let z = (sz + 0.18 + 0.65 * hash(seed + 51, sx, sz)) * SPACING;
  // Compute the location before visibility testing so a site never changes when approached from another side.
  for (let trial = 1; trial <= 4 && elevation(seed, x, z) < WATER_LEVEL + 0.8; trial++) {
    x = (sx + 0.18 + 0.65 * hash(seed + 50 + trial * 17, sx, sz)) * SPACING;
    z = (sz + 0.18 + 0.65 * hash(seed + 51 + trial * 17, sx, sz)) * SPACING;
  }
  if (Math.hypot(x, z) < 62) return null;
  const district = (['delta', 'exchange', 'compute'] as const)[Math.floor(hash(seed + 68, sx, sz) * 3)];
  return { id: 'outpost:' + sx + ',' + sz, district, x, z, phase: hash(seed + 84, sx, sz) * Math.PI * 2 };
}
function coordinates(id: string) {
  return id.startsWith('outpost:') ? id.slice('outpost:'.length).split(',').map(Number) : null;
}
export function siteName(seed: number, id: string, district: District) {
  const xy = coordinates(id);
  if (!xy) return RESEARCH[district].place;
  const names = OUTPOST_NAMES[district];
  return names[Math.floor(hash(seed + 184, xy[0], xy[1]) * names.length)];
}
export function localCall(seed: number, id: string, district: District) {
  const xy = coordinates(id),
    r = RESEARCH[district];
  if (!xy) return { beats: r.beats, pitches: r.pitches };
  const tempo = 0.87 + hash(seed + 7, xy[0], xy[1]) * 0.27;
  const register = Math.pow(2, (Math.floor(hash(seed + 18, xy[0], xy[1]) * 7) - 3) / 12);
  return {
    beats: r.beats.map((t) => 0.65 + (t - 0.65) * tempo),
    pitches: r.pitches.map((f) => Math.round(f * register)),
  };
}

export function nextLead(
  seed: number,
  x: number,
  z: number,
  known: Record<string, unknown>,
  preferred: District
): Outpost | null {
  let best: Outpost | null = null,
    score = Infinity;
  const cx = Math.floor(x / SPACING),
    cz = Math.floor(z / SPACING);
  // Friends know the local watercourses and mast line. They will never point to an invented map marker.
  for (let ix = cx - 3; ix <= cx + 3; ix++)
    for (let iz = cz - 3; iz <= cz + 3; iz++) {
      const site = outpost(seed, ix, iz);
      if (!site || known[site.id]) continue;
      const travel = Math.hypot(site.x - x, site.z - z) * (site.district === preferred ? 0.75 : 1);
      if (travel < score) {
        best = site;
        score = travel;
      }
    }
  return best;
}

export function makeEntities(seed: number, cx: number, cz: number): FrontierEntity[] {
  const result: FrontierEntity[] = [];
  const inRange = (x: number, z: number) =>
    Math.abs(Math.floor(x / CHUNK_SIZE) - cx) <= 2 && Math.abs(Math.floor(z / CHUNK_SIZE) - cz) <= 2;
  const sites: Outpost[] = STARTER_SITES.map((s) => ({ ...s, id: s.district, phase: 0 }));
  const sectorX = Math.floor(cx / 3),
    sectorZ = Math.floor(cz / 3);
  for (let sx = sectorX - 2; sx <= sectorX + 2; sx++) {
    for (let sz = sectorZ - 2; sz <= sectorZ + 2; sz++) {
      const candidate = outpost(seed, sx, sz);
      if (candidate) sites.push(candidate);
    }
  }
  function add(
    id: string,
    kind: FrontierEntity['kind'],
    variant: string,
    label: string,
    x: number,
    z: number,
    phase: number,
    lift = 0,
    siteId?: string,
    district?: District
  ) {
    result.push({
      id,
      kind,
      variant,
      label,
      pos: { x, y: elevation(seed, x, z) + lift, z },
      phase,
      state: 'idle',
      heading: phase,
      siteId,
      district,
      species: district ? RESEARCH[district].species : undefined,
    });
  }
  if (inRange(0, 0)) {
    add('station', 'landmark', 'station', 'Field Station', -3.9, 2.2, 0);
    add('station:hook', 'anchor', 'mast', 'Field station line ring', -0.6, -4.9, 0.9, 6.2);
    add('station:crossing', 'anchor', 'mast', 'Spillway crossing ring', 12.7, -6, 2.4, 10.2);
  }
  for (const exhibit of EXHIBITS) {
    if (inRange(exhibit.x, exhibit.z))
      add('side:' + exhibit.kind, 'landmark', exhibit.kind, exhibit.label, exhibit.x, exhibit.z, 0);
  }
  // An overhead anchor per chunk makes a grapple useful in the country between stations too.
  for (let ix = cx - 2; ix <= cx + 2; ix++)
    for (let iz = cz - 2; iz <= cz + 2; iz++) {
      const x = (ix + 0.18 + hash(seed + 2, ix, iz) * 0.62) * CHUNK_SIZE;
      const z = (iz + 0.18 + hash(seed + 3, ix, iz) * 0.62) * CHUNK_SIZE;
      if (Math.hypot(x, z) < 9) continue;
      // Every puzzle supplies its own gantry. Keep random trunks off its load path and animal signs.
      if (
        sites.some((s) => Math.hypot(x - s.x, z - s.z) < 9) ||
        EXHIBITS.some((e) => Math.hypot(x - e.x, z - e.z) < 4.5) ||
        // The summit already has a rescue jib. Keep random mast feet out of
        // the flight corridor, including the approach to the landing desk.
        ridgesNear(seed, x, z, 13).some(({ knoll, summit }) => {
          const dx = summit.x - knoll.x,
            dz = summit.z - knoll.z;
          const t = Math.min(1, Math.max(0, ((x - knoll.x) * dx + (z - knoll.z) * dz) / (dx * dx + dz * dz)));
          return Math.hypot(x - knoll.x - dx * t, z - knoll.z - dz * t) < 3.7;
        })
      )
        continue;
      const r = hash(seed + 103, ix, iz);
      add(
        'ring:' + ix + ',' + iz,
        'anchor',
        r > 0.62 ? 'mast' : 'bough',
        r > 0.62 ? 'Survey mast ring' : 'Canopy line ring',
        x,
        z,
        r * Math.PI * 2,
        5.8 + r * 3.8
      );
    }
  function site(siteId: string, district: District, x: number, z: number, phase: number, first = false) {
    if (!inRange(x, z)) return;
    const r = RESEARCH[district],
      a = phase,
      c = Math.cos(a),
      s = Math.sin(a);
    function part(
      kind: FrontierEntity['kind'],
      suffix: string,
      variant: string,
      name: string,
      dx: number,
      dz: number,
      lift = 0
    ) {
      add(
        siteId + ':' + suffix,
        kind,
        variant,
        name,
        x + c * dx + s * dz,
        z + c * dz - s * dx,
        a,
        lift,
        siteId,
        district
      );
    }
    part('landmark', 'device', district, r.machine, 0, 0);
    const cargoX = district === 'delta' ? 0.8 : district === 'exchange' ? 5.2 : -6;
    part('cargo', 'cargo', r.cargoType, r.cargo, cargoX, district === 'delta' ? 0.45 : 2.2);
    part('track', 'track0', 'trailhead', r.signs[0], first ? -4.25 : -3, first ? 10.8 : 5.4);
    part('track', 'track1', 'trail', r.signs[1], -3.9, -3.15);
    part('creature', 'resident', r.species, r.name, -5.2, -5.6);
    part('anchor', 'hook', 'mast', 'Survey gantry ring', -4, -1.7, 7.4);
  }
  for (const q of sites) site(q.id, q.district, q.x, q.z, q.phase, q.id === 'delta');
  return result;
}
