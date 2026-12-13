import * as T from 'three';
import { makeLocalBird, poseLocalBird } from './maryland-birds';
import type { BirdId } from './birdwatch';
import type { FrontierWorld } from './world';
import { WATER_LEVEL } from './terrain';

type Visitor = {
  root: T.Group;
  flight: number;
  placed: boolean;
  flapAt: number;
  seen: boolean;
  lastSpot: string;
};

// Songbirds are drawn at character scale, like the visitors in the aviary.
// They have a place in the scene even when their name is already in the book.
export function trailBirds() {
  const group = new T.Group(),
    cast = new Map<BirdId, Visitor>();
  const aim = new T.Vector3(),
    feet = new T.Vector3();
  function update(w: FrontierWorld, dt: number, t: number, yaw: number) {
    const p = w.player,
      tilt = Math.min(1, Math.hypot(p.vx, p.vz) / 4);
    for (const visitor of cast.values()) visitor.root.visible = false;
    feet.set(p.x, p.y, p.z);
    for (const spot of w.birds.spots) {
      const id = spot.bird.id;
      const companion = spot.role === 'companion';
      const distance = companion ? 0 : Math.hypot(spot.x - p.x, spot.z - p.z);
      if (distance > 40) continue;
      let visitor = cast.get(id);
      if (!visitor) {
        const root = makeLocalBird(id);
        group.add(root);
        visitor = { root, flight: 0, placed: false, flapAt: -10, seen: false, lastSpot: '' };
        cast.set(id, visitor);
      }
      const { root } = visitor;
      root.visible = true;
      const perch = spot.role + ':' + spot.x + ',' + spot.z;
      if (visitor.lastSpot !== perch) {
        visitor.placed = false;
        visitor.seen = false;
        visitor.lastSpot = perch;
      }
      const near = distance < 3.55;
      if (near && !visitor.seen) visitor.flapAt = t;
      visitor.seen = near;
      const elapsed = t - visitor.flapAt;
      const flutter = Math.max(0, 1 - elapsed / 2);
      const ink = companion && w.dash.shield > 0;
      let facing = 0,
        fly = 0;
      if (companion) {
        // Carol runs alongside Minty, then lifts to shoulder height in a
        // sprint. Retain her world position while the photo camera orbits.
        const advance = -0.52 + tilt * 0.88;
        const offset = 1.41 + 0.11 * Math.cos(t * 2);
        const x = p.x + offset * Math.cos(yaw) - advance * Math.sin(yaw);
        const z = p.z - offset * Math.sin(yaw) - advance * Math.cos(yaw);
        const floor = Math.max(WATER_LEVEL, w.heightAt(x, z), w.surge.floodHeightAt(x, z) + 0.19);
        fly = !p.grounded || ink || floor > p.y + 0.42 || floor < p.y - 0.52 ? 1 : tilt;
        aim.set(x, Math.max(floor, T.MathUtils.lerp(floor, p.y + 1.27 + 0.11 * Math.sin(t * 6), fly)), z);
        facing = tilt > 0.3 ? p.heading : Math.atan2(p.x - x, p.z - z) + 0.51 * Math.sin(t * 1.76);
      } else {
        const hop = Math.max(0, Math.sin(4.9 * t + spot.x)) ** 4;
        const launch = spot.role === 'jump' && (w.dash.onPad || w.dash.flight > 0);
        const lift = launch ? 1 : Math.sin(Math.PI * flutter);
        const x = spot.x + lift * Math.sin(t * 4.1) * 0.55,
          z = spot.z + lift * Math.cos(t * 3) * 0.46;
        const land = w.heightAt(x, z),
          flood = Math.max(WATER_LEVEL, w.surge.floodHeightAt(x, z));
        fly = Math.max(lift, flood > land ? 1 : 0);
        const y = Math.max(land, flood) + 0.14 * hop + fly * (1.22 + Math.sin(t * 7) * 0.1);
        aim.set(x, y, z);
        facing = near ? Math.atan2(p.x - x, p.z - z) : Math.sin(spot.x + t * 0.73) * 1.4 + spot.z;
      }
      if (!visitor.placed || root.position.distanceToSquared(aim) > 144) {
        root.position.copy(aim);
        visitor.placed = true;
        root.rotation.y = facing;
        visitor.flight = fly;
      } else if (dt) {
        const blend = 1 - Math.exp(-dt * (companion ? 9 : 16));
        root.position.lerp(aim, blend);
        const difference = facing - root.rotation.y;
        root.rotation.y += Math.atan2(Math.sin(difference), Math.cos(difference)) * blend;
        visitor.flight += (fly - visitor.flight) * blend;
      }
      const energy = Math.max(ink ? 1 : 0, flutter);
      const scale = (companion ? 1.08 : 1) * (1 + (ink ? 0.23 : 0) + 0.043 * flutter * Math.sin(t * 14));
      root.scale.setScalar(scale);
      if (!companion && root.position.distanceToSquared(feet) < 0.44)
        root.position.y = Math.max(root.position.y, p.y + 1.7);
      poseLocalBird(root, t + (companion ? 0 : spot.x * 0.127), visitor.flight, energy);
    }
  }
  return { group, update };
}
