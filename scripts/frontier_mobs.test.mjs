import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../src/game/frontier/mobs.ts', import.meta.url));
const built = await build({
  entryPoints: [entry],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  write: false,
});
const { MobWorld } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].contents).toString('base64')
);
const point = (x, z) => ({ x, y: 0, z });
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const context = () => ({ player: point(0, 0), refuge: point(-12, 0), heightAt: () => 0, urgent: true });
function advance(world, ctx, time) {
  const events = [];
  for (let n = 0; n < Math.ceil(time * 60); n++) events.push(...world.step(1 / 60, ctx));
  return events;
}
function actor(world, key) {
  const result = world.actors.find((m) => m.id === 'mob:' + key);
  assert.ok(result, 'Missing ' + key);
  return result;
}

test('Claudia answers at close range and leads toward the marked shelter while the chorus lasts', () => {
  const cast = new MobWorld(91),
    ctx = context();
  cast.step(0, ctx);
  const singer = actor(cast, 'stage');
  ctx.player = point(singer.pos.x + 0.8, singer.pos.z);
  cast.step(1 / 60, ctx);
  assert.equal(cast.focus?.kind, 'claudia');
  assert.match(cast.prompt, /chorus/);
  const before = distance(singer.pos, ctx.refuge);
  const [response] = cast.step(1 / 60, { ...ctx, interact: true });
  assert.equal(response.kind, 'chorus');
  assert.equal(response.seconds, 12);
  assert.equal(singer.mode, 'guide');
  assert.deepEqual(advance(cast, { ...ctx, interact: true }, 1.1), []);
  assert(distance(singer.pos, ctx.refuge) < before - 2);
  advance(cast, ctx, 13);
  assert.notEqual(singer.mode, 'guide');
});

test('the filing crew clears the player once and both animals follow before returning to the field', () => {
  const cast = new MobWorld(18),
    ctx = context();
  cast.step(0, ctx);
  const crab = actor(cast, 'crew'),
    friend = actor(cast, 'crew-2');
  ctx.player = point(crab.pos.x, crab.pos.z);
  const [clean] = cast.step(1 / 60, { ...ctx, interact: true, targetId: crab.id });
  assert.equal(clean.kind, 'clean');
  assert.equal(clean.amount, 0.32);
  assert.equal(crab.mode, 'follow');
  assert.equal(friend.mode, 'follow');
  ctx.player = point(friend.pos.x + 4.8, friend.pos.z + 4.5);
  const before = distance(friend.pos, ctx.player);
  assert.deepEqual(advance(cast, { ...ctx, interact: true }, 2.4), []);
  assert(distance(friend.pos, ctx.player) < before - 2);
  ctx.player = point(21, 6);
  advance(cast, ctx, 10);
  ctx.player = point(32, 6);
  cast.step(1 / 60, ctx);
  assert.equal(friend.mode, 'wander');
  assert.equal(cast.focus, null);
});

test('the mask warns before its moving wave; the player can take the splash, jump it or break sight', () => {
  function encounter() {
    const cast = new MobWorld(53),
      ctx = context();
    cast.step(0, ctx);
    const mask = actor(cast, 'spill');
    ctx.player = point(mask.pos.x + 2.9, mask.pos.z);
    cast.step(1 / 60, ctx);
    assert.equal(mask.mode, 'coil');
    assert.match(cast.warning, /mask/);
    return { cast, ctx, mask };
  }
  const hit = encounter();
  assert.deepEqual(advance(hit.cast, hit.ctx, 1.2), []);
  const impacts = advance(hit.cast, hit.ctx, 2.0).filter((e) => e.kind === 'splash');
  assert.equal(impacts.length, 1);
  assert.equal(impacts[0].amount, 0.17);
  assert(impacts[0].dx > 3.8);
  assert.equal(hit.mask.mode, 'rest');
  assert.deepEqual(advance(hit.cast, hit.ctx, 4), []);

  const jump = encounter();
  jump.ctx.player.x = jump.mask.pos.x + 3.55;
  for (let i = 0; i < 100 && jump.mask.mode !== 'pulse'; i++) jump.cast.step(1 / 60, jump.ctx);
  assert.equal(jump.mask.mode, 'pulse');
  // Minty's actual jump arc peaks at 1.36 m. He lands before the entire wave animation finishes.
  const avoided = [];
  for (let i = 0; i < 75; i++) {
    const t = i / 60;
    jump.ctx.player.y = Math.max(0, 6.8 * t - 8.5 * t * t);
    avoided.push(...jump.cast.step(1 / 60, jump.ctx));
  }
  assert.deepEqual(avoided, []);
  const escape = encounter();
  escape.ctx.player.z += 9;
  assert.deepEqual(advance(escape.cast, escape.ctx, 2.5), []);
  assert.notEqual(escape.mask.mode, 'coil');
  const hidden = encounter();
  hidden.ctx.hasLineOfSight = () => false;
  assert.deepEqual(advance(hidden.cast, hidden.ctx, 4), []);
  assert.equal(hidden.cast.warning, '');
});

test('exploring streams small, repeatable casts around the player and keeps out-of-range clicks inert', () => {
  const cast = new MobWorld(173),
    second = new MobWorld(173),
    ctx = context();
  cast.step(0, ctx);
  assert.equal(cast.prompt, '');
  assert.deepEqual(cast.step(1 / 60, { ...ctx, targetId: 'mob:spill', interact: true }), []);
  const seen = new Set();
  for (let n = 1; n <= 20; n++) {
    ctx.player = point(n * 53, n * 8);
    cast.step(1 / 60, ctx);
    second.step(1 / 60, ctx);
    assert(cast.actors.length <= 15);
    for (const a of cast.actors) seen.add(a.kind);
  }
  assert.deepEqual(new Set(['claudia', 'clawd', 'shoggoth']), seen);
  assert.deepEqual(cast.actors.map((a) => a.id).sort(), second.actors.map((a) => a.id).sort());
  assert(!cast.actors.some((a) => a.id === 'mob:stage'));
  ctx.player = point(0, 0);
  cast.step(1 / 60, ctx);
  assert.equal(actor(cast, 'stage').label, 'Claudia');
});
