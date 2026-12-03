import type { HighGround, Point } from './terrain';
import type { FrontierEntity } from './types';

export type RidgeCrossing = ReturnType<typeof layOutRidge>;

function names(knoll: string, saddle: string, summit: string, beacon: string) {
  return { knoll, saddle, summit, ring: beacon + ' rescue ring' };
}

const charted: Record<string, ReturnType<typeof names>> = {
  'survey:0': names('Citation Knoll', 'Spillway Saddle', 'Longview Ridge', 'Longview'),
  'survey:1': names('Prospectus Hill', 'Proxy Pass', 'Quorum Ridge', 'Quorum'),
  'survey:2': names('Intake Knoll', 'Bypass Saddle', 'Headwater Ridge', 'Headwater'),
};
const country = [
  names('Reedcap Hill', 'Sedge Pass', 'Heron Watch', 'Heron'),
  names('Copper Knob', 'Switchback Gap', 'Lantern Crag', 'Lantern'),
  names('Errata Hill', 'Proofreader’s Gap', 'Folio Ridge', 'Folio'),
  names('Bottlebrush Rise', 'Shale Saddle', 'Kestrel Tor', 'Kestrel'),
  names('Ballast Knoll', 'Chain Ferry Gap', 'Pilot Hill', 'Pilot'),
  names('Ironbark Rise', 'Ochre Saddle', 'Cairn Ridge', 'Cairn'),
  names('Whistle Hill', 'Reedbed Gap', 'Bittern Bluff', 'Bittern'),
  names('Tin Cup Knoll', 'Packhorse Pass', 'Needle Rock', 'Needle'),
];
const placeNames = new WeakMap<HighGround, ReturnType<typeof names>>();

export function ridgeNamesFor(ground: HighGround) {
  const known = charted[ground.id] ?? placeNames.get(ground);
  if (known) return known;
  const [x, z] = ground.id.slice('ridge:'.length).split(',').map(Number);
  // Neighbouring sectors use different charts even when viewed together from the same peak.
  const index = (x + 3 * z) % country.length;
  const local = country[(index + country.length) % country.length];
  placeNames.set(ground, local);
  return local;
}

/** Everything is surveyed relative to permanent summit coordinates, including the actual rope attachment. */
export function layOutRidge(ground: HighGround, floor: (x: number, z: number) => number) {
  const { knoll, saddle, summit } = ground;
  const names = ridgeNamesFor(ground);
  const span = Math.hypot(knoll.x - summit.x, knoll.z - summit.z);
  const dx = (knoll.x - summit.x) / Math.max(0.01, span);
  const dz = (knoll.z - summit.z) / Math.max(0.01, span);
  const heading = Math.atan2(dx, dz);
  function foot(from: Point, across: number, along: number) {
    const x = from.x + dz * across + dx * along;
    const z = from.z - dx * across + dz * along;
    return { x, z, y: floor(x, z) };
  }
  const trophy = foot(knoll, 1.25, -0.15);
  const staff = foot(saddle, -0.95, 0);
  const mast = foot(summit, -2.15, 1.25);
  const jibReach = Math.max(3.7, span - 9.35);
  const ring = foot(summit, -0.65, Math.min(span * 0.56, jibReach));
  ring.y = Math.max(knoll.y + 4.8, summit.y + 3.65);
  const id = 'ridge:' + ground.id + ':ring';
  const anchor: FrontierEntity = {
    id,
    kind: 'anchor',
    variant: 'ridge-ring',
    label: names.ring,
    pos: ring,
    phase: 0,
    state: 'idle',
    heading,
  };
  return { id, ground, names, heading, trophy, staff, mast, ring, anchor };
}
