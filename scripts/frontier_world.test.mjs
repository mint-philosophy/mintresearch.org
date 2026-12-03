import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src/game/frontier/world.ts', import.meta.url));
const bundle = await build({
  entryPoints: [source],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const { FrontierWorld, FRONTIER_SAVE_KEY } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const dt = 1 / 60;
const frame = (world, controls = {}) => world.step(dt, { x: 0, z: 0, ...controls });
const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
};
function go(world, x, z, controls = {}) {
  let previousDistance = Infinity,
    skirt = 0;
  for (let i = 0; i < 3800; i++) {
    const dx = x - world.player.x,
      dz = z - world.player.z,
      d = Math.hypot(dx, dz);
    if (d < 0.22) return;
    if (i % 24 === 0) {
      if (previousDistance - d < 0.1 && !skirt) skirt = 46;
      previousDistance = d;
    }
    const angle = skirt > 0 ? 1.32 : 0;
    skirt = Math.max(0, skirt - 1);
    const scale = Math.max(d, 0.7);
    frame(world, {
      x: (dx * Math.cos(angle) - dz * Math.sin(angle)) / scale,
      z: (dz * Math.cos(angle) + dx * Math.sin(angle)) / scale,
      ...controls,
    });
  }
  assert.fail('Could not reach ' + [x, z] + ' from ' + [world.player.x, world.player.z]);
}
function settle(world, n = 25) {
  for (let i = 0; i < n; i++) frame(world);
}

test('the rescue ring can carry a player off an isolated knoll and over a submerged saddle', () => {
  const world = new FrontierWorld(null, 719);
  const nearby = [...world.ridges.values()];
  assert.equal(nearby.find((r) => r.ground.id === 'survey:0').anchor.label, 'Longview rescue ring');
  assert.equal(nearby.find((r) => r.ground.id === 'survey:1').anchor.label, 'Quorum rescue ring');
  const { knoll, saddle, summit } = world.surge.highGround;
  go(world, knoll.x, knoll.z);
  settle(world);
  for (let i = 0; i < 3300 && world.surge.floodHeightAt(saddle.x, saddle.z) < saddle.y + 1.9; i++)
    frame(world);
  assert.ok(world.surge.floodHeightAt(saddle.x, saddle.z) > saddle.y + 1.85);
  assert.ok(world.surge.floodHeightAt(knoll.x, knoll.z) < world.player.y);
  assert.equal(world.target?.variant, 'ridge-ring');
  // Keyboard and touch both send this single un-aimed action from the low summit.
  frame(world, { grapple: true });
  assert.equal(world.rope?.kind, 'swing');
  const dx = summit.x - knoll.x,
    dz = summit.z - knoll.z,
    length = Math.hypot(dx, dz);
  const input = { x: dx / length, z: dz / length, reel: 1 };
  let clearance = -Infinity,
    released = false;
  for (let i = 0; i < 240; i++) {
    const p = world.player;
    const along = ((p.x - knoll.x) * dx + (p.z - knoll.z) * dz) / (length * length);
    if (along >= 0.47 && along <= 0.57)
      clearance = Math.max(clearance, p.y - world.surge.floodHeightAt(p.x, p.z));
    if (along > 0.62 && !released) {
      assert.equal(world.rope?.kind, 'swing');
      const speed = Math.hypot(p.vx, p.vz);
      frame(world, { ...input, jump: true });
      assert.equal(world.rope, null);
      assert.ok(Math.hypot(p.vx, p.vz) >= speed * 0.9);
      released = true;
    } else frame(world, input);
    if (along > 0.92) break;
  }
  assert.ok(clearance > 0.55, 'the swing cleared the water at the centre of the pass');
  assert.ok(released, 'the line swung far enough to release above the high shoulder');
  go(world, summit.x, summit.z);
  assert.ok(world.player.y > world.surge.crestLevel);
  assert.equal(world.surge.spills, 0);
});

const entity = (w, id) => {
  const e = w.entities.find((e) => e.id === id);
  assert.ok(e, id);
  return e;
};
function interactAt(world, id) {
  const e = entity(world, id);
  go(world, e.pos.x, e.pos.z);
  settle(world, 10);
  assert.equal(world.focus?.id, id, 'interaction focus at ' + id);
  frame(world, { interact: true });
}
function readTracks(world, site, last = false) {
  interactAt(world, site + ':track' + (last ? '1' : '0'));
}
function solve(world, id) {
  if (!world.entities.some((e) => e.id === id + ':device')) {
    const destination = world.waypoints.find((place) => place.id === id);
    go(world, destination.x, destination.z);
  }
  readTracks(world, id);
  const cargo = entity(world, id + ':cargo'),
    device = entity(world, id + ':device');
  let dx = device.pos.x - cargo.pos.x,
    dz = device.pos.z - cargo.pos.z;
  const dist = Math.hypot(dx, dz);
  dx /= dist;
  dz /= dist;
  go(world, cargo.pos.x + dx * 1.25, cargo.pos.z + dz * 1.25);
  settle(world, 10);
  frame(world, { grapple: true, targetId: cargo.id });
  assert.equal(world.rope?.kind, 'haul');
  if (id === 'delta') {
    go(world, device.pos.x - dx * 8, device.pos.z - dz * 8, { reel: 1 });
    settle(world, 20);
  } else {
    go(world, device.pos.x + dx * 1.8, device.pos.z + dz * 1.8, { reel: 1 });
    settle(world, 35);
    if (world.rope) frame(world, { grapple: true });
    go(world, device.pos.x, device.pos.z);
    settle(world, 10);
    if (id === 'exchange') for (let i = 0; i < 260 && device.state !== 'ready'; i++) frame(world);
    assert.equal(device.state, 'ready', 'cargo reached ' + id + ' device');
    frame(world, { interact: true });
  }
  assert.equal(device.state, 'repaired');
  readTracks(world, id, true);
  interactAt(world, id + ':resident');
  assert.equal(world.call?.mode, 'listen');
}
function answer(world, miss = false) {
  for (let i = 0; i < 400 && world.call.mode === 'listen'; i++) frame(world);
  assert.equal(world.call.mode, 'answer');
  if (miss) {
    settle(world, 70);
    assert.equal(world.call.mode, 'retry');
    return;
  }
  for (let i = 0; i < 280 && world.call.mode === 'answer'; i++) {
    const call = world.call,
      beat = call.beats[call.hits];
    frame(world, { callTap: call.elapsed + dt >= beat });
  }
  assert.equal(world.call.mode, 'success');
  settle(world, 140);
}

test('first expedition has a reachable clue, a hook, a real pendulum and a free release', () => {
  const w = new FrontierWorld(null, 7123),
    p = w.player;
  assert.equal(w.focus.id, 'delta:track0');
  assert.equal(w.target.id, 'station:hook');
  frame(w, { grapple: true });
  assert.equal(w.rope.kind, 'swing');
  const anchor = entity(w, w.rope.targetId),
    start = w.rope.length;
  let highest = 0;
  for (let i = 0; i < 90; i++) {
    frame(w, { z: -1, reel: i > 38 ? 0.4 : 0 });
    const d = Math.hypot(p.x - anchor.pos.x, p.y + 0.76 - anchor.pos.y, p.z - anchor.pos.z);
    assert(d <= w.rope.length + 0.04);
    highest = Math.max(highest, p.y - w.heightAt(p.x, p.z));
  }
  assert(highest > 1.3);
  assert(w.rope.length < start - 1);
  assert(p.z < -3);
  const z = p.z;
  frame(w, { grapple: true });
  assert.equal(w.rope, null);
  settle(w, 10);
  assert(Math.abs(p.z - z) > 0.1);
});

test('three distinct physical repairs lead to replayable, accessible creature calls and durable friendships', () => {
  const storage = memory();
  storage.setItem('data-dash-state', 'original campaign');
  const w = new FrontierWorld(storage, 719);
  for (const site of ['delta', 'exchange', 'compute']) {
    solve(w, site);
    if (site === 'delta') {
      answer(w, true);
      frame(w, { replay: true });
      assert.equal(w.call.mode, 'listen');
    }
    answer(w);
  }
  assert.equal(w.journal.filter((n) => n.kind === 'friend').length, 3);
  assert.equal(new Set(w.journal.filter((n) => n.kind === 'friend').map((n) => n.species)).size, 3);
  const leads = w.waypoints.filter((p) => p.id.startsWith('outpost:'));
  assert.equal(leads.length, 3);
  for (const lead of leads) {
    go(w, lead.x, lead.z);
    const site = entity(w, lead.id + ':device');
    assert.equal(site.pos.x, lead.x);
    assert.equal(site.pos.z, lead.z);
  }
  w.save();
  const restored = new FrontierWorld(storage, 9999);
  assert.equal(restored.seed, 719);
  assert.deepEqual(restored.journal, w.journal);
  assert.deepEqual(restored.waypoints, w.waypoints);
  assert.equal(restored.player.x, w.player.x);
  assert.equal(storage.getItem('data-dash-state'), 'original campaign');
  assert.ok(Object.keys(JSON.parse(storage.getItem(FRONTIER_SAVE_KEY)).cargo).length >= 3);
});

test('remote terrain and ruins regenerate across chunks from the seed and only the nearby area stays active', () => {
  const w = new FrontierWorld(null, 71),
    same = new FrontierWorld(null, 71),
    other = new FrontierWorld(null, 8371);
  for (const [x, z] of [
    [0, 0],
    [28, -28],
    [400.12, 295.76],
    [-125.5, -82.3],
  ]) {
    assert.equal(w.heightAt(x, z), same.heightAt(x, z));
    assert.equal(w.biomeAt(x, z), same.biomeAt(x, z));
    assert(Math.abs(w.heightAt(x, z) - w.heightAt(x + 0.0001, z)) < 0.002);
  }
  assert.notEqual(w.heightAt(198, 387), other.heightAt(198, 387));
  go(w, 150, 110);
  go(same, 150, 110);
  assert(w.visitedCount > 5);
  assert(w.entities.length < 120);
  assert(w.entities.some((e) => e.id.startsWith('outpost:')));
  assert.deepEqual(
    w.entities.map((e) => e.id),
    same.entities.map((e) => e.id)
  );
  assert(!w.entities.some((e) => e.id === 'station'));
});

test('a blocked store and malformed previous data both leave the expedition playable', () => {
  const broken = {
    getItem() {
      throw Error('disabled');
    },
    setItem() {
      throw Error('disabled');
    },
  };
  const w = new FrontierWorld(broken, 8);
  frame(w, { jump: true });
  w.save();
  assert(w.player.vy > 0);
  const storage = memory();
  storage.setItem(FRONTIER_SAVE_KEY, 'bad json');
  assert.equal(new FrontierWorld(storage, 572).seed, 572);
});

test('unscored movement, tracing a citation and honoring quiet each produce one lasting finding', () => {
  const storage = memory(),
    w = new FrontierWorld(storage, 703);
  interactAt(w, 'side:benchmark');
  assert.equal(entity(w, 'side:benchmark').state, 'primed');
  settle(w, 120);
  assert.equal(entity(w, 'side:benchmark').state, 'primed');
  go(w, -6, -9);
  assert.equal(entity(w, 'side:benchmark').state, 'ready');
  interactAt(w, 'side:benchmark');

  interactAt(w, 'side:interview');
  assert.equal(entity(w, 'side:interview').state, 'primed');
  interactAt(w, 'side:source');
  assert.equal(entity(w, 'side:interview').state, 'ready');
  interactAt(w, 'side:interview');

  interactAt(w, 'side:quiet');
  settle(w, 210);
  assert.equal(entity(w, 'side:quiet').state, 'primed');
  go(w, 26, -31);
  settle(w, 45);
  go(w, 20, -31);
  assert.equal(entity(w, 'side:quiet').state, 'primed');
  go(w, 26, -31);
  settle(w, 190);
  assert.equal(entity(w, 'side:quiet').state, 'ready');
  interactAt(w, 'side:quiet');
  interactAt(w, 'side:quiet');
  assert.equal(w.journal.filter((n) => n.kind === 'finding').length, 3);
  assert.equal(new FrontierWorld(storage).journal.filter((n) => n.kind === 'finding').length, 3);
});

test('returning tabs merge independent discoveries without rolling back fieldwork', () => {
  const storage = memory(),
    first = new FrontierWorld(storage, 535),
    second = new FrontierWorld(storage, 987);
  assert.equal(second.seed, 535);
  interactAt(first, 'side:benchmark');
  go(first, -5, -9);
  interactAt(first, 'side:benchmark');
  interactAt(second, 'side:source');
  interactAt(second, 'side:interview');
  first.save();
  assert.deepEqual(
    new Set(first.journal.map((n) => n.id)),
    new Set(['finding:benchmark', 'finding:interview'])
  );
  assert.equal(new FrontierWorld(storage).journal.length, 2);
});

test('seeded scenery leaves cargo and animal signs reachable around every starter district', () => {
  for (const seed of [0, 1, 8421, 31707739, 0xffffffff]) {
    const world = new FrontierWorld(null, seed);
    for (const district of ['delta', 'exchange', 'compute']) {
      solve(world, district);
      frame(world, { cancel: true });
    }
    assert.equal(world.journal.filter((n) => n.kind === 'repair').length, 3);
  }
});

test('Minty stops at a real wall and can resume at the saved height above the ground', () => {
  const store = memory(),
    world = new FrontierWorld(store, 7123);
  go(world, -3.87, 1.65);
  settle(world);
  for (let i = 0; i < 80; i++) frame(world, { z: -1 });
  assert(Math.abs(world.player.z - 0.43) < 0.05, 'standing against the front of the field station');
  go(world, 0, 0);
  settle(world);
  frame(world, { grapple: true, targetId: 'station:hook' });
  for (let i = 0; i < 22; i++) frame(world, { z: -1 });
  assert(world.player.y > world.heightAt(world.player.x, world.player.z) + 0.5);
  world.save();
  const returning = new FrontierWorld(store);
  assert.equal(returning.player.y, world.player.y);
  assert.equal(returning.player.heading, world.player.heading);
});
