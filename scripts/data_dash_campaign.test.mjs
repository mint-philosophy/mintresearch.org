import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

async function gameModule(file) {
  const entry = fileURLToPath(new URL('../src/game/' + file, import.meta.url));
  const {outputFiles} = await build({entryPoints:[entry], format:'esm', bundle:true, write:false});
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const {GameStateManager,tourRoute,CAMPAIGN_END} = await gameModule('state/GameStateManager.ts');
const {oncePerPress} = await gameModule('campaign/touch.ts');

test('a costume change or transformation fires once when Phaser replays key events in one frame', () => {
  let changes = 0;
  const press = oncePerPress(() => changes++);
  const first = {repeat:false}, second = {repeat:false};
  for (const event of [first, first, {repeat:true}, second, first, second]) press(event);
  assert.equal(changes,2);
});

function storage(initial) {
  const map = new Map(initial ? [['data-dash-state',JSON.stringify(initial)]] : []);
  globalThis.localStorage = {getItem:key=>map.get(key) ?? null,setItem:(key,value)=>map.set(key,value)};
  globalThis.window = new EventTarget();
  return () => new GameStateManager();
}

test('an old save keeps its RUN best and assist, and each new chapter advances independently', () => {
  const load = storage({maxLevelUnlocked:7,runBestMs:65432,runCleared:true,invincibleMinty:false});
  const game = load();
  assert(game.canEnter(7) && game.canEnter(22) && game.canEnter(28));
  assert(!game.canEnter(8) && !game.canEnter(23) && !game.canEnter(29));
  game.recordClear(22);
  assert(load().canEnter(23) && !load().canEnter(8) && !load().canEnter(29));
  assert.equal(load().runBestMs,65432);
  assert.equal(load().invincibleMinty,false);
  game.recordClear(26);
  assert(load().ownsOutfit('bush'));
  assert.equal(load().outfit,'classic');
});

test('the combined course requires a final-stage win and preserves earned progress across sessions', () => {
  const load = storage();
  const game = load();
  game.unlockLevel(CAMPAIGN_END);
  assert.equal(game.beginTour(),null);
  game.recordClear(CAMPAIGN_END);
  const start = game.beginTour();
  assert.equal(start.leg,0);
  assert.equal(tourRoute.length,34);
  assert.deepEqual(tourRoute.filter(Boolean),Array.from({length:CAMPAIGN_END},(_,i)=>i+1));
  assert.equal(tourRoute[10],0);
  game.setTour({...start,leg:12,health:78,lives:3,ammo:7,papers:14,score:1520});
  assert.equal(load().beginTour().health,78);
  assert.equal(load().tourWon,false);
  game.finishTour();
  assert.equal(load().tour,null);
  assert.equal(load().tourWon,true);
  const next=load(); next.winOutfit('demon'); next.winOutfit('demon');
  assert.equal(load().outfit,'demon');
  assert.equal(next.cycleOutfit(28),'classic');
  assert.equal(load().outfitFor(28),'classic');
  assert.equal(load().outfitFor(22),'demon');
  next.equip('hippie');
  assert.equal(load().outfit,'demon');
});
