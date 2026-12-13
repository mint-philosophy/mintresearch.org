import { elevation, WATER_LEVEL, type Vec3 } from './terrain';
import type { Player } from './types';
import type { PaperSurge } from './surge';

export type DashSave = { wave: number; bank: number; awards: number[] };
export type GoldPaper = Vec3 & { id: number; airborne: boolean };

const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const total = (s: DashSave) => s.awards.reduce((a, b) => a + b, s.bank);
const gravity = 17;
export const SPRING_TIME = 1.42;

// Keep only the current route, plus the score carried over from earlier
// surveys. Reopening a notebook or retrying a spill cannot farm its pages.
export function readDash(value?: DashSave) {
  if (
    !value ||
    !Number.isSafeInteger(value.wave) ||
    value.wave < 1 ||
    !Number.isSafeInteger(value.bank) ||
    value.bank < 0 ||
    !Array.isArray(value.awards) ||
    value.awards.length > 64 ||
    !value.awards.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
    return;
  return value;
}
export function mergeDash(a: DashSave, b: DashSave) {
  if (a.wave !== b.wave) return a.wave > b.wave ? a : b;
  const awards = Array.from({ length: Math.max(a.awards.length, b.awards.length) }, (_, i) =>
    Math.max(a.awards[i] || 0, b.awards[i] || 0)
  );
  return { wave: a.wave, bank: Math.max(a.bank, b.bank), awards };
}

export class DashTrail {
  pages: GoldPaper[] = [];
  combo = 0;
  points = 0;
  flash = 0;
  shield = 0;
  cue = '';
  onPad = false;
  pad: Vec3 | null = null;
  flight = 0;
  private landing: Vec3 | null = null;
  private timer = 0;
  private leg = '';
  private latest = 0;
  saved: DashSave;
  get score() {
    return total(this.saved) + this.surge.score;
  }
  constructor(
    private seed: number,
    private surge: PaperSurge,
    saved?: DashSave
  ) {
    this.saved = saved ?? { wave: surge.wave, bank: 0, awards: [] };
    this.latest = surge.score;
    this.plan();
  }

  private plan() {
    const s = this.surge;
    const leg = [s.wave, s.state.attempt, s.awaitingDispatch, s.notebook.verified].join('/');
    if (this.leg === leg) return;
    this.leg = leg;
    this.pages = [];
    this.pad = null;
    this.landing = null;
    this.onPad = false;
    this.flight = 0;
    if (this.saved.wave !== s.wave) this.saved = { wave: s.wave, bank: total(this.saved), awards: [] };
    if (s.awaitingDispatch) {
      this.shield = this.combo = this.timer = 0;
      return;
    }
    const run = (a: Vec3, b: Vec3, first: number) => {
      const n = Math.min(24, Math.round(flat(a, b) / 1.72) - 1);
      for (let i = 0; i < n; i++) {
        const t = (i + 1) / (n + 1),
          dx = b.x - a.x,
          dz = b.z - a.z;
        // Sweep to the side of Minty's silhouette in the chase camera.
        const bend = ((first === 0 ? 1.22 : 0.58) * Math.sin(Math.PI * t)) / flat(a, b);
        const x = a.x + dx * t - dz * bend,
          z = a.z + dz * t + dx * bend;
        const y = Math.max(WATER_LEVEL, elevation(this.seed, x, z)) + 1.03 + 0.25 * Math.sin(t * Math.PI);
        this.pages.push({ x, y, z, id: first + i, airborne: false });
      }
    };
    if (!s.notebook.verified) {
      run(s.origin, s.source, 0);
      return;
    }
    const { knoll, summit } = s.highGround;
    run(s.source, knoll, 24);
    this.pad = knoll;
    // Launch towards the upper shoulder. The usual line crossing remains
    // available, and the last stretch to the desk is on foot.
    const x = knoll.x + 0.81 * (summit.x - knoll.x),
      z = knoll.z + 0.81 * (summit.z - knoll.z);
    this.landing = { x, z, y: elevation(this.seed, x, z) };
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      this.pages.push({
        x: knoll.x + (x - knoll.x) * t,
        z: knoll.z + (z - knoll.z) * t,
        y: knoll.y + (this.landing.y - knoll.y) * t + 0.5 * gravity * SPRING_TIME ** 2 * t * (1 - t) + 0.8,
        id: 47 + i,
        airborne: true,
      });
    }
  }

  launch(p: Player) {
    const end = this.landing;
    if (!this.onPad || !this.pad || !end || flat(p, this.pad) > 1.55 || !p.grounded) return false;
    p.vx = (end.x - p.x) / SPRING_TIME;
    p.vz = (end.z - p.z) / SPRING_TIME;
    p.vy = (end.y - p.y) / SPRING_TIME + 0.5 * gravity * SPRING_TIME;
    p.grounded = this.onPad = false;
    this.flight = SPRING_TIME;
    this.bonus(0, 'Spring jump!');
    return true;
  }

  private bonus(points: number, cue: string) {
    this.flash = 0.8;
    this.points = points;
    this.cue = cue;
  }

  step(p: Player, dt: number) {
    this.plan();
    this.flash = Math.max(0, this.flash - dt);
    this.flight = Math.max(0, this.flight - dt);
    this.timer = Math.max(0, this.timer - dt);
    if (!this.timer) this.combo = 0;
    this.shield = Math.max(0, this.shield - dt);
    this.onPad = !!this.pad && p.grounded && flat(p, this.pad) < 1.52 && Math.abs(p.y - this.pad.y) < 1;
    if (this.surge.score > this.latest) this.bonus(this.surge.score - this.latest, 'Filed!');
    this.latest = this.surge.score;
    for (const page of this.pages) {
      if (
        this.saved.awards[page.id] ||
        flat(page, p) > (page.airborne ? 1.45 : 1.32) ||
        Math.abs(page.y - p.y - 0.78) > 1.28 ||
        (page.airborne && p.grounded)
      )
        continue;
      this.combo++;
      this.timer = 2.2;
      const points = (page.airborne ? 10 : 5) * Math.min(5, this.combo);
      while (this.saved.awards.length <= page.id) this.saved.awards.push(0);
      this.saved.awards[page.id] = points;
      const protect = this.combo % 3 === 0;
      if (protect) this.shield = 2.4;
      this.bonus(points, protect ? 'Ink shield!' : page.airborne ? 'Air catch!' : '');
    }
  }
}
