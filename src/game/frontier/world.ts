import { Birdwatch } from './birdwatch';
import { DashTrail } from './dash-trail';
import { CHUNK_SIZE, STARTER_SITES, WATER_LEVEL, biome, elevation, ridgesNear } from './terrain';
import { layOutRidge, ridgeNamesFor, type RidgeCrossing } from './ridge-route';
import { RESEARCH, localCall, makeEntities, nextLead, siteName } from './sites';
import { FINDINGS, encounterId, sidePrompt } from './encounters';
import { makeSupports, resolveSupports } from './collision';
import { PaperSurge } from './surge';
import { MobWorld } from './mobs';
import type { EncounterId } from './encounters';
import { blank, readSave, writeSave } from './save';
import type { WorldStorage, SavedWorld, Fieldwork } from './save';
import type {
  Biome,
  CallState,
  District,
  FrontierEntity,
  FrontierInput,
  JournalEntry,
  Player,
  Rope,
  Vec3,
  Waypoint,
} from './types';
export type * from './types';
export type { FiledPaper, Refuge, SurgePhase } from './surge';
export { CHUNK_SIZE, WATER_LEVEL } from './terrain';
export { RESEARCH } from './sites';
export { FRONTIER_SAVE_KEY } from './save';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const REGION_NAMES: Record<Biome, string> = {
  station: 'Field Station',
  delta: 'Slop Delta',
  exchange: 'Float Exchange',
  compute: 'Depreciation Works',
  canopy: 'Canopy Country',
  uplands: 'Survey Uplands',
};
const emptyInput = { x: 0, z: 0 };

function browserStorage(): WorldStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
function newSeed(): number {
  return globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0]
    : Math.floor(Math.random() * 4294967296);
}

export class FrontierWorld {
  readonly seed: number;
  readonly player: Player;
  readonly surge: PaperSurge;
  readonly mobs: MobWorld;
  readonly dash: DashTrail;
  readonly birds: Birdwatch;
  chorus = 0;
  entities: FrontierEntity[] = [];
  ridges = new Map<string, RidgeCrossing>();
  rope: Rope | null = null;
  target: FrontierEntity | null = null;
  focus: FrontierEntity | null = null;
  call: CallState | null = null;
  journal: JournalEntry[] = [];
  waypoints: Waypoint[] = [];
  message = '';
  time = 0;
  private readonly storage: WorldStorage | null;
  private readonly data: SavedWorld;
  private visited: Set<string>;
  private byId = new Map<string, FrontierEntity>();
  private homes = new Map<string, Vec3>();
  private supports: ReturnType<typeof makeSupports> = [];
  private cargoVel = new Map<string, { x: number; z: number }>();
  private chunk = '';
  private messageUntil = 0;
  private autosave = 0;
  private dirty = false;
  private coyote = 0;
  private jumpBuffer = 0;
  private quietTime = 0;
  private aimedId?: string;

  constructor(storage: WorldStorage | null = browserStorage(), seed?: number) {
    this.storage = storage;
    this.data = readSave(storage) ?? blank(seed ?? newSeed());
    this.seed = this.data.seed;
    this.visited = new Set(this.data.chunks);
    const { x, z } = this.data.player;
    const floor = this.floor(x, z);
    const y = clamp(this.data.player.y ?? floor, floor, floor + 30);
    this.player = { x, z, y, vx: 0, vy: 0, vz: 0, heading: this.data.heading, grounded: y <= floor + 0.002 };
    this.surge = new PaperSurge(this.seed, this.player, this.data.surge);
    this.birds = new Birdwatch(this.data.birds ?? [], this.surge);
    this.dash = new DashTrail(this.seed, this.surge, this.data.dash);
    this.chorus = this.data.surge?.chorus ?? 0;
    this.mobs = new MobWorld(this.seed);
    this.refreshArea();
    this.updateResidents();
    this.updateMobs(0, false);
    this.select();
    this.rebuildJournal();
    this.save();
  }

  heightAt(x: number, z: number) {
    return elevation(this.seed, x, z);
  }
  biomeAt(x: number, z: number) {
    return biome(this.seed, x, z);
  }
  get visitedCount() {
    return this.visited.size;
  }
  get regionName() {
    for (const { ground, names } of this.ridges.values()) {
      if (flat(this.player, ground.knoll) < 3.2) return names.knoll;
      if (flat(this.player, ground.summit) < 3.4) return names.summit;
      if (flat(this.player, ground.saddle) < 2.3) return names.saddle;
    }
    const place = this.entities.find(
      (e) => e.kind === 'landmark' && e.siteId?.startsWith('outpost:') && flat(e.pos, this.player) < 13
    );
    return place
      ? siteName(this.seed, place.siteId!, place.district!)
      : REGION_NAMES[this.biomeAt(this.player.x, this.player.z)];
  }
  private floor(x: number, z: number) {
    return Math.max(this.heightAt(x, z), WATER_LEVEL - 0.52);
  }
  private say(text: string, seconds = 5.5) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  private progress(e: FrontierEntity): Fieldwork {
    const id = e.siteId!;
    return (this.data.work[id] ??= { district: e.district!, tracks: 0, repaired: false, friend: false });
  }
  private refreshArea() {
    const cx = Math.floor(this.player.x / CHUNK_SIZE),
      cz = Math.floor(this.player.z / CHUNK_SIZE),
      key = cx + ',' + cz;
    if (key === this.chunk) return;
    this.chunk = key;
    if (!this.visited.has(key)) {
      this.visited.add(key);
      this.dirty = true;
    }
    this.entities = makeEntities(this.seed, cx, cz);
    this.ridges.clear();
    const ground = ridgesNear(this.seed, (cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE, CHUNK_SIZE * 2.7);
    for (const ridge of ground) {
      const crossing = layOutRidge(ridge, (x, z) => this.heightAt(x, z));
      this.ridges.set(crossing.id, crossing);
      this.entities.push(crossing.anchor);
    }
    this.supports = makeSupports(this.entities, (x, z) => this.heightAt(x, z));
    this.byId = new Map(this.entities.map((e) => [e.id, e]));
    this.homes = new Map(this.entities.map((e) => [e.id, { ...e.pos }]));
    for (const [id, pos] of Object.entries(this.data.cargo)) {
      let e = this.byId.get(id);
      if (!e) {
        if (
          Math.abs(Math.floor(pos.x / CHUNK_SIZE) - cx) > 2 ||
          Math.abs(Math.floor(pos.z / CHUNK_SIZE) - cz) > 2
        )
          continue;
        const siteId = id.slice(0, -6),
          district = this.data.work[siteId]?.district;
        if (!district) continue;
        const r = RESEARCH[district];
        e = {
          id,
          kind: 'cargo',
          variant: r.cargoType,
          label: r.cargo,
          pos: { x: pos.x, y: 0, z: pos.z },
          district,
          siteId,
          phase: 0,
          heading: 0,
          state: 'idle',
        };
        this.entities.push(e);
        this.byId.set(id, e);
      }
      e.pos = { x: pos.x, z: pos.z, y: this.heightAt(pos.x, pos.z) };
    }
    if (this.rope && !this.byId.has(this.rope.targetId)) this.rope = null;
    for (const id of this.cargoVel.keys()) if (!this.byId.has(id)) this.cargoVel.delete(id);
  }

  private updateResidents(dt = 0) {
    const p = this.player;
    for (const e of this.entities) {
      if (!e.siteId || !e.district) {
        const exhibit = encounterId(e.variant);
        if (exhibit) this.updateExhibit(e, exhibit, dt);
        continue;
      }
      const w = this.data.work[e.siteId],
        done = !!w?.repaired,
        seen = w?.tracks ?? 0;
      if (e.kind === 'landmark') {
        if (flat(p, e.pos) < 12 && !this.data.places[e.siteId]) {
          this.data.places[e.siteId] = { x: e.pos.x, z: e.pos.z, district: e.district };
          this.dirty = true;
          this.rebuildJournal();
        }
        const cargo = this.byId.get(e.siteId + ':cargo');
        const d = cargo ? flat(cargo.pos, e.pos) : Infinity;
        e.meter = (1 + Math.cos(this.time * 1.55 + e.phase)) / 2;
        if (done) e.state = 'repaired';
        else if (e.district === 'delta') {
          e.state = 'idle';
          if (d > 4.3 && this.data.cargo[e.siteId + ':cargo']) this.repair(e);
        } else if (d < 2.5) e.state = e.district === 'exchange' && e.meter > 0.56 ? 'primed' : 'ready';
        else e.state = 'idle';
      } else if (e.kind === 'track') {
        const second = e.variant === 'trail';
        e.state = seen & (second ? 2 : 1) ? 'seen' : second && !done ? 'hidden' : 'idle';
      } else if (e.kind === 'cargo') e.state = done ? 'repaired' : 'idle';
      else if (e.kind === 'creature') {
        const home = this.homes.get(e.id)!;
        const calling = this.call?.creatureId === e.id;
        const rate = e.species === 'coilback' ? 0.52 : e.species === 'tickerjay' ? 1.3 : 0.87;
        const t = this.time * rate + e.phase;
        const alert = !done && flat(p, home) < 4.3;
        const a = calling ? 0.12 : alert ? 1.85 : 0.82;
        e.pos.x = home.x + Math.sin(t) * a;
        e.pos.z = home.z + Math.sin(t * 0.57) * a * 0.66;
        e.pos.y = this.heightAt(e.pos.x, e.pos.z);
        e.heading =
          calling || w?.friend
            ? Math.atan2(p.x - e.pos.x, p.z - e.pos.z)
            : Math.atan2(Math.cos(t), 0.38 * Math.cos(t * 0.57));
        e.state = w?.friend ? 'friendly' : calling ? 'calling' : done ? 'idle' : 'wary';
      }
    }
  }

  private rebuildJournal() {
    const entries: JournalEntry[] = this.surge.archive.map((n) => ({
      id: 'surge:paper:' + n.wave,
      kind: 'finding',
      title: n.title,
      text: n.observation + ' Signed and filed at ' + n.station + ' · ' + n.points + ' points.',
    }));
    for (const id of Object.keys(FINDINGS) as EncounterId[]) {
      if (this.data.investigations[id] === 3) entries.push(FINDINGS[id]);
    }
    for (const [id, w] of Object.entries(this.data.work)) {
      const r = RESEARCH[w.district];
      if (w.repaired)
        entries.push({
          id: id + ':repair',
          kind: 'repair',
          title: siteName(this.seed, id, w.district),
          text: r.note,
        });
      if (w.friend)
        entries.push({
          id: id + ':friend',
          kind: 'friend',
          title: r.name,
          text: r.friend,
          species: r.species,
        });
    }
    this.journal = entries;
    const points: Waypoint[] = [{ id: 'station', label: 'Field Station', x: 0, z: 0, repaired: false }];
    const places = { ...Object.fromEntries(STARTER_SITES.map((s) => [s.district, s])), ...this.data.places };
    for (const [id, s] of Object.entries(places))
      points.push({
        id,
        x: s.x,
        z: s.z,
        label: siteName(this.seed, id, s.district),
        district: s.district,
        repaired: !!this.data.work[id]?.repaired,
      });
    this.waypoints = points;
  }

  private repair(e: FrontierEntity) {
    const w = this.progress(e);
    if (w.repaired) return;
    w.repaired = true;
    e.state = 'repaired';
    if (this.rope?.targetId === e.siteId + ':cargo') this.rope = null;
    this.say(RESEARCH[e.district!].fix, 6.5);
    this.rebuildJournal();
    this.save();
  }

  private updateExhibit(e: FrontierEntity, id: EncounterId, dt: number) {
    let stage = this.data.investigations[id] ?? 0;
    if (stage === 1 && e.variant !== 'source') {
      const distance = flat(e.pos, this.player);
      if (id === 'benchmark' && distance > 5.2) {
        stage = 2;
        this.say(
          'The score dropped. The field recorder, however, has its first observation. Return to file it.'
        );
      }
      if (id === 'quiet') {
        this.quietTime = distance >= 4.5 ? this.quietTime + dt : 0;
        e.meter = Math.min(1, this.quietTime / 3);
        if (this.quietTime >= 3) {
          stage = 2;
          this.say(
            'For three seconds nobody asked for a welfare update. The quiet interval is ready to check.'
          );
        }
      }
      if (stage === 2) {
        this.data.investigations[id] = 2;
        this.save();
      }
    }
    e.state = stage === 3 ? 'repaired' : stage === 2 ? 'ready' : stage === 1 ? 'primed' : 'idle';
  }

  private investigate(e: FrontierEntity, id: EncounterId) {
    const stage = this.data.investigations[id] ?? 0;
    if (stage === 3) {
      this.say(FINDINGS[id].text);
      return;
    }
    if (e.variant === 'source') {
      this.data.investigations.interview = 2;
      this.say(
        'The original weather log records one passing shadow and zero rain. Bring the observation to the interview desk.',
        7
      );
      this.save();
      return;
    }
    if (stage === 2) {
      this.data.investigations[id] = 3;
      this.say(FINDINGS[id].text, 8);
      this.rebuildJournal();
      this.save();
      return;
    }
    this.data.investigations[id] = 1;
    if (id === 'benchmark')
      this.say(
        'The benchmark gave you 100 for standing here. Walk five metres beyond its square to run the held-out test.',
        7
      );
    if (id === 'interview')
      this.say(
        'Both papers cite each other for the storm. Check the weather log drawer six metres northeast, then report back.',
        7
      );
    if (id === 'quiet')
      this.say(
        'The occupant opted out twice. Step five metres away for three uninterrupted seconds, then check the lamp.',
        7
      );
    this.save();
  }

  private select(preferred?: string) {
    this.aimedId = preferred;
    const p = this.player,
      fx = Math.sin(p.heading),
      fz = Math.cos(p.heading);
    let best = Infinity,
      near = Infinity;
    this.target = null;
    this.focus = null;
    for (const e of this.entities) {
      const dx = e.pos.x - p.x,
        dz = e.pos.z - p.z,
        d = Math.hypot(dx, dz);
      if ((e.kind === 'anchor' || e.kind === 'cargo') && e.state !== 'repaired') {
        const v = e.pos.y + (e.kind === 'cargo' ? 0.5 : 0) - p.y - 0.76;
        const length = Math.hypot(d, v);
        if (length <= (e.kind === 'anchor' ? 17 : 10.5)) {
          const facing = (dx * fx + dz * fz) / Math.max(0.1, d);
          // At either lip the ordinary Line button should find the rescue jib, even on a phone.
          // Deliberately pointing at any nearer object still wins, including the paper mill's cargo.
          const crossing = this.ridges.get(e.id);
          const atPass =
            crossing && (flat(p, crossing.ground.knoll) < 3.1 || flat(p, crossing.ground.saddle) < 3.7);
          const score =
            e.id === preferred
              ? -100
              : atPass
                ? -20
                : length + (1 - facing) * 5 + (e.kind === 'cargo' && d < 4 ? -3 : 0);
          if (score < best) {
            best = score;
            this.target = e;
          }
        }
      }
      if (
        e.kind === 'anchor' ||
        e.kind === 'cargo' ||
        e.state === 'hidden' ||
        d > (e.kind === 'landmark' ? 3.1 : 3.0)
      )
        continue;
      const cost =
        d +
        (e.kind === 'track' && e.state === 'seen' ? 1.4 : 0) +
        (e.kind === 'landmark' && e.state === 'repaired' ? 1.6 : 0);
      if (cost < near) {
        near = cost;
        this.focus = e;
      }
    }
  }

  get mobFocus() {
    const mob = this.mobs.focus;
    if (!mob || this.call || this.surge.near || !this.mobs.prompt) return null;
    if (!this.focus || this.aimedId === mob.id) return mob;
    return flat(mob.pos, this.player) + 0.35 < flat(this.focus.pos, this.player) ? mob : null;
  }

  get prompt(): string {
    if (this.call)
      return this.call.mode === 'listen'
        ? 'Listen to the call'
        : this.call.mode === 'answer'
          ? 'Echo the call'
          : this.call.mode === 'retry'
            ? 'Listen again'
            : 'Field note recorded';
    if (this.surge.action) return this.surge.action;
    if (this.mobFocus) return this.mobs.prompt;
    const e = this.focus;
    if (!e) return '';
    if (encounterId(e.variant)) return sidePrompt(e);
    if (e.kind === 'track')
      return e.state === 'seen' ? 'Read the sign again' : 'Inspect ' + e.label.toLowerCase();
    if (e.kind === 'creature') return e.state === 'friendly' ? 'Visit ' + e.label : 'Listen to ' + e.label;
    if (e.variant === 'station') return 'Read the field map';
    if (e.state === 'repaired') return 'Inspect the repair';
    if (e.state === 'ready')
      return e.district === 'exchange' ? 'Catch the bell on its rest' : 'Turn the permit valve';
    return 'Inspect ' + e.label.toLowerCase();
  }

  get hint(): string {
    if (this.call)
      return this.call.mode === 'answer'
        ? 'Tap once per beat.'
        : this.call.mode === 'retry'
          ? 'Try the call again whenever you like.'
          : this.call.mode === 'success'
            ? 'A new friend for your field journal.'
            : 'Watch the pulses, then echo them.';
    if (this.surge.near === 'source')
      return 'Use the instrument to put an original reading in your notebook.';
    if (this.surge.near === 'desk')
      return this.surge.notebook.verified
        ? 'Give the scientist the notebook, then file the paper after the methods are signed.'
        : 'The scientist needs the original field measurement.';
    const crossing = this.rope && this.ridges.get(this.rope.targetId);
    if (crossing) {
      const { knoll, saddle, summit } = crossing.ground;
      const onFarSide =
        (this.player.x - saddle.x) * (summit.x - knoll.x) +
          (this.player.z - saddle.z) * (summit.z - knoll.z) >
        0;
      return onFarSide
        ? 'Jump toward the beacon now. Keep moving to land on ' + crossing.names.summit + '.'
        : 'Hold Reel in and move toward the beacon. Release on the far side of the staff.';
    }
    if (this.rope?.kind === 'swing')
      return 'Move to swing. Reel in to climb. Release to carry your momentum.';
    if (this.rope?.kind === 'haul')
      return 'Walk or reel to haul the load. Release the line when it is in place.';
    const ridge = this.surge.highGround;
    if (this.surge.phase !== 'ebb' && flat(this.player, ridge.knoll) < 3.4) {
      const names = ridgeNamesFor(ridge);
      return this.surge.floodHeightAt(ridge.saddle.x, ridge.saddle.z) > ridge.saddle.y + 0.1
        ? names.saddle + ' is under. Cast to the ' + names.ring + ' and swing toward the beacon.'
        : 'The path dips beyond this peak. Cross ' +
            names.saddle +
            ' before the water reaches its red staff.';
    }
    if (this.surge.risk > 0.52)
      return 'The notebook is soaking through. Climb above the slick or reel in to lift your feet.';
    for (const e of this.entities) {
      const exhibit = encounterId(e.variant);
      if (!exhibit || flat(this.player, e.pos) > 11) continue;
      const stage = this.data.investigations[exhibit];
      if (stage === 2)
        return exhibit === 'benchmark'
          ? 'Return to the checkpoint with the held-out trace.'
          : exhibit === 'quiet'
            ? 'Return to the quiet-room lamp to record the interval.'
            : 'Take the weather log back to the author interview.';
      if (stage === 1)
        return exhibit === 'benchmark'
          ? 'Leave the scoring square and take a real field reading.'
          : exhibit === 'quiet'
            ? 'Give the doorway five metres of space and a few seconds of quiet.'
            : 'Read the weather drawer, then answer the paper at the interview desk.';
    }
    const near = this.entities
      .filter((e) => e.kind === 'landmark' && e.district)
      .sort((a, b) => flat(this.player, a.pos) - flat(this.player, b.pos))[0];
    if (!near || flat(this.player, near.pos) > 27)
      return 'Look for survey rings, field instruments and animal tracks.';
    const progress = this.data.work[near.siteId!];
    if (progress?.friend) return 'Follow another watercourse or survey mast to find new country.';
    if (!progress?.tracks) return 'Examine the animal sign beside the path.';
    if (!progress.repaired)
      return near.district === 'delta'
        ? 'Hook the manuscript bale and haul it out of the submission sluice.'
        : near.district === 'exchange'
          ? 'Haul the founder votes onto the bell pad. Catch the bell during its quiet beat.'
          : 'Haul the cooling manifold to the valve, then open the nursery return.';
    if (progress.tracks !== 3) return 'The repair uncovered a second sign, close to the instrument.';
    return 'Find the resident and listen to its call.';
  }

  private interact() {
    const e = this.focus;
    if (!e) return;
    const exhibit = encounterId(e.variant);
    if (exhibit) {
      this.investigate(e, exhibit);
      return;
    }
    if (e.variant === 'station') {
      this.say(
        'The reviewer pencilled a question on the station map: “Where was the control?” Draft feedback caught the missing measurement. The scientist who ran the experiment writes the account.'
      );
      return;
    }
    const r = RESEARCH[e.district!],
      w = this.progress(e);
    if (e.kind === 'track') {
      const second = e.variant === 'trail';
      w.tracks |= second ? 2 : 1;
      e.state = 'seen';
      this.say(r.clues[second ? 1 : 0]);
      this.save();
      return;
    }
    if (e.kind === 'creature') {
      if (w.friend) {
        this.say(r.friend);
        return;
      }
      if (!w.repaired) {
        this.say('It turns toward the noisy instrument. See what is disturbing its habitat.');
        return;
      }
      if (w.tracks !== 3) {
        this.say(
          'Two signs lead to its calling place. Look for the marks beside the instrument and on the approach.'
        );
        return;
      }
      this.rope = null;
      this.call = {
        creatureId: e.id,
        species: r.species,
        mode: 'listen',
        ...localCall(this.seed, e.siteId!, e.district!),
        elapsed: 0,
        hits: 0,
      };
      this.say('');
      return;
    }
    if (e.state === 'repaired') {
      this.say(r.note);
      return;
    }
    if (e.state === 'ready') {
      this.repair(e);
      return;
    }
    if (e.state === 'primed') {
      this.say('The weight is in place. Wait for the bell to settle, then catch it.');
      return;
    }
    this.say(
      e.district === 'delta'
        ? 'Every draft cites the same reedskipper sighting. One observer left a real print. Hook the bale of manuscripts and drag it clear of the submission sluice to find it.'
        : e.district === 'exchange'
          ? 'IPO day. Every buyer got a paper share. The founder kept that brass block. Haul it onto the bell pad.'
          : 'The works forecast trillions in sales. The nursery pipe is waiting on a six-cent washer. Haul the spare manifold here, then vote to open the valve.'
    );
  }

  /** The walls that block Minty also interrupt a Shoggoth's sightline and a companion's next stride. */
  private readonly clearSight = (from: Vec3, to: Vec3) => {
    const n = Math.max(1, Math.ceil(flat(from, to) / 0.52));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = from.x + (to.x - from.x) * t,
        y = from.y + (to.y - from.y) * t,
        z = from.z + (to.z - from.z) * t;
      if (y < this.heightAt(x, z) + 0.06) return false;
      for (const s of this.supports) {
        const dx = x - s.x,
          dz = z - s.z;
        if (Math.abs(dx) > 2.4 || Math.abs(dz) > 2.4 || y > s.top || y < s.base) continue;
        const lx = dx * s.cos - dz * s.sin,
          lz = dx * s.sin + dz * s.cos;
        if (
          s.round
            ? lx * lx + lz * lz < (s.halfX + 0.08) ** 2
            : Math.abs(lx) < s.halfX + 0.08 && Math.abs(lz) < s.halfZ + 0.08
        )
          return false;
      }
    }
    return true;
  };

  private updateMobs(dt: number, interact: boolean, actionTargetId?: string) {
    this.chorus = Math.max(0, this.chorus - dt);
    const events = this.mobs.step(dt, {
      player: this.player,
      refuge: this.surge.phase === 'ebb' ? null : this.surge.target,
      heightAt: (x, z) => this.heightAt(x, z),
      hasLineOfSight: this.clearSight,
      urgent: this.surge.phase === 'closing' || this.surge.phase === 'crest',
      interact,
      targetId: actionTargetId ?? this.aimedId,
    });
    for (const event of events) {
      if (event.kind === 'chorus') this.chorus = event.seconds;
      else if (event.kind === 'clean') this.surge.addInk(-event.amount);
      else {
        if (
          flat(this.player, this.surge.target) < 3.2 ||
          (this.surge.phase === 'ebb' && flat(this.player, this.surge.origin) < 3.2)
        )
          continue;
        if (!this.chorus && !this.dash.shield) this.surge.addInk(event.amount);
        this.player.vx += event.dx;
        this.player.vz += event.dz;
      }
      this.say(event.text);
      this.dirty = true;
    }
  }

  private updateCall(dt: number, input: FrontierInput) {
    const call = this.call;
    if (!call) return;
    if (input.cancel) {
      this.call = null;
      return;
    }
    if (input.replay || (call.mode === 'retry' && (input.callTap || input.interact))) {
      call.mode = 'listen';
      call.elapsed = 0;
      call.hits = 0;
      return;
    }
    call.elapsed += dt;
    if (call.mode === 'success') {
      if (call.elapsed > 2.2 || input.interact) this.call = null;
      return;
    }
    if (call.mode === 'retry') return;
    if (call.mode === 'listen') {
      if (call.elapsed > call.beats[call.beats.length - 1] + 0.8) {
        call.mode = 'answer';
        call.elapsed = 0;
      }
      return;
    }
    const beat = call.beats[call.hits];
    // Neighbouring windows may overlap for an especially short trill; the next accepted tap advances one note.
    if (input.callTap || input.interact) {
      if (Math.abs(call.elapsed - beat) <= 0.24) {
        call.hits++;
        if (call.hits === call.beats.length) {
          const resident = this.byId.get(call.creatureId);
          let answer = 'The creature calls back.';
          if (resident && resident.district) {
            this.progress(resident).friend = true;
            resident.state = 'friendly';
            const routes: Record<District, District> = {
              delta: 'exchange',
              exchange: 'compute',
              compute: 'delta',
            };
            const lead = nextLead(
              this.seed,
              resident.pos.x,
              resident.pos.z,
              this.data.places,
              routes[resident.district]
            );
            answer = resident.label + ' calls back.';
            if (lead) {
              this.data.places[lead.id] = { x: lead.x, z: lead.z, district: lead.district };
              answer +=
                ' Its trail points to ' +
                siteName(this.seed, lead.id, lead.district) +
                '. Marked on your map.';
            }
            this.rebuildJournal();
            this.save();
          }
          call.mode = 'success';
          call.elapsed = 0;
          this.say(answer, 6.5);
        }
      } else if (call.elapsed > 0.3) {
        call.mode = 'retry';
        call.elapsed = 0;
      }
    } else if (call.elapsed > beat + 0.24) {
      call.mode = 'retry';
      call.elapsed = 0;
    }
  }

  private cast() {
    if (this.rope) {
      this.rope = null;
      return;
    }
    const e = this.target,
      p = this.player;
    if (!e) {
      this.say('Look for a high line ring or the striped fitting on a load.', 2.4);
      return;
    }
    const haul = e.kind === 'cargo';
    if (haul) this.progress(e);
    const d = Math.hypot(e.pos.x - p.x, e.pos.y + (haul ? 0.5 : 0) - p.y - 0.76, e.pos.z - p.z);
    this.rope = { targetId: e.id, kind: haul ? 'haul' : 'swing', length: Math.max(1.35, d) };
    if (!haul && p.grounded) {
      const planar = Math.max(0.1, flat(e.pos, p));
      const rescue = this.ridges.has(e.id);
      p.vx += ((e.pos.x - p.x) / planar) * 3.7;
      p.vz += ((e.pos.z - p.z) / planar) * 3.7;
      p.vy = Math.max(p.vy, rescue ? 6.8 : 4.7);
      p.grounded = false;
      this.coyote = 0;
    }
  }

  private integrate(dt: number, input: FrontierInput) {
    const p = this.player,
      len = Math.hypot(input.x || 0, input.z || 0),
      ix = (input.x || 0) / Math.max(1, len),
      iz = (input.z || 0) / Math.max(1, len);
    const swinging = this.rope?.kind === 'swing';
    this.coyote = p.grounded ? 0.115 : Math.max(0, this.coyote - dt);
    if (this.jumpBuffer > 0 && (this.coyote > 0 || swinging)) {
      if (swinging || !this.dash.launch(p)) p.vy = Math.max(6.8, p.vy + 1.9);
      p.grounded = false;
      if (swinging) this.rope = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (len > 0.06) p.heading = Math.atan2(ix, iz);
    const wet = this.heightAt(p.x, p.z) < WATER_LEVEL - 0.15 && p.y < WATER_LEVEL + 0.1;
    if (p.grounded) {
      const blend = 1 - Math.exp(-dt * (len > 0.06 ? 15 : 11)),
        speed = (wet ? 3.1 : 6.2) * (this.chorus > 0 || this.dash.shield > 0 ? 1 : this.surge.wadingSpeed);
      p.vx += (ix * speed - p.vx) * blend;
      p.vz += (iz * speed - p.vz) * blend;
    } else if (this.dash.flight > 0 && !swinging) {
      // A gentle steering bias lets a player leave the arc without a held
      // forward key making a clean launch overshoot the upper terrace.
      p.vx += ix * 1.25 * dt;
      p.vz += iz * 1.25 * dt;
    } else {
      const carrySpeed = Math.hypot(p.vx, p.vz);
      p.vx += ix * (swinging ? 12 : 8) * dt;
      p.vz += iz * (swinging ? 12 : 8) * dt;
      const speed = Math.hypot(p.vx, p.vz),
        // On releasing the line, airborne momentum bleeds off over the arc.
        cap = swinging ? 13 : 11 + Math.max(0, carrySpeed - 11) * Math.exp(-dt * 2.8);
      if (speed > cap) {
        p.vx *= cap / speed;
        p.vz *= cap / speed;
      }
    }
    const previousY = p.y;
    p.vy -= 17 * dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    const rope = this.rope,
      e = rope && this.byId.get(rope.targetId);
    if (rope && e) {
      rope.length = clamp(
        rope.length - (input.reel || 0) * dt * (rope.kind === 'haul' ? 5.5 : 6.5),
        rope.kind === 'haul' ? 1.15 : 1.8,
        17
      );
      if (rope.kind === 'swing') {
        const dx = p.x - e.pos.x,
          dy = p.y + 0.76 - e.pos.y,
          dz = p.z - e.pos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > rope.length) {
          const nx = dx / d,
            ny = dy / d,
            nz = dz / d,
            pull = d - rope.length;
          p.x -= nx * pull;
          p.y -= ny * pull;
          p.z -= nz * pull;
          const outward = Math.max(0, p.vx * nx + p.vy * ny + p.vz * nz);
          p.vx -= nx * outward;
          p.vy -= ny * outward;
          p.vz -= nz * outward;
        }
      } else {
        const dx = p.x - e.pos.x,
          dz = p.z - e.pos.z,
          d = Math.hypot(dx, dz);
        const v = this.cargoVel.get(e.id) ?? { x: 0, z: 0 };
        this.cargoVel.set(e.id, v);
        if (d > rope.length) {
          const tension = Math.min(44, (d - rope.length) * 30);
          v.x += (dx / d) * tension * dt;
          v.z += (dz / d) * tension * dt;
          p.vx -= (dx / d) * tension * dt * 0.18;
          p.vz -= (dz / d) * tension * dt * 0.18;
        }
      }
    }
    for (const [id, v] of this.cargoVel) {
      const cargo = this.byId.get(id);
      if (!cargo) continue;
      const drag = Math.exp(-4.3 * dt);
      v.x *= drag;
      v.z *= drag;
      if (Math.abs(v.x) + Math.abs(v.z) < 0.015) {
        this.cargoVel.delete(id);
        continue;
      }
      cargo.pos.x += v.x * dt;
      cargo.pos.z += v.z * dt;
      cargo.pos.y = this.heightAt(cargo.pos.x, cargo.pos.z);
      resolveSupports(cargo.pos, v, 0.46, cargo.pos.y, this.supports);
      this.data.cargo[id] = { x: cargo.pos.x, z: cargo.pos.z, time: Date.now() };
      this.dirty = true;
    }
    const planar = { x: p.vx, z: p.vz };
    const stand = resolveSupports(p, planar, 0.3, previousY, this.supports);
    p.vx = planar.x;
    p.vz = planar.z;
    const ground = Math.max(stand, this.floor(p.x, p.z));
    p.grounded = p.y <= ground + 0.002 && p.vy <= 0;
    if (p.y < ground) {
      p.y = ground;
      p.vy = Math.max(0, p.vy);
    }
    if (len > 0.01 || !p.grounded || Math.abs(p.vx) + Math.abs(p.vz) > 0.1) this.dirty = true;
  }

  step(dtSeconds: number, input: FrontierInput = emptyInput) {
    const dt = clamp(Number.isFinite(dtSeconds) ? dtSeconds : 0, 0, 0.1);
    this.time += dt;
    if (this.message && this.time > this.messageUntil) this.message = '';
    this.refreshArea();
    this.select(input.targetId);
    if (this.call) {
      this.updateCall(dt, input);
      this.updateResidents(dt);
      return;
    }
    let mobAction = false;
    if (input.interact) {
      if (input.actionTargetId?.startsWith('mob:')) {
        const mob = this.mobs.actors.find((actor) => actor.id === input.actionTargetId);
        if (mob && mob.kind !== 'shoggoth' && flat(mob.pos, this.player) <= 2.85) mobAction = true;
        else if (mob)
          this.say(
            mob.kind === 'shoggoth'
              ? 'Watch the mask. The ink ring follows the wind-up.'
              : 'Get closer to ' + mob.label + ' to interact.',
            2.5
          );
      } else if (this.surge.near) {
        const count = this.surge.archived;
        this.say(this.surge.interact(), 6.5);
        if (count !== this.surge.archived) this.rebuildJournal();
        this.save();
      } else if (this.mobFocus || (input.targetId?.startsWith('mob:') && !this.focus)) mobAction = true;
      else this.interact();
    }
    if (!this.call) {
      if (input.grapple) this.cast();
      if (input.jump) this.jumpBuffer = 0.135;
      const n = Math.max(1, Math.ceil(dt * 90));
      for (let i = 0; i < n; i++) this.integrate(dt / n, input);
      const advancing =
        this.surge.phase !== 'ebb' ||
        this.surge.remaining > 0 ||
        this.chorus > 0 ||
        (this.surge.near === 'desk' && this.surge.state.rewrite >= 0 && !this.surge.notebook.written);
      this.updateMobs(dt, mobAction, input.actionTargetId);
      const outcome = this.surge.step(dt, this.chorus > 0 || this.dash.shield > 0);
      if (advancing && dt > 0) this.dirty = true;
      if (outcome === 'spill') {
        const safe = this.surge.origin;
        Object.assign(this.player, { x: safe.x, y: safe.y, z: safe.z, vx: 0, vy: 0, vz: 0, grounded: true });
        this.rope = null;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.say(
          'The notebook spilled. Back at ' +
            safe.name +
            ', your filed papers and field journal are dry. Take a fresh notebook when ready.',
          8
        );
      } else if (outcome === 'sheltered')
        this.say(
          this.surge.notebook.verified
            ? 'Your notes survived the crest. Take them to ' +
                this.surge.target.name +
                ' to finish the paper.'
            : 'You rode out the crest. When the pass clears, collect another notebook at ' +
                this.surge.origin.name +
                '.',
          7
        );
      else if (outcome === 'late')
        this.say(
          'The desk closed with the crest. Explore during the ebb, or return to ' +
            this.surge.origin.name +
            ' for another survey.',
          7
        );
      this.dash.step(this.player, dt);
      if (dt > 0 && this.birds.step(this.player, this.surge, dt)) this.dirty = true;
      if (outcome) this.save();
    }
    this.refreshArea();
    this.updateResidents(dt);
    this.select(input.targetId);
    this.autosave += dt;
    if (this.dirty && this.autosave > 2.5) this.save();
  }

  save() {
    const p = this.player;
    this.data.player = { x: p.x, y: p.y, z: p.z };
    this.data.heading = p.heading;
    this.data.chunks = [...this.visited];
    this.surge.state.chorus = this.chorus;
    this.data.surge = this.surge.state;
    this.data.birds = this.birds.seen.map((b) => b.id);
    this.data.dash = this.dash.saved;
    const imported = writeSave(this.storage, this.data);
    this.dash.saved = this.data.dash;
    this.birds.restore(this.data.birds);
    if (imported.surge && this.data.surge) {
      this.surge.restore(this.data.surge);
      this.chorus = this.data.surge.chorus ?? 0;
    }
    if (imported.notes) this.rebuildJournal();
    if (imported.cargo.length) {
      for (const id of imported.cargo) {
        this.cargoVel.delete(id);
        if (this.rope?.targetId === id) this.rope = null;
      }
      this.chunk = '';
    }
    if (this.data.chunks.length !== this.visited.size) this.visited = new Set(this.data.chunks);
    this.autosave = 0;
    this.dirty = false;
  }
}
