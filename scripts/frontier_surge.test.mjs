import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/game/frontier/world.ts', import.meta.url))],
  write: false,
  bundle: true,
  format: 'esm',
  target: 'es2022',
});
const { FrontierWorld, FRONTIER_SAVE_KEY, WATER_LEVEL } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const memory = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
const frame = (w, delta = 0.05, input = {}) => w.step(delta, { x: 0, z: 0, ...input });
const act = (w) => frame(w, 0.01, { interact: true });
const wait = (w, seconds) => {
  for (let i = 0; i < Math.ceil(seconds * 10); i++) frame(w, 0.1);
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function position(w, p) {
  Object.assign(w.player, { x: p.x, y: w.heightAt(p.x, p.z), z: p.z, vx: 0, vy: 0, vz: 0, grounded: true });
  frame(w, 0);
}

// Play the opening with ordinary movement. A bank or a bollard can require a short sideways step.
function walk(w, point) {
  let previous = Infinity,
    sidestep = 0;
  for (let i = 0; i < 360; i++) {
    const dx = point.x - w.player.x,
      dz = point.z - w.player.z,
      d = Math.hypot(dx, dz);
    if (d < 1.1) return;
    if (i % 12 === 0) {
      if (previous - d < 0.1 && !sidestep) sidestep = 14;
      previous = d;
    }
    const a = sidestep ? 1.15 : 0;
    sidestep = Math.max(0, sidestep - 1);
    frame(w, 0.05, {
      x: (dx * Math.cos(a) - dz * Math.sin(a)) / d,
      z: (dz * Math.cos(a) + dx * Math.sin(a)) / d,
    });
  }
  assert.fail('Could not walk to ' + JSON.stringify(point));
}
function file(w, travel = position) {
  const s = w.surge;
  travel(w, s.source);
  assert.equal(s.near, 'source');
  act(w);
  assert.equal(s.notebook.verified, true);
  travel(w, s.target);
  assert.equal(s.near, 'desk');
  assert.match(w.prompt, /author/);
  act(w);
  assert.equal(s.notebook.written, false);
  wait(w, 1.5);
  assert.equal(s.notebook.written, true);
  assert.match(w.prompt, /File/);
  const award =
    100 + Math.round((1 - s.ink) * 20) + (s.phase === 'warning' || s.phase === 'closing' ? 10 : 0);
  act(w);
  return award;
}

test('original instrument, human methods and signed filing require three separate actions on a walkable first sortie', () => {
  const store = memory();
  const w = new FrontierWorld(store, 703),
    s = w.surge;
  assert.equal(s.phase, 'warning');
  assert.equal(s.remaining, 8);
  assert.equal(s.notebook.reading, 3);
  assert.equal(s.notebook.control, 0);
  assert(dist(w.player, s.source) < 9);
  const desk = { ...s.target };
  walk(w, s.target);
  act(w);
  assert.equal(s.archived, 0);
  assert.match(w.message, /measurement/);
  const points = file(w, walk);
  assert.equal(s.phase, 'ebb');
  assert.equal(s.archived, 1);
  assert.equal(s.wave, 2);
  assert.equal(s.score, points);
  assert.equal(s.origin.id, desk.id);
  assert.equal(s.target.district, 'exchange');
  assert.equal(
    s.archive[0].observation,
    'The marked sample gave three clicks. Closing the detector shutter gave none.'
  );
  assert.match(w.journal.find((n) => n.id === 'surge:paper:1').text, /Spillway Reading Room/);
  const returned = new FrontierWorld(store);
  assert.deepEqual(returned.surge.archive, s.archive);
  assert.deepEqual(returned.surge.target, s.target);
  assert.deepEqual(returned.surge.origin, desk);
  assert.equal(returned.surge.score, points);
  wait(returned, 90);
  assert.equal(returned.surge.phase, 'ebb');
  position(returned, returned.surge.origin);
  assert.equal(returned.surge.near, 'dispatch');
  act(returned);
  assert.equal(returned.surge.phase, 'warning');
  assert.equal(returned.surge.wave, 2);
});

test('closing ring, field data, partial handwriting and exposure resume from the actual save', () => {
  const store = memory(),
    w = new FrontierWorld(store, 545);
  position(w, w.surge.source);
  act(w);
  wait(w, 14);
  assert.equal(w.surge.phase, 'closing');
  const initialRadius = w.surge.circle.radius;
  wait(w, 3);
  assert.ok(w.surge.circle.radius < initialRadius);
  position(w, w.surge.target);
  act(w);
  wait(w, 0.5);
  w.surge.addInk(0.49);
  w.save();
  const next = new FrontierWorld(store),
    a = w.surge,
    b = next.surge;
  assert.equal(b.phase, 'closing');
  assert.deepEqual(b.circle, a.circle);
  assert.equal(b.remaining, a.remaining);
  assert.equal(b.ink, a.ink);
  assert.equal(b.notebook.verified, true);
  assert.equal(b.notebook.writing, a.notebook.writing);
  assert.ok(b.notebook.writing > 0 && b.notebook.writing < 1);
  assert.equal(next.player.x, w.player.x);
  assert.equal(b.intensityAt(b.target.x, b.target.z), 0);
  wait(next, 1);
  assert.equal(b.notebook.written, true);
  act(next);
  assert.equal(b.archived, 1);
});

test('ink pressure can spill the unfiled notebook, restore the last desk and leave all other fieldwork intact', () => {
  const store = memory(),
    w = new FrontierWorld(store, 385),
    s = w.surge;
  act(w); // The original reedskipper sign remains available at spawn.
  file(w);
  const lastDesk = { ...s.origin };
  const goodArchive = [...s.archive];
  act(w);
  assert.equal(s.phase, 'warning');
  position(w, s.source);
  act(w);
  assert.equal(s.notebook.verified, true);
  const bank = { x: s.basin.x + s.basin.radius * 0.78, z: s.basin.z + 3 };
  position(w, bank);
  for (let i = 0; i < 750 && s.spills === 0; i++) frame(w, 0.1);
  assert.equal(s.spills, 1);
  assert.equal(s.phase, 'ebb');
  assert.equal(s.ink, 0);
  assert.equal(s.notebook.verified, false);
  assert.equal(w.rope, null);
  assert.ok(dist(w.player, lastDesk) < 0.02);
  assert.deepEqual(s.archive, goodArchive);
  assert.equal(JSON.parse(store.getItem(FRONTIER_SAVE_KEY)).work.delta.tracks, 1);
  const incoming = new FrontierWorld(store);
  assert.equal(incoming.surge.spills, 1);
  assert.equal(incoming.surge.archived, 1);
  assert.equal(incoming.surge.near, 'dispatch');
  act(incoming);
  assert.equal(incoming.surge.wave, 2);
  assert.deepEqual(incoming.surge.target, s.target);
});

test('a verified notebook inside the dry eye can finish without a deadline at the desk during ebb', () => {
  const w = new FrontierWorld(null, 7),
    s = w.surge;
  position(w, s.source);
  act(w);
  position(w, s.target);
  while (s.phase !== 'ebb') frame(w, 0.1);
  assert.equal(s.state.outcome, 'sheltered');
  assert.equal(s.spills, 0);
  wait(w, 50);
  assert.equal(s.near, 'desk');
  act(w);
  wait(w, 2);
  act(w);
  assert.equal(s.archived, 1);
  assert.equal(s.score, 120);
});

test('older saved fieldwork opens a local survey and the entire flood and cast pause for a rhythm retry', () => {
  const store = memory();
  store.setItem('data-dash-state', 'classic campaign');
  store.setItem(
    FRONTIER_SAVE_KEY,
    JSON.stringify({
      version: 1,
      seed: 952,
      player: { x: -40, z: -31 },
      heading: 1.8,
      chunks: ['-2,-2'],
      places: {},
      cargo: {},
      investigations: { quiet: 3 },
      work: { exchange: { district: 'exchange', tracks: 3, repaired: true, friend: false } },
    })
  );
  const w = new FrontierWorld(store);
  assert.ok(dist(w.player, w.surge.source) < 20);
  assert.equal(
    w.journal.some((n) => n.id === 'finding:quiet'),
    true
  );
  const resident = w.entities.find((e) => e.id === 'exchange:resident');
  position(w, resident.pos);
  frame(w, 0.05, { interact: true });
  assert.equal(w.call?.mode, 'listen');
  const time = w.surge.remaining,
    actors = w.mobs.actors.map((m) => ({ ...m.pos }));
  w.surge.addInk(0.58);
  w.chorus = 9;
  wait(w, 140);
  assert.equal(w.call.mode, 'retry');
  assert.equal(w.surge.remaining, time);
  assert.equal(w.surge.ink, 0.58);
  assert.equal(w.chorus, 9);
  assert.deepEqual(
    w.mobs.actors.map((m) => m.pos),
    actors
  );
  frame(w, 0.05, { cancel: true });
  frame(w);
  assert.ok(w.surge.remaining < time);
  assert.equal(store.getItem('data-dash-state'), 'classic campaign');
});

test('terrain-safe refuges and source pads regenerate over district cycles and procedural extensions', () => {
  for (const seed of [0, 1, 17, 419, 914929, 0xffffffff]) {
    const w = new FrontierWorld(null, seed),
      same = new FrontierWorld(null, seed);
    const ids = new Set();
    for (let i = 0; i < 12; i++) {
      const s = w.surge,
        t = same.surge;
      assert.deepEqual(s.target, t.target);
      assert.deepEqual(s.source, t.source);
      assert.equal(s.target.district, ['delta', 'exchange', 'compute'][i % 3]);
      assert.ok(!ids.has(s.target.id));
      ids.add(s.target.id);
      for (const spot of [s.source, s.target]) {
        for (const [dx, dz] of [
          [0, 0],
          [1.4, 0],
          [-1.4, 0],
          [0, 1.4],
          [0, -1.4],
        ])
          assert.ok(w.heightAt(spot.x + dx, spot.z + dz) > WATER_LEVEL + 0.65);
        assert.ok(Math.abs(spot.y - w.heightAt(spot.x, spot.z)) < 1e-7);
      }
      assert.ok(dist(s.origin, s.target) > 6);
      assert.ok(dist(s.source, s.target) > 5);
      // Direct model interactions keep the 144 independent terrain fixtures inexpensive.
      for (const world of [w, same]) {
        const flow = world.surge;
        Object.assign(world.player, flow.source);
        flow.interact();
        Object.assign(world.player, flow.target);
        flow.interact();
        flow.step(1.4);
        flow.interact();
        assert.equal(flow.archived, i + 1);
        flow.interact();
      }
    }
  }
});

test('a stale survey tab cannot erase a filed paper or move the next wave backwards', () => {
  const store = memory(),
    first = new FrontierWorld(store, 318),
    stale = new FrontierWorld(store);
  file(first);
  act(first);
  wait(first, 13);
  first.save();
  wait(stale, 0.3);
  stale.save();
  assert.deepEqual(stale.surge.archive, first.surge.archive);
  assert.equal(stale.surge.phase, 'closing');
  const reopened = new FrontierWorld(store);
  assert.deepEqual(reopened.surge.target, first.surge.target);
  assert.equal(reopened.surge.remaining, first.surge.remaining);
  assert.equal(reopened.journal.filter((n) => n.id === 'surge:paper:1').length, 1);
});

test('normal interaction joins Claudia, deliberate actor taps clean overlapping objectives, and the mask can splash and shove', () => {
  const singer = new FrontierWorld(null, 719);
  const claudia = singer.mobs.actors.find((m) => m.id === 'mob:stage');
  position(singer, claudia.pos);
  assert.match(singer.prompt, /Claudia/);
  act(singer);
  assert.equal(singer.chorus, 12);
  singer.surge.addInk(0.5);
  // This river cut is already inundated in the warning; an upland outside the map ring can stay dry.
  position(singer, { x: 7, z: -28 });
  wait(singer, 2);
  assert.ok(singer.surge.risk > 0);
  assert.ok(singer.surge.ink < 0.4);

  const runner = new FrontierWorld(null, 719);
  const clawd = runner.mobs.actors.find((m) => m.id === 'mob:crew');
  // A seed or a wandering actor can temporarily put both interaction points on the same piece of bank.
  Object.assign(runner.surge.source, clawd.pos);
  position(runner, clawd.pos);
  assert.equal(runner.surge.near, 'source');
  assert.match(runner.prompt, /Measure/);
  runner.surge.addInk(0.5);
  frame(runner, 0.01, { interact: true, targetId: clawd.id, actionTargetId: clawd.id });
  assert.ok(runner.surge.ink > 0.16 && runner.surge.ink < 0.19);
  assert.equal(runner.surge.notebook.verified, false);
  act(runner);
  assert.equal(runner.surge.notebook.verified, true);

  const masked = new FrontierWorld(null, 719);
  const mob = masked.mobs.actors.find((m) => m.id === 'mob:spill');
  position(masked, { x: mob.pos.x + 1, z: mob.pos.z });
  let warned = false;
  for (let i = 0; i < 100 && masked.surge.ink < 0.1; i++) {
    frame(masked);
    warned ||= !!masked.mobs.warning;
  }
  assert.ok(warned);
  assert.ok(masked.surge.ink > 0.15);
  assert.ok(Math.hypot(masked.player.vx, masked.player.vz) > 3.5);
});
