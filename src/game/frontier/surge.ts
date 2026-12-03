import { makeEntities } from './sites';
import { CHUNK_SIZE, WATER_LEVEL, elevation, hash, ridgesNear } from './terrain';
import type { District, HighGround, Point, Vec3 } from './terrain';

export type SurgePhase = 'warning' | 'closing' | 'crest' | 'ebb';
export type Refuge = Vec3 & { id: string; name: string; district: District };
export type FiledPaper = {
  wave: number;
  title: string;
  observation: string;
  station: string;
  points: number;
};
type FloodCircle = Point & { radius: number };
export interface SurgeSave {
  version: 1;
  home: Point;
  origin: Refuge;
  attempt: number;
  phase: SurgePhase;
  elapsed: number;
  ink: number;
  verified: boolean;
  /** -1 before transcription, then seconds spent writing at the dry desk. */
  rewrite: number;
  outcome: 'filed' | 'spilled' | 'late' | 'sheltered' | null;
  spills: number;
  survivals?: number;
  chorus?: number;
  receding?: { circle: FloodCircle; basin: FloodCircle; strength: number; waterLevel?: number };
  archive: FiledPaper[];
}

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const ABSENT_STAGE = -32;
const EYE_SHELTER = 0.48;
const SHORE_WIDTH = 15;

/** Both CPU exposure and the water shader sample this absolute surface. The eye offers a small head start. */
export function floodStageAt(x: number, z: number, level: number, eye: FloodCircle, basin: FloodCircle) {
  const inland = smooth(
    clamp((basin.radius + SHORE_WIDTH - Math.hypot(x - basin.x, z - basin.z)) / SHORE_WIDTH)
  );
  const shelter = 1 - smooth(clamp((Math.hypot(x - eye.x, z - eye.z) - eye.radius + 3) / 8));
  return mix(ABSENT_STAGE, Math.max(ABSENT_STAGE, level - EYE_SHELTER * shelter), inland);
}
export const FLOOD_STAGE_GLSL = `
float surgeFloodStage(vec2 p, float level, vec3 eye, vec3 basin) {
  float inland = smoothstep(0.0, ${SHORE_WIDTH.toFixed(1)}, basin.z + ${SHORE_WIDTH.toFixed(1)} - distance(p, basin.xy));
  float shelter = 1.0 - smoothstep(-3.0, 5.0, distance(p, eye.xy) - eye.z);
  return mix(${ABSENT_STAGE.toFixed(1)}, max(${ABSENT_STAGE.toFixed(1)}, level - ${EYE_SHELTER} * shelter), inland);
}`;
function wetness(depth: number) {
  return smooth(clamp((depth - 0.06) / 1.05));
}
const TRANSCRIBE = 1.35;
const phases: SurgePhase[] = ['warning', 'closing', 'crest', 'ebb'];
const districts: District[] = ['delta', 'exchange', 'compute'];
const deskNames = {
  delta: ['Spillway Reading Room', 'Reedbank Print Loft', 'The High Margin', 'Heron Proof House'],
  exchange: ['Proxy Register Loft', 'The Odd-Lot Library', 'Ballot Counting House', 'Dividend Bookroom'],
  compute: ['Nursery Permit Office', 'Cooling Pond Annex', 'Upper Gauge House', 'Return Loop Library'],
};
const firstDesks = [
  { x: 23, z: -13 },
  { x: -27, z: -24 },
  { x: 30, z: -38 },
];

/** Find level dry ground near the route. Keep signs, machinery, gantries and the resident paths clear. */
function surveyor(seed: number) {
  const chunks = new Map<string, ReturnType<typeof makeEntities>>();
  function find(preferred: Point, exclude?: Point): Vec3;
  function find(preferred: Point, exclude: Point, crestClearance: number): Vec3 | undefined;
  function find(preferred: Point, exclude?: Point, crestClearance?: number): Vec3 | undefined {
    let best: Vec3 | undefined;
    let bestQuality = -Infinity;
    const radii =
      crestClearance === undefined
        ? [0, 2.8, 5.5, 9, 14, 21, 32, 46, 65, 91, 125]
        : [0, 1.2, 2.3, 3.2, 4.1, 5.2, 6.4];
    for (const radius of radii) {
      const samples = radius ? 16 : 1;
      for (let i = 0; i < samples; i++) {
        const angle = (i * Math.PI * 2) / samples + radius * 0.133;
        const x = preferred.x + Math.cos(angle) * radius,
          z = preferred.z + Math.sin(angle) * radius;
        if (exclude && distance({ x, z }, exclude) < 6) continue;
        const y = elevation(seed, x, z);
        const heights = [
          y,
          elevation(seed, x + 1.4, z),
          elevation(seed, x - 1.4, z),
          elevation(seed, x, z + 1.4),
          elevation(seed, x, z - 1.4),
        ];
        const low = Math.min(...heights),
          relief = Math.max(...heights) - low;
        const cx = Math.floor(x / CHUNK_SIZE),
          cz = Math.floor(z / CHUNK_SIZE),
          key = cx + ',' + cz;
        if (!chunks.has(key)) chunks.set(key, makeEntities(seed, cx, cz));
        const blocked = chunks
          .get(key)!
          .some(
            (e) =>
              distance({ x, z }, e.pos) < (e.kind === 'landmark' ? 5.8 : e.kind === 'anchor' ? 3.3 : 3.15)
          );
        if (blocked) continue;
        const quality = low - relief * 2;
        if (quality > bestQuality) {
          bestQuality = quality;
          best = { x, y, z };
        }
        if (low >= (crestClearance ?? WATER_LEVEL + 0.67) && relief <= 1.12) return { x, y, z };
      }
    }
    if (crestClearance === undefined)
      return best ?? { ...preferred, y: elevation(seed, preferred.x, preferred.z) };
  }
  return find;
}

function fresh(seed: number, position: Point): SurgeSave {
  // Returning explorers may be kilometres out in their own seeded country.
  const home =
    Math.hypot(position.x, position.z) <= 15
      ? { x: 0, y: elevation(seed, 0, 0), z: 0 }
      : surveyor(seed)(position);
  return {
    version: 1,
    home: { x: home.x, z: home.z },
    origin: { ...home, name: 'Field Station', id: 'refuge:0', district: 'delta' },
    attempt: 1,
    phase: 'warning',
    elapsed: 0,
    ink: 0,
    verified: false,
    rewrite: -1,
    outcome: null,
    spills: 0,
    survivals: 0,
    archive: [],
  };
}

function validPoint(p: unknown): p is Point {
  if (!p || typeof p !== 'object') return false;
  const { x, z } = p as Point;
  return Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 1e7 && Math.abs(z) < 1e7;
}
const numberIn = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const shortText = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 400;

export function readSurge(value: unknown): SurgeSave | undefined {
  if (!value || typeof value !== 'object') return;
  const v = value as SurgeSave;
  if (
    v.version !== 1 ||
    !validPoint(v.home) ||
    !validPoint(v.origin) ||
    !Number.isFinite(v.origin.y) ||
    !shortText(v.origin.name) ||
    !shortText(v.origin.id) ||
    !districts.includes(v.origin.district) ||
    !Number.isSafeInteger(v.attempt) ||
    v.attempt < 1 ||
    !phases.includes(v.phase) ||
    !numberIn(v.elapsed, 0, 10000) ||
    !numberIn(v.ink, 0, 1) ||
    !numberIn(v.rewrite, -1, TRANSCRIBE) ||
    typeof v.verified !== 'boolean' ||
    ![null, 'filed', 'spilled', 'late', 'sheltered'].includes(v.outcome) ||
    !Number.isSafeInteger(v.spills) ||
    v.spills < 0 ||
    (v.survivals !== undefined && (!Number.isSafeInteger(v.survivals) || v.survivals < 0)) ||
    !Array.isArray(v.archive) ||
    (v.chorus !== undefined && !numberIn(v.chorus, 0, 12))
  )
    return;
  if (
    !v.archive.every(
      (n, i) =>
        n &&
        n.wave === i + 1 &&
        shortText(n.title) &&
        shortText(n.observation) &&
        shortText(n.station) &&
        Number.isInteger(n.points) &&
        numberIn(n.points, 1, 200)
    )
  )
    return;
  if (
    v.receding &&
    (![v.receding.circle, v.receding.basin].every((p) => validPoint(p) && numberIn(p.radius, 0, 10000)) ||
      !numberIn(v.receding.strength, 0, 1) ||
      (v.receding.waterLevel !== undefined && !numberIn(v.receding.waterLevel, -40, 40)))
  )
    return;
  return v;
}

/** A stale tab cannot unfile a signed paper, undo a rescue, or restart a nearly finished wave. */
export function mergeSurge(current: SurgeSave, previous: SurgeSave): SurgeSave {
  const sameRun = previous.archive.length === current.archive.length && previous.attempt === current.attempt;
  const diff =
    previous.archive.length - current.archive.length ||
    previous.attempt - current.attempt ||
    phases.indexOf(previous.phase) - phases.indexOf(current.phase);
  const priorWins = diff > 0 || (diff === 0 && previous.elapsed > current.elapsed + 0.001);
  let winner = priorWins ? previous : current;
  if (sameRun && previous.phase === 'ebb' && current.phase === 'ebb') {
    if (previous.outcome === 'sheltered' && current.outcome !== 'sheltered') winner = previous;
    else if (current.outcome === 'sheltered' && previous.outcome !== 'sheltered') winner = current;
  }
  const verified = current.verified || previous.verified,
    rewrite = Math.max(current.rewrite, previous.rewrite);
  const bothSheltered = previous.outcome === 'sheltered' && current.outcome === 'sheltered';
  if (
    sameRun &&
    (winner.phase !== 'ebb' || bothSheltered) &&
    (verified !== winner.verified || rewrite !== winner.rewrite)
  )
    winner = { ...winner, verified, rewrite };
  const survivals = Math.max(current.survivals ?? 0, previous.survivals ?? 0);
  if (survivals > (winner.survivals ?? 0)) winner = { ...winner, survivals };
  return winner;
}

function experiment(seed: number, wave: number, district: District) {
  const variant = wave <= 3 ? 0 : Math.floor(hash(seed + 403, wave, 0) * 4);
  if (district === 'delta') {
    const reading = 3 + variant;
    return {
      probe: 'detector' as const,
      instrument: 'Detector test stand',
      title: 'The detector still works',
      reading,
      control: 0,
      observation:
        variant === 0
          ? 'The marked sample gave three clicks. Closing the detector shutter gave none.'
          : 'The marked sample gave ' + reading + ' clicks. The closed shutter gave none.',
    };
  }
  if (district === 'exchange') {
    const reading = 10 + 2 * variant;
    return {
      probe: 'ballot' as const,
      instrument: 'Voting-scale test stand',
      title: 'A share of the vote',
      reading,
      control: 1,
      observation:
        'One founder share tipped the scale at ' +
        reading +
        ' votes. One newly listed public share registered a single vote.',
    };
  }
  const reading = 19 + variant,
    control = 24 + variant;
  return {
    probe: 'temperature' as const,
    instrument: 'Nursery return thermometers',
    title: 'The water that came back',
    reading,
    control,
    observation:
      'The nursery return read ' + reading + ' °C. The bypass at the same hour read ' + control + ' °C.',
  };
}

export class PaperSurge {
  state: SurgeSave;
  target!: Refuge;
  highGround!: HighGround;
  source!: Vec3 & { id: string; name: string };
  readonly targetRadius = 8;
  readonly circle = { x: 0, z: 0, radius: 0 };
  readonly basin = { x: 0, z: 0, radius: 0 };
  notebook!: ReturnType<typeof experiment> & { verified: boolean; written: boolean; writing: number };
  strength = 0;
  risk = 0;
  wadingSpeed = 1;
  waterLevel = ABSENT_STAGE;
  private span = 0;
  private points = 0;

  constructor(
    private readonly seed: number,
    private readonly player: Vec3,
    saved?: SurgeSave
  ) {
    this.state = saved ?? fresh(seed, player);
    this.plan();
  }

  get phase() {
    return this.state.phase;
  }
  get wave() {
    return this.state.archive.length + 1;
  }
  get archived() {
    return this.state.archive.length;
  }
  get archive(): readonly FiledPaper[] {
    return this.state.archive;
  }
  get score() {
    return this.points;
  }
  get spills() {
    return this.state.spills;
  }
  get ink() {
    return this.state.ink;
  }
  get crestLevel() {
    return this.highGround.crestLevel;
  }
  get survivals() {
    return this.state.survivals ?? 0;
  }
  get origin() {
    return this.state.origin;
  }
  get duration() {
    if (this.phase === 'warning') return this.wave === 1 ? 8 : 7;
    if (this.phase === 'closing') return 16 + this.span / 2.05;
    return this.phase === 'crest' ? 16 : 12;
  }
  get remaining() {
    return Math.max(0, this.duration - this.state.elapsed);
  }

  restore(saved: SurgeSave) {
    const replan =
      this.origin.id !== saved.origin.id ||
      this.wave !== saved.archive.length + 1 ||
      distance(this.origin, saved.origin) > 0.01;
    this.state = saved;
    this.state.origin.y = elevation(this.seed, this.origin.x, this.origin.z);
    this.points = saved.archive.reduce((sum, paper) => sum + paper.points, 0);
    if (replan) this.plan();
    else this.updateFront();
  }

  private plan() {
    const wave = this.wave,
      index = (wave - 1) % 3;
    const district = districts[index],
      find = surveyor(this.seed);
    this.points = this.state.archive.reduce((sum, paper) => sum + paper.points, 0);
    // Keep the signed station's historical coordinates and name when upgrading pre-ridge saves.
    this.state.origin.y = elevation(this.seed, this.origin.x, this.origin.z);
    const angle = hash(this.seed + 173, wave, 1) * Math.PI * 2,
      stride = 32 + 18 * hash(this.seed + 29, wave, 2);
    const preferred =
      wave <= 3
        ? { x: this.state.home.x + firstDesks[index].x, z: this.state.home.z + firstDesks[index].z }
        : { x: this.origin.x + Math.cos(angle) * stride, z: this.origin.z + Math.sin(angle) * stride };
    const routeCost = (r: HighGround) =>
      distance(preferred, r.summit) +
      Math.max(0, distance(this.origin, r.knoll) - distance(this.origin, r.summit)) * 0.23;
    // If an old survey installation occupies an entire upper terrace, send the expedition to the next ridge.
    let dry: Vec3 | undefined;
    const examined = new Set<string>();
    for (let range = 90; !dry; range += 56) {
      const available = ridgesNear(this.seed, preferred.x, preferred.z, range)
        .filter((r) => !examined.has(r.id) && distance(r.summit, this.origin) > 13)
        .sort((a, b) => routeCost(a) - routeCost(b));
      for (const ridge of available) {
        examined.add(ridge.id);
        dry = find(ridge.summit, this.origin, ridge.crestLevel + 0.4);
        if (dry) {
          this.highGround = ridge;
          break;
        }
      }
    }
    const names = deskNames[district];
    const choice = wave <= 3 ? 0 : 1 + Math.floor(hash(this.seed + 404, wave, 0) * (names.length - 1));
    this.target = { ...dry, id: 'refuge:' + wave, name: names[choice], district };
    this.span = distance(this.origin, dry);
    const preferredSource =
      wave === 1
        ? { x: this.state.home.x + 4.6, z: this.state.home.z - 5.1 }
        : { x: mix(this.origin.x, dry.x, 0.29), z: mix(this.origin.z, dry.z, 0.29) };
    const source = find(preferredSource, this.target);
    const trial = experiment(this.seed, wave, district);
    this.notebook = { ...trial, verified: this.state.verified, written: false, writing: 0 };
    this.source = { ...source, id: 'surge:source:' + wave, name: trial.instrument };
    this.updateFront();
  }

  private updateFront() {
    const t = clamp(this.state.elapsed / this.duration);
    const progress = this.phase === 'closing' ? smooth(t) : this.phase === 'crest' ? 1 : 0;
    const startR = Math.max(17, this.span * 0.78 + 3);
    const eye = this.phase === 'ebb' && this.state.outcome === 'filed' ? this.origin : this.target;
    const tail = this.phase === 'ebb' ? this.state.receding : undefined;
    this.basin.x = tail?.basin.x ?? mix(this.origin.x, this.target.x, 0.5);
    this.basin.z = tail?.basin.z ?? mix(this.origin.z, this.target.z, 0.5);
    this.basin.radius = tail?.basin.radius ?? Math.max(23, this.span / 2 + 9);
    if (this.phase === 'ebb') {
      this.circle.x = tail?.circle.x ?? eye.x;
      this.circle.z = tail?.circle.z ?? eye.z;
      this.circle.radius = mix(tail?.circle.radius ?? this.targetRadius, this.basin.radius + 15, t);
      this.strength = (tail?.strength ?? 0.78) * (1 - t);
      const lastLevel = tail?.waterLevel ?? this.crestLevel;
      const low = Math.min(WATER_LEVEL - 1.8, lastLevel);
      this.waterLevel =
        t <= 0.78 ? mix(lastLevel, low, smooth(t / 0.78)) : mix(low, ABSENT_STAGE, smooth((t - 0.78) / 0.22));
    } else {
      this.circle.x = mix(mix(this.origin.x, this.target.x, 0.24), this.target.x, progress);
      this.circle.z = mix(mix(this.origin.z, this.target.z, 0.24), this.target.z, progress);
      this.circle.radius = mix(startR, this.targetRadius, progress);
      this.strength =
        this.phase === 'warning' ? 0.42 + 0.18 * t : this.phase === 'closing' ? 0.6 + 0.4 * t : 1;
      const pass = this.highGround.saddle.y;
      this.waterLevel =
        this.phase === 'warning'
          ? mix(pass - 1.5, pass - 0.5, smooth(t))
          : this.phase === 'closing'
            ? mix(pass - 0.5, this.crestLevel, progress)
            : this.crestLevel;
    }
    this.notebook.verified = this.state.verified;
    this.notebook.writing = clamp(this.state.rewrite / TRANSCRIBE);
    this.notebook.written = this.state.rewrite >= TRANSCRIBE;
  }

  floodHeightAt(x: number, z: number) {
    return floodStageAt(x, z, this.waterLevel, this.circle, this.basin);
  }

  /** Ground-level inundation: a naturally high bank or an unrelated rock spur can also stay dry. */
  intensityAt(x: number, z: number) {
    return wetness(this.floodHeightAt(x, z) - elevation(this.seed, x, z));
  }

  /** Video actors can splash the notebook or wash off ink during a live flood. */
  addInk(amount: number) {
    if (this.phase !== 'ebb' && Number.isFinite(amount)) this.state.ink = clamp(this.ink + amount);
  }

  get awaitingDispatch() {
    return this.phase === 'ebb' && !(this.state.outcome === 'sheltered' && this.state.verified);
  }

  get near(): 'source' | 'desk' | 'dispatch' | null {
    const nearby = (spot: Vec3) => distance(this.player, spot) <= 2.6 && Math.abs(this.player.y - spot.y) < 3;
    if (this.awaitingDispatch) return nearby(this.origin) ? 'dispatch' : null;
    if (!this.state.verified && nearby(this.source)) return 'source';
    return nearby(this.target) ? 'desk' : null;
  }
  get action() {
    switch (this.near) {
      case 'source':
        return 'Measure and record the field trial';
      case 'dispatch':
        return this.state.outcome === 'filed' ? 'Take the next field notebook' : 'Retry the field survey';
      case 'desk':
        return !this.state.verified
          ? 'Check the missing field evidence'
          : this.notebook.written
            ? 'File the signed paper'
            : this.state.rewrite >= 0
              ? 'The author writes the methods…'
              : 'Give the author the field notebook';
      default:
        return '';
    }
  }

  interact(): string {
    const s = this.state;
    if (this.near === 'dispatch') {
      s.attempt++;
      s.phase = 'warning';
      s.elapsed = 0;
      s.ink = 0;
      s.verified = false;
      s.rewrite = -1;
      s.outcome = null;
      s.receding = undefined;
      this.updateFront();
      return 'Fresh notebook. Take the measurement at the ' + this.source.name.toLowerCase() + '.';
    }
    if (this.near === 'source') {
      s.verified = true;
      this.updateFront();
      return this.notebook.observation + ' Carry the notebook to ' + this.target.name + '.';
    }
    if (this.near !== 'desk') return '';
    if (!s.verified)
      return (
        'The sluice accepted a thousand fluent drafts. The reviewer has room for one experiment. Bring the measurement from the ' +
        this.source.name.toLowerCase() +
        '.'
      );
    if (!this.notebook.written) {
      s.rewrite = Math.max(0, s.rewrite);
      this.updateFront();
      return 'The scientist checks the original reading and writes the methods in their own words. Stay at the desk to collect the signed paper.';
    }
    const points =
      100 + Math.round((1 - s.ink) * 20) + (this.phase === 'warning' || this.phase === 'closing' ? 10 : 0);
    const paper = {
      wave: this.wave,
      title: this.notebook.title,
      observation: this.notebook.observation,
      station: this.target.name,
      points,
    };
    s.archive.push(paper);
    s.origin = this.target;
    this.ebb('filed');
    this.plan();
    return (
      'Filed at ' +
      paper.station +
      ' · +' +
      points +
      '. A reviewer found the real experiment. The next survey is ready when you are.'
    );
  }

  private ebb(outcome: Exclude<SurgeSave['outcome'], null>) {
    const s = this.state;
    s.receding = {
      circle: { ...this.circle },
      basin: { ...this.basin },
      strength: this.strength,
      waterLevel: this.waterLevel,
    };
    s.phase = 'ebb';
    s.elapsed = 0;
    s.outcome = outcome;
    if (outcome !== 'sheltered') {
      s.verified = false;
      s.rewrite = -1;
    }
    if (outcome === 'spilled') s.spills++;
    if (outcome === 'sheltered') s.survivals = this.survivals + 1;
    s.ink = 0;
    this.risk = 0;
    this.updateFront();
  }

  /** A rhythm call or an open menu advances neither this clock nor the player's exposure. */
  step(dt: number, shielded = false): 'spill' | 'late' | 'sheltered' | 'closing' | 'crest' | null {
    const s = this.state;
    s.elapsed = Math.min(this.duration, s.elapsed + dt);
    this.updateFront();
    if (s.rewrite >= 0 && s.rewrite < TRANSCRIBE && this.near === 'desk') {
      s.rewrite = Math.min(TRANSCRIBE, s.rewrite + dt);
      this.updateFront();
    }
    const stage = this.floodHeightAt(this.player.x, this.player.z),
      depth = stage - this.player.y;
    this.wadingSpeed = 1 - 0.85 * smooth(clamp((depth - 0.18) / 1.65));
    if (this.phase === 'ebb') return null;
    this.risk = wetness(depth);
    const soak = this.risk * (0.115 + 0.09 * smooth(clamp((depth - 0.8) / 1.8)));
    if (s.ink < 1) this.addInk(dt * (shielded ? -0.09 : this.risk > 0 ? soak : -0.105));
    if (s.ink >= 1) {
      this.ebb('spilled');
      return 'spill';
    }
    if (this.remaining > 0) return null;
    if (this.phase === 'crest') {
      // At the watershed rim a natural bench can clear the local high-water mark before the valley below it.
      const inFloodedDistrict =
        distance(this.player, this.basin) < this.basin.radius + SHORE_WIDTH * 0.65 &&
        stage > WATER_LEVEL + 0.16;
      const sheltered =
        inFloodedDistrict &&
        this.player.y > stage + 0.06 &&
        elevation(this.seed, this.player.x, this.player.z) > stage + 0.06;
      this.ebb(sheltered ? 'sheltered' : 'late');
      return sheltered ? 'sheltered' : 'late';
    }
    s.phase = this.phase === 'warning' ? 'closing' : 'crest';
    s.elapsed = 0;
    this.updateFront();
    return s.phase;
  }
}
