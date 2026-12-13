import type { PaperSurge } from './surge';
import { STARTER_SITES, type Point } from './terrain';

function species<T extends string>(id: T, name: string, art: string, note: string) {
  const sprite = id === 'wren' ? '/assets/wrens/wren-side.webp' : '/assets/birds/' + art + '/idle.webp';
  return { id, name, sprite, note };
}

// Match the markings and portraits of the visitors on the lab website.
// The legs rotate across surveys so there are new birds on the next trail.
const catalog = [
  species(
    'wren',
    'Carolina Wren',
    '',
    'Carol wears a white eyebrow and carries her barred tail high. She puffs up when your shield comes on.'
  ),
  species(
    'robin',
    'American Robin',
    'americanrobin',
    'Watch the orange breast bob as the robin runs and stops to inspect the ground by the measuring stand.'
  ),
  species(
    'cardinal',
    'Northern Cardinal',
    'cardinal',
    'Look for a red crest and a black mask. The cardinal takes off just before the big jump.'
  ),
  species(
    'bluejay',
    'Blue Jay',
    'bluejay',
    'The blue crest and black necklace belong to the lookout at the author’s desk.'
  ),
  species(
    'oriole',
    'Baltimore Oriole',
    'baltimoreoriole',
    'A flash of orange under a black hood. Our oriole likes to watch the mill wheel turn.'
  ),
  species(
    'nuthatch',
    'White-breasted Nuthatch',
    'nuthatch',
    'A slate-blue back, black cap and long pointed bill. Look for that curious head tilt.'
  ),
  species(
    'goldfinch',
    'American Goldfinch',
    'agoldfinch',
    'Black wings with white bars give away the goldfinch as it bounces along the ridge.'
  ),
  species(
    'woodpecker',
    'Red-bellied Woodpecker',
    'redbelliedwoodpecker',
    'The striped back and red crown are much easier to spot than the faint blush on the belly.'
  ),
  species(
    'chickadee',
    'Carolina Chickadee',
    'chickadee',
    'Look for a black bib beneath the white cheeks. This tiny visitor is always first to inspect a new spring.'
  ),
  species(
    'bluebird',
    'Eastern Bluebird',
    'bluebird',
    'A blue back above a rusty breast. A little sentinel of the open meadow.'
  ),
];
export type Sighting = (typeof catalog)[number];
export type BirdId = Sighting['id'];
export type BirdSpot = Point & {
  bird: Sighting;
  role: 'companion' | 'instrument' | 'jump' | 'desk' | 'wild';
};

export class Birdwatch {
  readonly total = catalog.length;
  seen: Sighting[] = [];
  greeting: Sighting | null = null;
  spots: BirdSpot[] = [];
  private remaining = 0;
  private route = '';
  constructor(saved: readonly string[], surge: PaperSurge) {
    this.restore(saved);
    this.plan(surge);
  }

  restore(ids: readonly string[]) {
    for (const id of ids) {
      const bird = catalog.find((b) => b.id === id);
      if (bird && !this.seen.includes(bird)) this.seen.push(bird);
    }
  }

  private plan(s: PaperSurge) {
    const route = s.wave + '/' + s.awaitingDispatch;
    if (route === this.route) return;
    this.route = route;
    const first = 1 + ((s.wave - 1) % 3) * 3;
    const { knoll: k, summit: m } = s.highGround;
    const home = s.origin;
    this.spots = [{ bird: catalog[0], role: 'companion', x: home.x, z: home.z }];
    function beside(at: Point, from: Point, side: number) {
      const dx = at.x - from.x,
        dz = at.z - from.z,
        len = Math.hypot(dx, dz) || 1;
      return { x: at.x - (dz * side) / len, z: at.z + (dx * side) / len };
    }
    if (!s.awaitingDispatch) {
      this.spots.push(
        { ...beside(s.source, home, 1.54), bird: catalog[first], role: 'instrument' },
        { ...beside(k, m, 2.12), bird: catalog[first + 1], role: 'jump' },
        { ...beside(s.target, k, 2.04), bird: catalog[first + 2], role: 'desk' }
      );
    } else if (s.archived) {
      this.spots.push({
        x: home.x + 1.87,
        z: home.z + 0.5,
        bird: catalog[3 + ((s.archived - 1) % 3) * 3],
        role: 'desk',
      });
    }
    // Short detours to the three original districts also work during low
    // tide. No dispatch, score or paired rhythm call is needed to birdwatch.
    for (let i = 0; i < 3; i++) {
      const site = STARTER_SITES[i];
      for (let j = 0; j < 3; j++) {
        const bird = catalog[1 + ((i + 1) % 3) * 3 + j];
        if (this.spots.some((o) => o.bird === bird)) continue;
        const a = 2.09 * j + 0.58,
          r = j === 0 ? 3.5 : 6.5;
        this.spots.push({ bird, role: 'wild', x: site.x + Math.sin(a) * r, z: site.z + Math.cos(a) * r });
      }
    }
  }

  step(p: Point, s: PaperSurge, dt: number) {
    this.plan(s);
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining) this.greeting = null;
    for (const spot of this.spots) {
      if (this.seen.includes(spot.bird)) continue;
      if (spot.role !== 'companion' && Math.hypot(p.x - spot.x, p.z - spot.z) > 3.5) continue;
      this.seen.push(spot.bird);
      this.greeting = spot.bird;
      this.remaining = 2.45;
      return true;
    }
    return false;
  }
}
