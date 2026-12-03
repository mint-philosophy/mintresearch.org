import { hash, WATER_LEVEL } from './terrain';
import type { Point, Vec3 } from './terrain';

export type MobKind = 'claudia' | 'clawd' | 'shoggoth';
export type MobMode =
  | 'wander'
  | 'sing'
  | 'guide'
  | 'scavenge'
  | 'follow'
  | 'flee'
  | 'stalk'
  | 'coil'
  | 'pulse'
  | 'rest';

export interface MobActor {
  id: string;
  kind: MobKind;
  label: string;
  pos: Vec3;
  heading: number;
  mode: MobMode;
  phase: number;
  /** Travel speed in metres per second, used for footwork. */
  pace: number;
  /** Progress of the current cue, from 0 to 1. */
  meter: number;
}

interface Resident extends MobActor {
  home: Point;
  age: number;
  cooldown: number;
  companion: number;
  hasSplashed: boolean;
  small: boolean;
}

export interface MobContext {
  player: Vec3;
  refuge: Point | null;
  heightAt(x: number, z: number): number;
  urgent: boolean;
  interact?: boolean;
  targetId?: string;
  hasLineOfSight?(from: Vec3, to: Vec3): boolean;
}

export type MobEvent =
  | { kind: 'chorus'; seconds: number; text: string }
  | { kind: 'clean'; amount: number; text: string }
  | { kind: 'splash'; amount: number; dx: number; dz: number; text: string };

// These are the production sources for the characters. The behaviors and all three sculptures are original.
export const MOB_SOURCES = [
  { title: 'Claudia’s character sheet', url: 'https://claudia.gallery/claudia/' },
  { title: 'Claudia on the Escape Velocity set', url: 'https://claudia.gallery/escape-velocity/' },
  { title: 'Clawd in John Heibel’s I’m Upping My P(doom)', url: 'https://github.com/JohnHeibel/PDoomVideo' },
  {
    title: 'The shoggoth and its mask in the p(doom) treatment',
    url: 'https://github.com/mexicat/pdoom-video/blob/main/docs/TREATMENT.md',
  },
] as const;

const LABELS = { claudia: 'Claudia', clawd: 'Clawd', shoggoth: 'Masked Shoggoth' } as const;
const CELL = 52;
const REACH = 2.85;
const CUE_TIME = 1.45;
const WASH_TIME = 0.95;
const WASH_RADIUS = 5.2;
const TAU = Math.PI * 2;
const flat = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z);
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

function enter(m: Resident, mode: MobMode) {
  if (m.mode === mode) return;
  m.mode = mode;
  m.age = 0;
  m.meter = 0;
}

function face(m: Resident, target: Point, dt: number) {
  const angle = Math.atan2(target.x - m.pos.x, target.z - m.pos.z);
  const difference = Math.atan2(Math.sin(angle - m.heading), Math.cos(angle - m.heading));
  m.heading += difference * Math.min(1, dt * 7);
}

function move(m: Resident, target: Point, speed: number, dt: number, ctx: MobContext, stop = 0.12) {
  const distance = flat(m.pos, target);
  if (distance <= stop) return;
  const step = Math.min(speed * dt, distance - stop);
  const dx = (target.x - m.pos.x) / distance;
  const dz = (target.z - m.pos.z) / distance;
  // Check a short stride ahead. A detour on either shoulder keeps a herd out of steep banks and solid props.
  for (const angle of [0, 0.84, -0.84, 1.48, -1.48]) {
    const x = dx * Math.cos(angle) - dz * Math.sin(angle);
    const z = dz * Math.cos(angle) + dx * Math.sin(angle);
    const ahead = { x: m.pos.x + x * 0.48, z: m.pos.z + z * 0.48 };
    const ground = ctx.heightAt(ahead.x, ahead.z);
    if (m.kind !== 'shoggoth' && (ground < WATER_LEVEL - 0.15 || ground > m.pos.y + 0.6)) continue;
    if (
      ctx.hasLineOfSight &&
      !ctx.hasLineOfSight(
        { x: m.pos.x, y: m.pos.y + 0.54, z: m.pos.z },
        { x: ahead.x, y: ground + 0.54, z: ahead.z }
      )
    )
      continue;
    m.pos.x += x * step;
    m.pos.z += z * step;
    m.pace = Math.max(m.pace, speed);
    face(m, ahead, dt);
    return;
  }
}

function patrol(m: Resident, time: number, radius: number, dt: number, ctx: MobContext, speed = 0.72) {
  const a = time * 0.18 + m.phase;
  move(m, { x: m.home.x + Math.sin(a) * radius, z: m.home.z + Math.cos(a * 0.81) * radius }, speed, dt, ctx);
}

function seesPlayer(m: Resident, ctx: MobContext) {
  if (!ctx.hasLineOfSight) return true;
  return ctx.hasLineOfSight(
    { x: m.pos.x, y: m.pos.y + 0.7, z: m.pos.z },
    { x: ctx.player.x, y: ctx.player.y + 0.7, z: ctx.player.z }
  );
}

export class MobWorld {
  readonly actors: MobActor[] = [];
  focus: MobActor | null = null;
  prompt = '';
  warning = '';
  private readonly residents = new Map<string, Resident>();
  private sector = '';
  private time = 0;
  private washCooldown = 0;
  private readonly helpCooldown = { claudia: 0, clawd: 0 };

  constructor(private readonly seed: number) {}

  private stream(ctx: MobContext) {
    const px = Math.round(ctx.player.x / (CELL / 2)),
      pz = Math.round(ctx.player.z / (CELL / 2));
    const sector = px + ',' + pz;
    if (this.sector === sector) return;
    this.sector = sector;
    const center = { x: (px * CELL) / 2, z: (pz * CELL) / 2 };
    const keep = new Set<string>();
    const spawn = (key: string, kind: MobKind, x: number, z: number, phase: number, small = false) => {
      const id = 'mob:' + key;
      if (flat({ x, z }, center) > 56 && !this.residents.has(id)) return;
      const old = this.residents.get(id);
      if (old && flat(old.pos, ctx.player) > 75 && flat(old.home, center) > 60) return;
      keep.add(id);
      if (old) return;
      this.residents.set(id, {
        id,
        kind,
        label: LABELS[kind],
        home: { x, z },
        pos: { x, y: ctx.heightAt(x, z), z },
        phase,
        heading: 0.25,
        mode: 'wander',
        meter: 0,
        pace: 0,
        age: 0,
        cooldown: 0,
        companion: 0,
        hasSplashed: false,
        small,
      });
    };
    // All three silhouettes can be discovered on the first clearing. The mask waits clear of the starter clue.
    if (flat(center, { x: 0, z: 0 }) < 100) {
      spawn('stage', 'claudia', -3.15, -5.1, 1.6);
      spawn('crew', 'clawd', 4.1, 0.85, 2.3);
      spawn('crew-2', 'clawd', 5.45, 0.3, 3.4, true);
      spawn('spill', 'shoggoth', 12.8, -13.6, 0.4);
    }
    const sx = Math.round(ctx.player.x / CELL),
      sz = Math.round(ctx.player.z / CELL);
    for (let i = sx - 2; i <= sx + 2; i++)
      for (let j = sz - 2; j <= sz + 2; j++) {
        if (i === 0 && j === 0) continue;
        const key = i + ',' + j,
          phase = hash(this.seed + 49, i, j) * TAU;
        let x = (i + (hash(this.seed + 453, i, j) - 0.5) * 0.48) * CELL;
        let z = (j + (hash(this.seed + 781, i, j) - 0.5) * 0.48) * CELL;
        const type = hash(this.seed + 96, i, j);
        const kind: MobKind = type < 0.32 ? 'claudia' : type < 0.66 ? 'clawd' : 'shoggoth';
        if (kind !== 'shoggoth' && ctx.heightAt(x, z) < WATER_LEVEL + 0.25) {
          for (const [dx, dz] of [
            [4, 0],
            [-5, 0],
            [6, 5],
            [-8, -3],
          ]) {
            if (ctx.heightAt(x + dx, z + dz) > WATER_LEVEL + 0.25) {
              x += dx;
              z += dz;
              break;
            }
          }
        }
        spawn(key, kind, x, z, phase);
        if (kind === 'clawd') spawn(key + '-2', kind, x + 1.35, z - 0.85, phase + 2.6, true);
      }
    for (const [id, resident] of this.residents)
      if (!keep.has(id) && !(resident.companion > 0 && flat(resident.pos, ctx.player) < 35))
        this.residents.delete(id);
    this.actors.splice(0, this.actors.length, ...this.residents.values());
  }

  private singer(m: Resident, distance: number, dt: number, ctx: MobContext) {
    if (m.companion > 0 && ctx.refuge) {
      enter(m, 'guide');
      // Guide at walking speed, checking back at the edge of earshot.
      if (distance > 7.3) move(m, ctx.player, 2.8, dt, ctx, 4.2);
      else if (flat(m.pos, ctx.refuge) > 1.1) move(m, ctx.refuge, 3.3, dt, ctx, 1.1);
      else face(m, ctx.player, dt);
      m.meter = m.companion / 12;
    } else if (distance < (ctx.urgent ? 12 : 6.8) && seesPlayer(m, ctx)) {
      enter(m, 'sing');
      face(m, ctx.player, dt);
      m.meter = (this.time * 1.55 + m.phase) % 1;
    } else {
      enter(m, 'wander');
      patrol(m, this.time, 1.1, dt, ctx);
    }
  }

  private crab(m: Resident, distance: number, dt: number, ctx: MobContext) {
    const mask = this.actors.find(
      (a) => a.kind === 'shoggoth' && (a.mode === 'coil' || a.mode === 'pulse') && flat(a.pos, m.pos) < 7
    );
    if (mask) {
      enter(m, 'flee');
      move(m, { x: 2 * m.pos.x - mask.pos.x, z: 2 * m.pos.z - mask.pos.z }, 3.1, dt, ctx);
    } else if (m.companion > 0) {
      enter(m, 'follow');
      move(m, ctx.player, distance > 7 ? 4.3 : 2.8, dt, ctx, m.small ? 2.15 : 1.5);
      if (distance < 3) face(m, ctx.player, dt);
    } else if (distance < 4 && seesPlayer(m, ctx)) {
      enter(m, 'scavenge');
      face(m, ctx.player, dt);
      m.meter = (this.time * 0.74 + m.phase) % 1;
    } else {
      enter(m, 'wander');
      const leader = m.small && this.residents.get(m.id === 'mob:crew-2' ? 'mob:crew' : m.id.slice(0, -2));
      if (leader) move(m, { x: leader.pos.x + 0.8, z: leader.pos.z - 0.65 }, 1.35, dt, ctx, 0.52);
      else patrol(m, this.time, 1.65, dt, ctx, 0.9);
    }
  }

  private shoggoth(m: Resident, distance: number, dt: number, ctx: MobContext, events: MobEvent[]) {
    if (m.mode === 'pulse') {
      const previous = m.meter * WASH_RADIUS;
      m.meter = Math.min(1, m.age / WASH_TIME);
      const edge = m.meter * WASH_RADIUS;
      // The spray travels outwards. A jump, an obstacle or a dash beyond its radius all work.
      // Resolve contact on the leading edge once. Landing behind a ring that Minty cleared is safe.
      if (!m.hasSplashed && distance >= previous - 0.22 && distance <= edge + 0.22) {
        m.hasSplashed = true;
        if (
          this.washCooldown <= 0 &&
          ctx.player.y < ctx.heightAt(ctx.player.x, ctx.player.z) + 0.48 &&
          seesPlayer(m, ctx)
        ) {
          this.washCooldown = 2.8;
          const direction = Math.atan2(ctx.player.x - m.pos.x, ctx.player.z - m.pos.z);
          events.push({
            kind: 'splash',
            amount: 0.17,
            dx: Math.sin(direction) * 4.1,
            dz: Math.cos(direction) * 4.1,
            text: 'The smile slipped. Jump the ink ring when the mask lifts.',
          });
        }
      }
      if (m.meter >= 1) {
        enter(m, 'rest');
        m.cooldown = 7.2;
      }
      return;
    }
    if (m.mode === 'coil') {
      m.meter = Math.min(1, m.age / CUE_TIME);
      if (distance > WASH_RADIUS + 1.6 || !seesPlayer(m, ctx)) {
        enter(m, 'rest');
        m.cooldown = 2.7;
      } else if (m.meter >= 1) {
        enter(m, 'pulse');
        m.hasSplashed = false;
      }
      return;
    }
    if (m.cooldown > 0) {
      enter(m, 'rest');
      return;
    }
    const sees = distance < (ctx.urgent ? 13.8 : 9.8) && seesPlayer(m, ctx);
    if (sees && distance < 3.6) {
      enter(m, 'coil');
      face(m, ctx.player, dt);
    } else if (sees && flat(m.pos, m.home) < 19) {
      enter(m, 'stalk');
      move(m, ctx.player, ctx.urgent ? 1.95 : 1.45, dt, ctx, 3.1);
    } else {
      enter(m, 'wander');
      patrol(m, this.time, 2.2, dt, ctx, 0.52);
    }
  }

  private assist(m: Resident, ctx: MobContext, events: MobEvent[]) {
    if (m.kind === 'claudia') {
      this.helpCooldown.claudia = 21;
      m.companion = 12;
      enter(m, ctx.refuge ? 'guide' : 'sing');
      events.push({
        kind: 'chorus',
        seconds: 12,
        text: ctx.refuge
          ? 'Claudia picks up your harmony. Follow her to shelter under a twelve-second chorus.'
          : 'The chorus lifts the paper off your boots for twelve seconds.',
      });
    } else if (m.kind === 'clawd') {
      this.helpCooldown.clawd = 17;
      for (const other of this.residents.values())
        if (other.kind === 'clawd' && flat(other.pos, m.pos) < 9) {
          other.companion = 9.5;
          enter(other, 'follow');
        }
      events.push({
        kind: 'clean',
        amount: 0.32,
        text: 'Clawd peels the wet pages off your boots. The little filing crew falls in behind you.',
      });
    }
  }

  step(dt: number, ctx: MobContext): MobEvent[] {
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    this.time += dt;
    this.washCooldown -= dt;
    this.helpCooldown.claudia -= dt;
    this.helpCooldown.clawd -= dt;
    if (this.sector === '' || dt > 0) this.stream(ctx);
    let nearest = REACH;
    let warningDistance = Infinity;
    let candidate: Resident | null = null;
    this.warning = '';
    const events: MobEvent[] = [];
    for (const m of this.residents.values()) {
      m.age += dt;
      m.cooldown -= dt;
      m.companion -= dt;
      m.pace = 0;
      const distance = flat(m.pos, ctx.player);
      if (m.kind === 'claudia') this.singer(m, distance, dt, ctx);
      else if (m.kind === 'clawd') this.crab(m, distance, dt, ctx);
      else this.shoggoth(m, distance, dt, ctx, events);
      const floor = ctx.heightAt(m.pos.x, m.pos.z);
      m.pos.y = m.kind === 'shoggoth' ? Math.max(floor, WATER_LEVEL - 0.18) : floor;
      if ((m.mode === 'coil' || m.mode === 'pulse') && distance < 7 && distance < warningDistance) {
        warningDistance = distance;
        this.warning =
          m.mode === 'coil'
            ? 'The smile mask is lifting. Back away or jump the ink ring.'
            : 'Ink ring! Jump.';
      }
      if (
        m.kind === 'shoggoth' ||
        this.helpCooldown[m.kind] > 0 ||
        distance > REACH ||
        Math.abs(m.pos.y - ctx.player.y) > 2.0 ||
        !seesPlayer(m, ctx)
      )
        continue;
      if (ctx.targetId === m.id || (distance < nearest && (!candidate || candidate.id !== ctx.targetId))) {
        candidate = m;
        nearest = distance;
      }
    }
    this.focus = candidate;
    this.prompt = !candidate
      ? ''
      : candidate.kind === 'claudia'
        ? 'Join Claudia’s chorus'
        : 'Let Clawd clear your boots';
    if (candidate && ctx.interact) {
      this.assist(candidate, ctx, events);
      this.focus = null;
      this.prompt = '';
    }
    return events;
  }
}
