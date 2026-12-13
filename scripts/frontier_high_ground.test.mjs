import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents:
      "export { FrontierWorld, FRONTIER_SAVE_KEY } from './world'; export { elevation, ridgesNear } from './terrain'; export { floodStageAt } from './surge';",
    resolveDir: fileURLToPath(new URL('../src/game/frontier/', import.meta.url)),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
});
const { FrontierWorld, FRONTIER_SAVE_KEY, elevation, ridgesNear, floodStageAt } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const dt = 1 / 60;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const frame = (world, input = {}) => world.step(dt, { x: 0, z: 0, ...input });
const storage = () => {
  const records = new Map();
  return { getItem: (key) => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
};
function walk(w, p, deadline = 10) {
  for (let i = 0; i < deadline / dt; i++) {
    const dx = p.x - w.player.x,
      dz = p.z - w.player.z,
      d = Math.hypot(dx, dz);
    if (d < 0.42) return true;
    if (w.surge.spills) return false;
    frame(w, { x: dx / Math.max(1, d), z: dz / Math.max(1, d) });
  }
  return false;
}
function waitFor(w, predicate, seconds = 65) {
  for (let i = 0; i < seconds / dt && !predicate(); i++) frame(w);
  assert.ok(predicate(), 'expected field condition before ' + seconds + ' seconds');
}
function fileAtDesk(w) {
  const s = w.surge;
  Object.assign(w.player, s.target);
  s.interact();
  s.step(1.5);
  s.interact();
}
function completeSurvey(w) {
  Object.assign(w.player, w.surge.source);
  w.surge.interact();
  fileAtDesk(w);
}

test('early descent crosses a real saddle; waiting on the same local maximum can strand a walking Minty', () => {
  for (const seed of [719, 0, 703]) {
    for (const decision of ['early', 'late', 'stay']) {
      const store = storage(),
        w = new FrontierWorld(store, seed),
        s = w.surge;
      const { knoll, saddle, summit } = s.highGround;
      assert.ok(walk(w, knoll));
      assert.ok(w.time < 3);
      assert.ok(knoll.y > saddle.y + 2);
      if (decision === 'early') {
        waitFor(w, () => s.floodHeightAt(saddle.x, saddle.z) > saddle.y + 0.3);
        assert.ok(s.floodHeightAt(knoll.x, knoll.z) < knoll.y);
        assert.ok(walk(w, summit));
        assert.equal(s.spills, 0);
        waitFor(w, () => s.phase === 'ebb');
        assert.equal(s.state.outcome, 'sheltered');
        assert.equal(s.survivals, 1);
        assert.equal(s.archived, 0);
        assert.equal(s.score, 0);
        assert.equal(s.awaitingDispatch, true);
        w.save();
        const returned = new FrontierWorld(store);
        assert.equal(returned.surge.survivals, 1);
        assert.equal(returned.surge.state.outcome, 'sheltered');
      } else {
        waitFor(w, () => s.floodHeightAt(knoll.x, knoll.z) > knoll.y + 1.05);
        assert.ok(s.intensityAt(knoll.x, knoll.z) > 0.9);
        if (decision === 'late') assert.equal(walk(w, summit, 12), false);
        waitFor(w, () => s.spills > 0);
        assert.equal(s.state.outcome, 'spilled');
        assert.equal(s.survivals, 0);
        assert.ok(flat(w.player, s.origin) < 0.1);
      }
    }
  }
});

test('crest water follows absolute height through the eye, ebb restores dry land, and being airborne clears the actual surface', () => {
  const w = new FrontierWorld(null, 83),
    s = w.surge,
    g = s.highGround;
  Object.assign(w.player, g.summit);
  let previous = s.waterLevel;
  while (s.phase !== 'crest') {
    s.step(0.1);
    assert.ok(s.waterLevel >= previous - 1e-9);
    previous = s.waterLevel;
  }
  assert.equal(s.waterLevel, s.crestLevel);
  for (const spot of [g.knoll, g.saddle, g.summit, s.source, s.target]) {
    assert.equal(
      s.floodHeightAt(spot.x, spot.z),
      floodStageAt(spot.x, spot.z, s.waterLevel, s.circle, s.basin)
    );
  }
  assert.ok(s.intensityAt(g.knoll.x, g.knoll.z) > 0.9);
  assert.equal(s.intensityAt(g.summit.x, g.summit.z), 0);
  assert.equal(s.intensityAt(s.target.x, s.target.z), 0);
  assert.ok(s.floodHeightAt(g.saddle.x, g.saddle.z) > g.saddle.y + 2);
  Object.assign(w.player, g.saddle);
  s.step(0.05);
  assert.ok(s.risk > 0.95);
  assert.ok(s.wadingSpeed < 0.18);
  w.player.y = s.floodHeightAt(g.saddle.x, g.saddle.z) + 0.8;
  s.step(0.05);
  assert.equal(s.risk, 0);
  assert.equal(s.wadingSpeed, 1);
  assert.ok(s.intensityAt(g.saddle.x, g.saddle.z) > 0.95);
  Object.assign(w.player, g.summit);
  while (s.phase !== 'ebb') s.step(0.1);
  assert.equal(s.survivals, 1);
  assert.equal(s.state.outcome, 'sheltered');
  previous = s.waterLevel;
  while (s.remaining > 0) {
    s.step(0.1);
    assert.ok(s.waterLevel <= previous + 1e-9);
    previous = s.waterLevel;
  }
  assert.equal(s.floodHeightAt(g.saddle.x, g.saddle.z), -32);
  assert.equal(s.intensityAt(g.saddle.x, g.saddle.z), 0);
});

test('an ordinary bank above the full local crest saves the notebook without the designated summit or desk', () => {
  const w = new FrontierWorld(null, 1),
    s = w.surge;
  for (let i = 0; i < 2; i++) {
    completeSurvey(w);
    s.interact();
  }
  const bank = { x: -14, z: -56.5 },
    y = w.heightAt(bank.x, bank.z);
  assert.ok(flat(bank, s.basin) < s.basin.radius - 1);
  assert.ok(flat(bank, s.target) > s.targetRadius);
  assert.ok(y > s.crestLevel + 0.2);
  for (const r of ridgesNear(w.seed, bank.x, bank.z, 20))
    for (const p of [r.knoll, r.saddle, r.summit]) assert.ok(flat(p, bank) > 11);
  Object.assign(w.player, s.source);
  s.interact();
  assert.equal(s.notebook.verified, true);
  Object.assign(w.player, bank, { y });
  while (s.phase !== 'ebb') s.step(0.1);
  assert.equal(s.state.outcome, 'sheltered');
  assert.equal(s.survivals, 1);
  assert.equal(s.awaitingDispatch, false);
  assert.equal(s.notebook.verified, true);
  assert.equal(s.archived, 2);
  fileAtDesk(w);
  assert.equal(s.archived, 3);
  assert.equal(s.survivals, 1);
  assert.equal(s.state.outcome, 'filed');
});

test('seeded country keeps its land between dispatches, varies later peaks, and never routes a desk off its dry summit', () => {
  const heights = new Set(),
    slopes = new Set(),
    testSeeds = [0, 3, 8, 19, 66, 719, 91561, 0xffffffff];
  for (const seed of testSeeds) {
    const w = new FrontierWorld(null, seed),
      s = w.surge;
    const first = JSON.stringify(s.highGround);
    const spine = [s.highGround.knoll, s.highGround.saddle, s.highGround.summit];
    const fixed = spine.map((p) => elevation(seed, p.x, p.z));
    for (let i = 0; i < 22; i++) {
      const r = s.highGround,
        d = r.knoll.y - r.saddle.y;
      assert.ok(d > 1.6);
      assert.ok(r.crestLevel > r.knoll.y + 0.8);
      assert.ok(r.summit.y > r.crestLevel + 0.8);
      for (const p of [r.knoll, r.saddle, r.summit])
        assert.ok(Math.abs(p.y - elevation(seed, p.x, p.z)) < 1e-6);
      assert.ok(flat(s.target, r.summit) < 6.5);
      for (const [dx, dz] of [
        [0, 0],
        [1.4, 0],
        [-1.4, 0],
        [0, 1.4],
        [0, -1.4],
      ])
        assert.ok(elevation(seed, s.target.x + dx, s.target.z + dz) > r.crestLevel + 0.39);
      if (r.id.startsWith('ridge:')) {
        heights.add(Math.round(d * 100));
        slopes.add(Math.round(((r.summit.y - r.saddle.y) / flat(r.summit, r.saddle)) * 100));
      }
      completeSurvey(w);
      s.interact();
    }
    assert.deepEqual(
      spine.map((p) => elevation(seed, p.x, p.z)),
      fixed
    );
    assert.equal(JSON.stringify(ridgesNear(seed, 0, 0, 30).find((r) => r.id === 'survey:0')), first);
    for (const boundary of [-84, -28, 28, 84, 140]) {
      assert.ok(
        Math.abs(elevation(seed, boundary - 0.0001, 90) - elevation(seed, boundary + 0.0001, 90)) < 0.002
      );
      assert.ok(
        Math.abs(elevation(seed, 99, boundary - 0.0001) - elevation(seed, 99, boundary + 0.0001)) < 0.002
      );
    }
  }
  assert.ok(heights.size > 15);
  assert.ok(slopes.size > 8);
});

test('legacy surveys reproject their signed desk onto permanently seeded near and distant terrain', () => {
  for (const [x, z] of [
    [23, -13],
    [12001, -9734],
  ]) {
    const store = storage(),
      seed = 38,
      old = {
        version: 1,
        seed,
        player: { x, z },
        heading: 0.3,
        chunks: ['0,0'],
        work: {},
        places: {},
        cargo: {},
        investigations: { quiet: 3 },
        surge: {
          version: 1,
          home: { x: x - 23, z: z + 13 },
          origin: { x, z, y: -6, name: 'Legacy Reading Room', id: 'refuge:1', district: 'delta' },
          phase: 'closing',
          elapsed: 6,
          attempt: 2,
          ink: 0.31,
          rewrite: -1,
          verified: true,
          outcome: null,
          spills: 2,
          archive: [
            {
              wave: 1,
              title: 'First signed result',
              observation: 'A real reading.',
              station: 'Legacy Reading Room',
              points: 124,
            },
          ],
        },
      };
    store.setItem(FRONTIER_SAVE_KEY, JSON.stringify(old));
    store.setItem('data-dash-state', 'prior campaign');
    const w = new FrontierWorld(store),
      s = w.surge;
    assert.equal(s.origin.name, 'Legacy Reading Room');
    assert.equal(s.origin.x, x);
    assert.equal(s.origin.z, z);
    assert.equal(s.origin.y, elevation(seed, x, z));
    assert.equal(s.archived, 1);
    assert.equal(s.score, 124);
    assert.equal(s.state.elapsed, 6);
    assert.equal(s.phase, 'closing');
    assert.equal(s.ink, 0.31);
    assert.equal(s.spills, 2);
    assert.equal(s.notebook.verified, true);
    assert.ok(flat(s.origin, s.target) < 125);
    assert.equal(
      w.journal.some((n) => n.id === 'finding:quiet'),
      true
    );
    assert.equal(store.getItem('data-dash-state'), 'prior campaign');
    w.save();
    const again = new FrontierWorld(store);
    assert.deepEqual(again.surge.highGround, s.highGround);
    assert.equal(again.surge.waterLevel, s.waterLevel);
  }
});

test('a stale tab washed off the knoll cannot undo an intact notebook or double-count its weathered crest', () => {
  const store = storage(),
    one = new FrontierWorld(store, 719),
    two = new FrontierWorld(store);
  const safe = one.surge,
    washed = two.surge;
  Object.assign(one.player, safe.source);
  safe.interact();
  Object.assign(one.player, safe.highGround.summit);
  Object.assign(two.player, washed.highGround.knoll);
  while (safe.phase !== 'ebb') safe.step(0.1);
  while (washed.phase !== 'ebb') washed.step(0.1);
  for (let i = 0; i < 120; i++) washed.step(0.1);
  assert.equal(safe.state.outcome, 'sheltered');
  assert.equal(washed.state.outcome, 'spilled');
  one.save();
  two.save();
  const next = new FrontierWorld(store).surge;
  assert.equal(next.state.outcome, 'sheltered');
  assert.equal(next.notebook.verified, true);
  assert.equal(next.survivals, 1);
});

test('gold chains, spring landing and a filed survey survive a return visit', () => {
  // 81984 previously allowed a random mast to block the upper shoulder.
  for (const seed of [719, 81984, 0, 3544085502]) {
    const store = storage(),
      w = new FrontierWorld(store, seed);
    const { surge, dash, player } = w;
    assert.ok(walk(w, surge.source));
    assert.ok(dash.combo >= 3 && dash.shield > 0);
    frame(w, { interact: true });
    assert.ok(surge.notebook.verified);
    assert.ok(walk(w, surge.highGround.knoll));
    assert.ok(dash.onPad);
    const before = dash.score;
    frame(w, { jump: true });
    assert.ok(dash.flight > 1);
    let peak = player.y;
    for (let i = 0; i < 100; i++) {
      frame(w);
      peak = Math.max(peak, player.y);
    }
    assert.ok(peak > surge.highGround.summit.y + 1);
    assert.equal(dash.saved.awards.slice(48).filter(Boolean).length, 7);
    assert.ok(dash.score > before && walk(w, surge.target));
    const earned = dash.score;
    frame(w, { interact: true });
    waitFor(w, () => surge.notebook.written, 4);
    frame(w, { interact: true });
    assert.equal(surge.archived, 1);
    assert.equal(dash.score, earned + surge.score);
    w.save();
    const resumed = new FrontierWorld(store);
    assert.equal(resumed.dash.score, dash.score);
    assert.deepEqual(resumed.birds.seen, w.birds.seen);
    assert.ok(resumed.birds.seen.some((b) => b.id === 'wren'));
    assert.ok(resumed.birds.seen.some((b) => b.id === 'cardinal'));
  }
});

test('old maps gain a bird book and collected gold papers do not pay out twice', () => {
  const store = storage(),
    old = new FrontierWorld(store, 719);
  const save = JSON.parse(store.getItem(FRONTIER_SAVE_KEY));
  delete save.dash;
  delete save.birds;
  store.setItem(FRONTIER_SAVE_KEY, JSON.stringify(save));
  const a = new FrontierWorld(store);
  assert.equal(a.seed, old.seed);
  assert.equal(a.dash.score, 0);
  assert.ok(walk(a, a.surge.source));
  a.save();
  const earned = a.dash.score;
  const b = new FrontierWorld(store);
  assert.ok(walk(b, b.surge.origin));
  assert.equal(b.dash.score, earned);
  assert.equal(b.dash.combo, 0);
  const ids = new Set();
  for (let leg = 1; leg <= 3; leg++) {
    for (const spot of b.birds.spots) {
      const { x, z } = spot;
      Object.assign(b.player, { x, z, y: b.heightAt(x, z) });
      frame(b);
      frame(b);
      ids.add(spot.bird.id);
    }
    if (b.birds.seen.length === b.birds.total) break;
    completeSurvey(b);
    frame(b);
    Object.assign(b.player, b.surge.origin);
    frame(b, { interact: true });
  }
  assert.equal(ids.size, 10);
  assert.equal(b.birds.seen.length, 10);
  b.save();
  const returned = new FrontierWorld(store);
  assert.deepEqual(returned.birds.seen, b.birds.seen);
});
