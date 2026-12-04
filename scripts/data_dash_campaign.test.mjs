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

test('park challenge takes damage by default and saves its optional practice mode independently', () => {
  for (const oldAssist of [true,false]) {
    const load = storage({invincibleMinty:oldAssist,courseWins:[22],runCleared:true});
    const save = load();
    assert([22,23,24,25].every(level=>!save.invincibleIn(level)));
    assert.equal(save.invincibleIn(21),oldAssist);
    assert.equal(save.invincibleIn(26),oldAssist);
    save.toggleParkPractice();
    assert(load().invincibleIn(24));
    assert.equal(load().invincibleMinty,oldAssist);
    assert(load().canEnter(23) && load().runCleared);
  }
});

test('each national park has upper and lower patrols, a reachable two-phase boss and an arena supply', async () => {
  const {getParkLevel,parkArenaStart} = await gameModule('campaign/parksLayouts.ts');
  const {parkPatrols} = await gameModule('campaign/parksPatrols.ts');
  const kinds = new Set();
  for(const n of [22,23,24,25]) {
    const level=getParkLevel(n), gate=parkArenaStart(level.width), patrols=parkPatrols[n];
    assert(level.enemies.length>=8 && level.enemies.length===patrols.length);
    assert(new Set(patrols.map(m=>m.kind)).size>=2);
    assert(patrols.some(m=>m.feet<=416) && patrols.some(m=>m.feet===484));
    assert(patrols[0].x<level.playerStart.x+350);
    assert(patrols.every(m=>m.x+m.span<gate));
    assert(level.papers.some(p=>p.x>gate && p.x<level.boss.x && p.y>420));
    assert(level.boss.x>gate && level.boss.x<level.width && level.boss.hp>=6 && level.boss.phases>=2);
    kinds.add(level.boss.type);
  }
  assert.equal(kinds.size,4);
});

test('the camera and server rack open only when Minty counters their warning, in both phases', async () => {
  const {parkMove} = await gameModule('campaign/parksBossMoves.ts');
  // The graphics calls are chainable. Use real body coordinates and advance the
  // actual move clock so this catches an opening triggered by a timer alone.
  const ink = new Proxy({}, {get: () => () => ink});
  function play(level, late, respond) {
    const player = {x:105,body:{center:{x:105,y:465},left:91,right:119,top:446,bottom:484,velocity:{y:0}}};
    let damage = 0;
    const photos = [];
    const move = parkMove(level, {
      ink, player, boss:{x:430,y:443}, left:0, right:592, floor:484, home:430,
      hurt: points => {damage += points;}, tone() {},
      tell(beat, words) {
        if (level === 22 && beat === 'strike' && photos.at(-1) !== words) photos.push(words);
      },
    });
    move.start(1, late);
    for (let t = 0; t < 5600; t += 16) {
      // The first camera has locked. Lane two is also visibly safe in both rack phases.
      if (respond && t >= 550) {
        player.x = player.body.center.x = 335;
        player.body.left = 321;
        player.body.right = 349;
      }
      const result = move.tick(t,16);
      if (result !== 'running') return {result,damage,photos};
    }
    assert.fail('No outcome for park '+level);
  }
  for (const level of [22,23]) {
    for (const late of [false,true]) {
      const idle = play(level,late,false);
      assert.equal(idle.result,'repeat');
      assert(idle.damage > 0);
      const counter = play(level,late,true);
      assert.equal(counter.result,'open');
      if (level === 22) {
        assert.match(counter.photos[0],/EMPTY FRAME/);
        if (late) assert.match(counter.photos[1],/Caught on film/);
      }
    }
  }
});

test('an exposed park boss only spends a hit on a paper thrown by Minty', async () => {
  const {createParkBoss} = await gameModule('campaign/parksBoss.ts');
  // Phaser display methods chain. Keep the boss state and the reed puzzle's clock real.
  function display(members = {}) {
    const item = new Proxy(members, {get: (obj, key) => key in obj ? obj[key] : () => item});
    return item;
  }
  const data = new Map([['maxHp',8]]);
  const boss = display({active:true,x:4325,y:443,body:display(),
    getData: key => data.get(key),
    setData(key,value) { data.set(key,value); return this; },
    setPosition(x,y) { this.x=x; this.y=y; return this; },
  });
  const player = {active:true,x:4100,body:{center:{x:4100,y:466},bottom:484,top:447}};
  const scene = {
    textures:{exists:()=>true},scale:{displaySize:{width:800}},
    add:{graphics:()=>display(),text:()=>display()},
    physics:{add:{staticImage:()=>display({body:display()}),overlap() {}}},
  };
  const fight = createParkBoss({level:24,config:{width:4500},boss,player,scene,refillEmptyPaperAmmo() {}});
  assert.equal(fight.acceptsHit('paper'),false);
  fight.arm();
  fight.update(0,16,5);
  assert.equal(fight.acceptsHit('paper'),false);
  for (let t=16; t<2000 && data.get('parkBeat')!=='open'; t+=16) fight.update(t,16,5);
  assert.equal(data.get('parkBeat'),'open');
  assert.equal(fight.acceptsHit('stomp'),false);
  assert.equal(fight.acceptsHit('companion'),false);
  assert.equal(fight.acceptsHit('paper'),true);
  assert.equal(fight.acceptsHit('paper'),false);
  fight.retry();
  assert.equal(fight.acceptsHit('paper'),false);
});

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
