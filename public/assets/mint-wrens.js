/* MINT birds. The shared banner loads this on the site's own top-level pages.
   Birds arrive at different times, weigh up their page habitats, and settle on the
   page's real elements. Later visitors can be caught through the same interactions.
   Catalogs and aspect ratios are JSON records. Art loads a few poses at a time
   for birds that visit. The original Carolina wren has its own art.
   The Aviary reads catches from this browser's mint-bird-dex store. */
(function () {
  'use strict';
  if (window.MintWrens) return;
  window.MintWrens = { version: '4.1.0' };
  if (/[?&]nowrens\b/.test(location.search)) return;

  var NS = 'http://www.w3.org/2000/svg';
  var script = document.currentScript;
  var ROOT = new URL('wrens/', (script && script.src) || (location.origin + '/assets/mint-wrens.js')).href;
  var SIZE = 46;          /* a perched wren's height in pixels */
  var FLY_AREA = 2500;    /* a flying wren's drawn area, so tall and wide frames read the same size */
  var BEAT = 62;          /* ms per wingbeat frame */
  var PUFF_CAP = Infinity, PUFF_STEP = 0.035, PUFF_POSE_AT = 6, DOTE_AT = 15, CHICK_CAP = 28, CHICK_DOTE = 12;
  var EGG_CHANCE = 0.003, BROOD_REST_MS = 90000;
  var lastEggAt = 0;
  var HEART = 'M0 4C-7-2-11-7-6-11C-3-13 0-11 0-8C0-11 3-13 6-11C11-7 7-2 0 4Z';
  var STILL = /[?&]still\b/.test(location.search);

  /* the drawings: ten perched wrens, and the extra poses every wren can take */
  var WRENS = [
    ['wren-flapping', 1.185], ['wren-fluffed', 1.019], ['wren-hopping', 1.185], ['wren-looking-up', 0.7],
    ['wren-peering', 0.906], ['wren-preening', 0.9], ['wren-side', 1.143], ['wren-singing', 0.969],
    ['wren-tiny-hat', 0.8], ['wren-worm', 1.185]
  ];
  var EXTRA = {
    'chick-preening': 0.839, 'chick-puffed': 0.964, 'chick-walking': 0.903, doting: 0.967, eating: 1.111,
    'egg-hatching': 0.719, egg: 0.762, 'fly-belly-down': 1.455, 'fly-belly-mid': 1.818, 'fly-belly-up': 1.088,
    'fly-side-down': 1.616, 'fly-side-mid': 2.105, 'fly-side-up': 1.103, puffed: 1.067
  };
  var FAMILY_VERSION = '?v=20261202-chicks', CATALOG_VERSION = '?v=20261204-world';
  function poseFile(n) { return n + '.webp' + (/^(chick-|egg-hatching$)/.test(n) ? FAMILY_VERSION : ''); }
  function sprite(n, r) { return { n: n, r: r, src: ROOT + poseFile(n) }; }
  var fx = {};
  Object.keys(EXTRA).forEach(function (n) { fx[n] = sprite(n, EXTRA[n]); });
  fx.eating.tip = [0.999, 0.354];
  var BIRDS = new URL('birds/', ROOT.replace(/wrens\/$/, '')).href;
  var voices = {};

  /* The original flock. Regional species join it once their pose dimensions have loaded. */
  var SPECIES = {
    wren: { name: 'Carolina wren', h: 46 },
    cardinal: { name: 'northern cardinal', h: 54, sit: ['idle', 'idle', 'sing'] },
    nuthatch: { name: 'white-breasted nuthatch', h: 46, sit: ['idle'] },
    downy: { name: 'downy woodpecker', h: 50, sit: ['idle', 'idle', 'look'] },
    chickadee: { name: 'chickadee', h: 44, sit: ['idle'] },
    finch: { name: 'double-barred finch', h: 40, sit: ['idle'] },
    cockatoo: { name: 'sulphur-crested cockatoo', h: 70, sit: ['idle'] },
    ganggang: { name: 'gang-gang cockatoo', h: 60, sit: ['idle', 'idle', 'call'] },
    sparrow: { name: 'house sparrow', h: 44, sit: ['idle', 'idle', 'call'] },
    /* the second wave (2 Dec 2026) */
    pygmyowl: { name: 'northern pygmy owl', h: 40, sit: ['idle', 'idle', 'stare'] },
    condor: { name: 'California condor', h: 88, sit: ['idle', 'hunch'] },
    peregrine: { name: 'peregrine falcon', h: 58, sit: ['idle', 'idle', 'lean'] },
    bluebird: { name: 'eastern bluebird', h: 46, sit: ['idle'] },
    stellersjay: { name: 'Steller\u2019s jay', h: 56, sit: ['idle', 'idle', 'acorn'] },
    bluejay: { name: 'blue jay', h: 56, sit: ['idle', 'idle', 'peanut'] },
    fairywren: { name: 'superb fairy-wren', h: 40, sit: ['idle'] },
    rosella: { name: 'western rosella', h: 52, sit: ['idle', 'idle', 'seed'] },
    canyonwren: { name: 'canyon wren', h: 44, sit: ['idle', 'idle', 'probe'] },
    gnatcatcher: { name: 'blue-grey gnatcatcher', h: 36, sit: ['idle', 'flick'] },
    goose: { name: 'white goose', h: 78, sit: ['idle', 'idle', 'waddle'] },
    barrengoose: { name: 'Cape Barren goose', h: 72, sit: ['idle', 'idle', 'graze'] },
    creeper: { name: 'brown creeper', h: 40, sit: ['idle', 'probe'] },
    chicken: { name: 'hen', h: 62, sit: ['idle', 'idle', 'peck'] },
    mourningdove: { name: 'mourning dove', h: 50, sit: ['idle', 'idle', 'nod'] },
    agoldfinch: { name: 'American goldfinch', h: 40, sit: ['idle', 'idle', 'thistle'] },
    egoldfinch: { name: 'European goldfinch', h: 40, sit: ['idle', 'idle', 'teasel'] }
  };
  window.MintWrens.species = SPECIES;
  /* everything one bird can look like: its perched poses, wingbeats, puffed and doting, egg and chick */
  function wrenKit() {
    function frames(kind) { return ['up', 'mid', 'down', 'mid'].map(function (k) { return fx['fly-' + kind + '-' + k]; }); }
    var k = { sp: 'wren', wings: { side: frames('side'), belly: frames('belly') }, puffed: fx.puffed, doting: fx.doting,
      egg: fx.egg, hatch: fx['egg-hatching'], 'chick-walking': fx['chick-walking'], 'chick-preening': fx['chick-preening'], 'chick-puffed': fx['chick-puffed'], poses: {} };
    WRENS.forEach(function (w) { k.poses[w[0]] = sprite(w[0], w[1]); });
    k.poses.sing = k.poses['wren-singing']; k.poses.idle = k.poses['wren-side'];
    return k;
  }
  function birdKit(sp, m) {
    function s(n) { return m[n] ? { n: n, r: m[n], src: BIRDS + sp + '/' + poseFile(n) } : null; }
    var wings = ['fly-up', 'fly-mid', 'fly-down', 'fly-mid'].map(s), k = { sp: sp, wings: { side: wings }, puffed: s('puffed'), doting: s('doting'),
      egg: s('egg'), hatch: s('egg-hatching'), 'chick-walking': s('chick-walking'), 'chick-preening': s('chick-preening'), 'chick-puffed': s('chick-puffed'), poses: {} };
    Object.keys(m).forEach(function (n) {
      if (!/^(fly-(up|mid|down)|egg(-hatching)?|chick-(walking|preening|puffed)|puffed|doting)$/.test(n)) k.poses[n] = s(n);
    });
    var ok = wings.every(Boolean) && k.puffed && k.doting && k.egg && k.hatch && k['chick-walking'] && k['chick-preening'] && k['chick-puffed'] && k.poses.idle;
    return ok ? k : null;
  }

  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(mq && mq.matches);
  if (mq) { var onMq = function (e) { reduced = e.matches; }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function weighted(list, key, invert) {
    var w = list.map(function (b) { var v = b[key] || 1; return invert ? 1 / v : v; }), r = Math.random() * w.reduce(function (a, v) { return a + v; }, 0);
    for (var i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function shuffled(list) { return list.slice().sort(function () { return Math.random() - 0.5; }); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function spring(t) { return 1 - Math.cos(t * Math.PI * 2.5) * Math.exp(-5 * t); }
  function hyp(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function puffSize(p) { return 1 + PUFF_STEP * p; }
  function restingPose(b) { return b.dote ? b.kit.doting : b.puff >= PUFF_POSE_AT ? b.kit.puffed : b.own; }
  function load(sp) {
    return new Promise(function (ok) {
      var im = new Image(); im.onload = function () { ok(true); }; im.onerror = function () { ok(false); }; im.src = sp.src;
    });
  }
  function loadArrival(c, perched) {
    var frames = perched || reduced || STILL ? [c.own] : Array.from(new Set([c.own].concat(c.kit.wings.side, c.kit.wings.belly || [])));
    return Promise.all(frames.map(load)).then(function (ok) { return ok.every(Boolean); });
  }

  var CSS = [
    '.mint-wrens{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:80}',
    '.mint-wrens .wren{pointer-events:auto;cursor:grab;outline:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '.mint-wrens .wren.held{cursor:grabbing}',
    '.mint-wren-line{display:block;position:relative}',
    '.mint-wren-line>span{position:absolute;top:0;white-space:pre}',
    '.mint-wrens .wren-hit{fill:transparent;stroke:none}',
    '.mint-wrens .wren:focus-visible .wren-hit{stroke:var(--text-1,#333);stroke-width:2.5;stroke-dasharray:1 6;stroke-linecap:round}',
    '.wren-heart{fill:#f27c95;stroke:#3a2a2a;stroke-width:1.4;stroke-linejoin:round;pointer-events:none}',
    '.wren-worm{fill:none;stroke:#e7849a;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 .6px #3a2a2a);pointer-events:none}',
    '.wren-toast{position:fixed;top:calc(var(--banner-h,0px) + 14px);left:50%;transform:translateX(-50%);z-index:85;font:600 14px/1.3 "JetBrains Mono",ui-monospace,monospace;background:var(--bg-0,#f5f1e6);color:var(--text-1,#222);border:1px solid var(--border,#bbb);border-radius:999px;padding:8px 16px;white-space:nowrap;pointer-events:none;transition:opacity .8s}',
    '.wren-toast.gone{opacity:0}',
    '.wren-chick{position:fixed;z-index:85;padding:0;margin:0;border:0;background:none;cursor:pointer;transform-origin:50% 100%}',
    '.wren-chick img{display:block;width:100%;height:100%;pointer-events:none}',
    '.wren-chick-heart{position:fixed;z-index:86;pointer-events:none;overflow:visible}',
    '.bird-say{pointer-events:none}',
    '.bird-shadow{position:fixed;z-index:83;left:0;top:0;width:60vw;height:26vh;border-radius:50%;pointer-events:none;background:radial-gradient(ellipse at center,rgba(20,20,30,.28),rgba(20,20,30,0) 70%)}',
    '.bird-sky{position:fixed;inset:0;z-index:82;pointer-events:none;background:linear-gradient(180deg,rgba(120,180,255,.28),rgba(120,180,255,0) 70%);transition:opacity 1.5s}.bird-sky.gone{opacity:0}',
    '.bird-bit.gold{fill:#f2c43b}',
    '.bird-brawl circle{fill:rgba(190,180,165,.55);stroke:rgba(90,80,70,.35);pointer-events:none}',
    '.bird-gloom{background:rgba(120,130,150,.25);box-shadow:0 0 0 2px rgba(120,130,150,.25)}',
    '.bird-fight{position:fixed;z-index:86;top:calc(var(--banner-h,0px) + 12px);left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 16px;max-width:min(92vw,520px);background:#3a2a2a;color:#fbf8f1;border-radius:14px;font:600 13px/1.35 "JetBrains Mono",ui-monospace,monospace;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:opacity .8s}',
    '.bird-fight b{font-size:18px;letter-spacing:.04em}.bird-fight small{font-weight:400;opacity:.8}.bird-fight.gone{opacity:0}',
    '.bf-bets{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.bf-bets button{font:600 12px "JetBrains Mono",ui-monospace,monospace;padding:7px 12px;border-radius:999px;border:1px solid #fbf8f1;background:transparent;color:#fbf8f1;cursor:pointer;min-height:36px}',
    '.bf-bets button.on{background:#fbf8f1;color:#3a2a2a}.bf-bets button:disabled:not(.on){opacity:.45}',
    '.bird-feeder{display:grid;grid-template-columns:260px minmax(0,1fr);gap:28px;align-items:center;width:min(960px,calc(100% - 48px));margin:24px auto 80px;padding:22px;border:1px solid var(--border,#ccc);border-radius:16px;background:var(--bg-1,#f2eee3);font-family:"JetBrains Mono",ui-monospace,monospace}',
    '.bird-feeder svg{width:100%;height:auto;overflow:visible}',
    '.bf-wire{stroke:#5b4a3a;stroke-width:1.6;fill:none}.bf-branch{fill:#8a5a35;stroke:#3a2a2a;stroke-width:1.8;stroke-linejoin:round}.bf-leaf{fill:#7fa35a;stroke:#3a2a2a;stroke-width:1.4}',
    '.bf-seed-top{fill:none;stroke:rgba(58,42,42,.45);stroke-width:1}.bf-spots circle{fill:none}',
    '.bf-title{font-size:20px;margin:0 0 6px;color:var(--text-bright,#111)}.bf-lead{font-size:13px;line-height:1.55;color:var(--text-2,#555);margin:0 0 14px}',
    '.bf-foods{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}',
    '.bf-food{display:grid;grid-template-columns:16px 1fr;grid-template-rows:auto 6px;gap:4px 8px;align-items:center;text-align:left;padding:9px 10px;border:1px solid var(--border,#ccc);border-radius:10px;background:var(--bg-0,#fff);color:var(--text-1,#333);font:600 12px/1.2 "JetBrains Mono",ui-monospace,monospace;cursor:pointer;min-height:44px}',
    '.bf-food:hover{border-color:var(--accent,#0d7c73)}.bf-swatch{width:16px;height:16px;border-radius:50%;border:1px solid #3a2a2a;grid-row:1/3}',
    '.bf-meter{height:6px;border-radius:3px;background:var(--bg-2,#ddd);overflow:hidden}.bf-meter span{display:block;height:100%;background:var(--accent,#0d7c73);transition:width .4s}',
    '.bf-status{font-size:12px;font-weight:600;color:var(--text-bright,#111);margin:12px 0 6px}.bf-likes{font-size:11px;line-height:1.5;color:var(--text-3,#777);margin:0}',
    '@media (max-width:700px){.bird-feeder{grid-template-columns:1fr;width:calc(100% - 24px);padding:16px}.bird-feeder .bf-art{max-width:220px;margin:0 auto}}',
    '.bird-mark{border-radius:3px;transition:background-color .4s,box-shadow .4s}',
    '.bird-grip{display:inline-block;transform-origin:50% 0;animation:bird-wobble 1.1s ease-in-out infinite}',
    '@keyframes bird-wobble{0%,100%{transform:translateY(0) rotate(0)}30%{transform:translateY(1.5px) rotate(-1.5deg)}70%{transform:translateY(1px) rotate(1.2deg)}}',
    '.bird-stolen{visibility:hidden}',
    '.bird-spell{background:rgba(255,214,90,.6);box-shadow:0 0 0 2px rgba(255,214,90,.6)}',
    '.bird-carried{font-family:"JetBrains Mono",ui-monospace,monospace;text-anchor:middle;dominant-baseline:hanging;pointer-events:none;paint-order:stroke;stroke:var(--bg-0,#f5f1e6);stroke-width:3px}',
    '@media (prefers-reduced-motion:reduce){.bird-grip{animation:none}}',
    '.bird-say rect{fill:#fbf8f1;stroke:#3a2a2a;stroke-width:1.2}',
    '.bird-say text{font:600 11.5px/1 "JetBrains Mono",ui-monospace,monospace;fill:#3a2a2a}',
    '.bird-say.big text{font-size:15px;font-weight:800;letter-spacing:.04em}',
    '.bird-note{font:700 15px/1 system-ui,sans-serif;fill:#6b4bd6;pointer-events:none}',
    '.bird-bit{pointer-events:none;stroke:#3a2a2a;stroke-width:.5}',
    '.bird-bit.chip{fill:#d9b27c}.bird-bit.husk{fill:#3b3b3b}.bird-bit.gumnut{fill:#8a5a2b}',
    '.bird-sound-btn{position:fixed;z-index:84;left:calc(var(--sidebar-w,0px) + 14px);bottom:calc(var(--statusline-h,28px) + 14px);width:38px;height:38px;border-radius:50%;border:1px solid var(--border,#bbb);background:var(--bg-1,#f5f1e6);color:var(--text-1,#333);cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:.55;transition:opacity .3s;padding:0}',
    '.bird-sound-btn:hover,.bird-sound-btn:focus-visible,.bird-sound-btn[aria-pressed="true"]{opacity:1}',
    '.bird-sound-btn svg{width:20px;height:20px}',
    '@media (max-width:760px){.bird-sound-btn{left:12px;bottom:calc(var(--statusline-h,52px) + 12px)}}',
    '@media print{.mint-wrens,.wren-toast,.wren-chick,.wren-chick-heart,.bird-sound-btn{display:none!important}}'
  ].join('\n');

  /* ---- perches: the top edges of headings, pictures, cards and buttons in the page's flow ---------- */
  var PERCH_SEL = 'h1,h2,h3,h4,p,ul,ol,img,picture,button,summary,details,table,pre,blockquote,figure,form,hr,iframe,video,canvas,section,article,main header,' +
    '[class*="card"],[class*="project"],[class*="tile"],[class*="panel"],[class*="box"]';
  var SKIP_SEL = '.mint-wrens,.wren-chick,.sidebar,.mobile-overlay,.statusline,#minty-wrap,#minty-chat,#minty-hud,[aria-hidden="true"],[hidden]';
  function pinned(el) {
    for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.position === 'fixed' || cs.position === 'sticky') return true;
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
      if (e !== el && /(auto|scroll|hidden)/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4)) return true;
    }
    return false;
  }
  function textSpan(el, r) {
    if (!/^H[1-3]$/.test(el.tagName)) return r;
    try {
      var range = document.createRange(); range.selectNodeContents(el);
      var t = range.getBoundingClientRect();
      if (t.width > 20) return { left: t.left, right: t.right, top: Math.min(r.top, t.top), width: t.width };
    } catch (e) { /* fall back to the box */ }
    return r;
  }

  function Flock(cast, small, limit, immediate) {
    var self = this;
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', 'mint-wrens');
    this.svg.setAttribute('aria-label', 'Birds');
    this.svg.setAttribute('role', 'group');
    this.layer = document.createElementNS(NS, 'g');
    this.svg.appendChild(this.layer);
    document.body.appendChild(this.svg);
    this.small = small || 1;
    this.limit = limit;
    this.pending = new Set();
    this.birds = [];
    this.pace = rnd(0.75, 1.35);   /* some visits the birds are busier than others */
    this.timers = {};
    this.findPerches();
    this.feeder = makeFeeder(this);
    var wait = Math.random() < 0.65 ? rnd(250, 2300) : rnd(3500, 13500);
    cast.forEach(function (c, index) {
      self.pending.add(c.kit.sp);
      if (immediate || index === 0) self.arrive(c, true);
      else setTimeout(function () { self.arrive(c, false); }, wait);
      wait += rnd(1100, 7200);
    });
    this.schedule('shuffle'); this.schedule('event'); this.schedule('arrival');
    /* the page moves under them: keep perched wrens on their perches as the layout shifts */
    var t = 0, relayout = function () { clearTimeout(t); t = setTimeout(function () { self.relayout(); }, 250); };
    window.addEventListener('resize', relayout);
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(document.body);
    /* and follow the reader down the page */
    var s = 0;
    window.addEventListener('scroll', function () { clearTimeout(s); s = setTimeout(function () { self.follow(); }, 450); }, { passive: true });
  }

  Flock.prototype.origin = function () { var r = this.svg.getBoundingClientRect(); return { x: r.left, y: r.top }; };
  /* An arrival becomes part of the same touchable, keyboard-accessible flock as the birds
     already on the page. Until its chosen pose has loaded, it takes up no perch or focus stop. */
  Flock.prototype.arrive = function (c, immediate, attempt) {
    var self = this, sp = c.kit.sp;
    this.pending.add(sp);
    loadArrival(c, immediate).then(function (ok) {
      self.pending.delete(sp);
      if (!ok || !self.alive() || self.birds.length >= self.limit || (!immediate && document.hidden)) return;
      function openPerch() {
        var free = self.perches.filter(function (p) { return !p.gone && !p.bird; });
        var visible = free.filter(function (p) { return self.seen(p); });
        return pick(visible.length ? visible : free.slice(0, 12));
      }
      var p = openPerch();
      if (!p) { self.findPerches(); p = openPerch(); }
      if (!p) {
        if ((attempt || 0) < 4) {
          self.pending.add(sp);
          setTimeout(function () { self.arrive(c, immediate, (attempt || 0) + 1); }, rnd(1800, 4000));
        }
        return;
      }
      var b = self.make(c.kit, c.own, Math.random() < 0.5 ? -1 : 1, self.birds.length);
      self.birds.push(b);
      self.colour(b, c.rainbow);
      self.settle(b, p);
      self.meet(b);
      if (immediate || STILL || !self.seen(p)) {
        b.x = p.x; b.y = p.y; self.place(b);
      } else {
        b.x = -9999;
        self.flyIn(b, p);
      }
      if (c.own.n === 'wren-worm') self.giveWorm(b);
      load(c.kit.puffed); load(c.kit.doting);
      if (self.feeder) self.feeder.draw();
      setTimeout(function () { if (self.alive() && !b.away) self.greet(b); }, rnd(3200, 6800));
    });
  };
  /* the boxes a perched wren must not stand in front of: anything with words or pictures in it */
  var BLOCK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,a,span,label,td,th,dt,dd,code,input,textarea,select,svg,img,video,button,summary,pre,blockquote,figure,canvas,iframe,[class*="card"],[class*="tile"]';
  function blockers(o) {
    var out = [], els = document.querySelectorAll(BLOCK_SEL), vw = document.documentElement.clientWidth;
    for (var i = 0; i < els.length && out.length < 4000; i++) {
      var el = els[i];
      if (el.closest(SKIP_SEL)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right < 0 || r.left > vw) continue;
      if (el.tagName === 'IMG' && +getComputedStyle(el).opacity < 0.3) continue;   /* faint watermarks */
      out.push({ el: el, l: r.left - o.x, r: r.right - o.x, t: r.top - o.y, b: r.bottom - o.y });
    }
    return out;
  }
  function clear(x, y, el, boxes) {
    for (var i = 0; i < boxes.length; i++) {
      var q = boxes[i];
      if (q.b <= y - SIZE + 8 || q.t >= y - 3 || q.r <= x - 15 || q.l >= x + 15) continue;
      if (q.el === el || q.el.contains(el) || el.contains(q.el)) continue;
      return false;
    }
    return true;
  }
  Flock.prototype.findPerches = function () {
    var o = this.origin(), list = [], vw = document.documentElement.clientWidth, boxes = blockers(o);
    var els = document.querySelectorAll(PERCH_SEL), n = 0;
    for (var i = 0; i < els.length && n < 600; i++) {
      var el = els[i];
      if (el.closest(SKIP_SEL)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 10 || r.right < 0 || r.left > vw) continue;
      n++;
      if (pinned(el)) continue;
      var s = textSpan(el, r), lo = Math.max(s.left + 18, 8), hi = Math.min(s.right - 18, vw - 8);
      if (hi <= lo) continue;
      var spots = s.width > 420 ? 3 : s.width > 200 ? 2 : 1;
      for (var j = 0; j < spots; j++) {
        var f = (j + rnd(0.2, 0.8)) / spots, x = lo + (hi - lo) * f;
        if (!clear(x - o.x, s.top - o.y, el, boxes)) continue;
        list.push({ el: el, fx: (x - r.left) / Math.max(1, r.width), x: x - o.x, y: s.top - o.y, bird: null });
      }
      /* and the rule under it, if it has one: a bird can hold on to a divider line (2 Dec 2026) */
      if (r.width >= 120 && el.tagName !== 'HR') {
        var cs = getComputedStyle(el);
        if (parseFloat(cs.borderBottomWidth) >= 1 && cs.borderBottomStyle !== 'none') {
          var lx = r.left + r.width * rnd(0.15, 0.85);
          if (lx > 8 && lx < vw - 8) list.push({ el: el, line: true, fx: (lx - r.left) / r.width, x: lx - o.x, y: r.bottom - o.y, bird: null });
        }
      }
    }
    /* not too close together */
    list.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    var kept = (this.perches || []).filter(function (p) { return p.bird && !p.gone; });
    list.forEach(function (p) { if (!kept.some(function (q) { return Math.abs(q.y - p.y) < 30 && Math.abs(q.x - p.x) < 44; })) kept.push(p); });
    this.perches = kept;
  };
  /* re-measure every perch; a perch whose element has gone keeps no bird */
  Flock.prototype.relayout = function () {
    var self = this, o = this.origin();
    this.perches.forEach(function (p) {
      if (!p.el) return;   /* where someone put a wren down */
      if (!p.el.isConnected) { p.gone = true; return; }
      var r = p.el.getBoundingClientRect(), s = textSpan(p.el, r);
      if (r.width < 1) { p.gone = true; return; }
      p.gone = false; p.x = r.left + p.fx * r.width - o.x; p.y = (p.line ? r.bottom : s.top) - o.y;
    });
    this.findPerches();
    this.birds.forEach(function (b) {
      if (b.busy || b.flyingNow || b.away || b.pinned) return;
      if (b.perch && !b.perch.gone) { b.x = b.perch.x; b.y = b.perch.y; self.place(b); return; }
      var p = self.freePerch(b); if (!p) return;
      self.settle(b, p); b.x = p.x; b.y = p.y; self.place(b);
    });
    this.flowKey = ''; this.flowSoon();
  };

  Flock.prototype.make = function (kit, own, face, i) {
    var self = this, g = document.createElementNS(NS, 'g'), pose = document.createElementNS(NS, 'g'), hit = document.createElementNS(NS, 'circle'), im = document.createElementNS(NS, 'image');
    /* each bird its own personality: a touch bigger or smaller, quicker or lazier, chattier, bolder */
    var info = SPECIES[kit.sp], jit = rnd(0.92, 1.08), sz = Math.round(info.h * this.small * jit), bellyPref = [0.7, 0.3, 0.5, 0.8, 0.2, 0.6, 0.4, 0.75, 0.3, 0.55][i % 10];
    var b = { g: g, pose: pose, im: im, own: own, kit: kit, info: info, sz: sz, face: face, x: 0, y: 0, scale: 1, tilt: 0, sy: 1, lean: 0, lift: 0, busy: false, away: false,
      i: i, puffy: [0.7, 0.2, 0.45, 0.15, 0.6, 0.3, 0.75, 0.25, 0.5, 0.35][i % 10], belly: kit.wings.belly ? bellyPref : 0, bellyPref: bellyPref, jit: jit, hit: hit,
      tempo: rnd(0.6, 1.6), chat: rnd(0.4, 1.8), bold: rnd(0.4, 1.6), puff: 0, dote: false, cur: null };
    g.setAttribute('class', 'wren');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', 'A ' + info.name + '. Press it and see what it does.');
    hit.setAttribute('class', 'wren-hit'); hit.setAttribute('r', (sz * 0.52).toFixed(1)); hit.setAttribute('cy', (-sz * 0.48).toFixed(1));
    pose.appendChild(im); g.appendChild(hit); g.appendChild(pose);
    this.layer.appendChild(g);
    this.perched(b, own);
    /* press and let go to puff it up; press and move to carry it anywhere */
    var down = null;
    g.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || b.away) return;
      e.preventDefault(); e.stopPropagation();
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      try { g.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    });
    g.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== down.id) return;
      e.preventDefault();
      if (!down.moved) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 || b.flyingNow) return;
        down.moved = true; self.grab(b);
        var o0 = self.origin(); down.ox = b.x - (e.clientX - o0.x); down.oy = b.y - (e.clientY - o0.y);
      }
      var o = self.origin();
      self.carry(b, e.clientX - o.x + down.ox, e.clientY - o.y + down.oy);
    });
    function up(e) {
      if (!down || e.pointerId !== down.id) return;
      var was = down; down = null;
      e.preventDefault(); e.stopPropagation();
      if (was.moved) self.drop(b); else if (e.type === 'pointerup') self.poke(b);
    }
    g.addEventListener('pointerup', up);
    g.addEventListener('pointercancel', up);
    g.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });
    g.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    g.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); self.poke(b); return; }
      var step = e.shiftKey ? 48 : 12, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d || b.away || b.flyingNow) return;
      e.preventDefault(); e.stopPropagation();
      if (!b.held) self.grab(b, true);
      self.carry(b, b.x + d[0], b.y + d[1]);
      clearTimeout(b.keyDrop); b.keyDrop = setTimeout(function () { self.drop(b); }, 600);
    });
    /* a focused wren stays where the keyboard can find it */
    g.addEventListener('focus', function () { b.focused = true; });
    g.addEventListener('blur', function () { b.focused = false; });
    return b;
  };
  Flock.prototype.perched = function (b, sp) {
    if (b.cur === sp) return; b.cur = sp;
    var w = b.sz * sp.r;
    b.im.setAttribute('href', sp.src);
    b.im.setAttribute('x', (-w / 2).toFixed(1)); b.im.setAttribute('y', (-b.sz + 2).toFixed(1));
    b.im.setAttribute('width', w.toFixed(1)); b.im.setAttribute('height', b.sz);
    if (b.rb) rainbowSync(b);
  };
  function flyArea(b) { return FLY_AREA * (b.sz / SIZE) * (b.sz / SIZE); }
  Flock.prototype.flying = function (b, sp) {
    if (b.cur === sp) return; b.cur = sp;
    var w = Math.sqrt(flyArea(b) * sp.r), h = Math.sqrt(flyArea(b) / sp.r);
    b.im.setAttribute('href', sp.src);
    b.im.setAttribute('x', (-w / 2).toFixed(1)); b.im.setAttribute('y', (-b.sz / 2 - h / 2).toFixed(1));
    b.im.setAttribute('width', w.toFixed(1)); b.im.setAttribute('height', h.toFixed(1));
    if (b.rb) rainbowSync(b);
  };
  /* the rainbow Carolina wren: a rainbow that slides across the drawing, keeping its outlines */
  var RB_N = 0;
  function rainbowDefs(svg) {
    if (svg.querySelector('#mint-rainbow')) return;
    var d = document.createElementNS(NS, 'defs');
    d.innerHTML = '<linearGradient id="mint-rainbow" x1="0" y1="0" x2="1" y2="0.35" spreadMethod="repeat">' +
      ['#ff3b3b', '#ff9f1a', '#ffe23b', '#3bd16f', '#2fb7ff', '#6b5bff', '#e14bff', '#ff3b3b'].map(function (c, i) { return '<stop offset="' + (i / 7).toFixed(3) + '" stop-color="' + c + '"/>'; }).join('') +
      '<animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1 0" dur="2.4s" repeatCount="indefinite"/></linearGradient>';
    svg.insertBefore(d, svg.firstChild);
  }
  function makeRainbow(flock, b) {
    rainbowDefs(flock.svg);
    var id = 'mint-rb-' + (++RB_N), m = document.createElementNS(NS, 'mask'), mi = document.createElementNS(NS, 'image'), r = document.createElementNS(NS, 'rect');
    m.setAttribute('id', id); m.style.maskType = 'alpha'; m.appendChild(mi);
    r.setAttribute('fill', 'url(#mint-rainbow)'); r.setAttribute('mask', 'url(#' + id + ')'); r.style.mixBlendMode = 'color'; r.style.pointerEvents = 'none';
    b.pose.appendChild(m); b.pose.appendChild(r);
    b.rb = { img: mi, rect: r };
  }
  function rainbowSync(b) {
    ['href', 'x', 'y', 'width', 'height'].forEach(function (a) { b.rb.img.setAttribute(a, b.im.getAttribute(a)); if (a !== 'href') b.rb.rect.setAttribute(a, b.im.getAttribute(a)); });
  }
  Flock.prototype.colour = function (b, rainbow) {
    if (b.rb) { b.rb.img.parentNode.remove(); b.rb.rect.remove(); b.rb = null; }
    b.rainbow = !!rainbow;
    if (!b.rainbow) return;
    b.info = { name: 'rainbow Carolina wren', h: SPECIES.wren.h };
    makeRainbow(this, b); b.cur = null; this.perched(b, b.own);
  };
  Flock.prototype.place = function (b) {
    if (!b.flyingNow || b.wasStill) this.flowSoon();
    b.wasStill = !b.flyingNow;
    b.g.setAttribute('transform', 'translate(' + (b.x + (b.dx || 0)).toFixed(1) + ' ' + (b.y + b.lift).toFixed(1) + ')');
    b.pose.setAttribute('transform', 'rotate(' + (b.tilt + b.lean + (b.wob || 0)).toFixed(1) + ') scale(' + (b.face * b.scale).toFixed(3) + ' ' + (b.scale * b.sy * (b.breath || 1) * (b.flipY || 1)).toFixed(3) + ')');
    if (b.carry) b.carry.setAttribute('x', (b.face * b.sz * b.cur.r * 0.42 * b.scale).toFixed(1));
  };
  Flock.prototype.alive = function () { return this.svg.isConnected; };

  /* what can be seen, in screen pixels: the window less the fixed banner, sidebar and status line */
  Flock.prototype.view = function () {
    var v = { lo: 0, hi: document.documentElement.clientWidth, top: 0, bottom: window.innerHeight };
    var ban = document.querySelector('.top-banner'), side = document.querySelector('.sidebar'), st = document.querySelector('.statusline');
    function fixed(e) { return e && getComputedStyle(e).position === 'fixed'; }
    if (fixed(ban)) { var br = ban.getBoundingClientRect(); if (br.bottom > 0 && br.bottom < v.bottom / 2) v.top = br.bottom; }
    if (fixed(side)) { var sr = side.getBoundingClientRect(); if (sr.right > 0 && sr.width > 0 && sr.right < v.hi / 2) v.lo = sr.right; }
    if (fixed(st)) { var tr = st.getBoundingClientRect(); if (tr.top > v.bottom / 2) v.bottom = tr.top; }
    return v;
  };
  Flock.prototype.seen = function (pt) {
    var o = this.origin(), v = this.view(), x = pt.x + o.x, y = pt.y + o.y;
    return x > v.lo + 24 && x < v.hi - 24 && y > v.top + SIZE + 6 && y < v.bottom - 6;
  };
  Flock.prototype.nearest = function (pt) {
    var best = null, d = Infinity;
    this.perches.forEach(function (p) { var e = hyp(p, pt); if (e < d) { d = e; best = p; } });
    return best;
  };
  /* a free perch for b: one that can be seen and is not too near, preferring a short hop */
  Flock.prototype.freePerch = function (b, avoid, within) {
    var self = this, free = this.perches.filter(function (p) { return !p.bird && !p.gone && p !== avoid; });
    var near = free.filter(function (p) { var d = hyp(p, b); return d > 50 && (!within || d < within) && self.seen(p); });
    if (near.length) {
      near.sort(function (p, q) { return hyp(p, b) - hyp(q, b); });
      return pick(near.slice(0, 4));
    }
    if (within) return null;
    var seen = free.filter(function (p) { return self.seen(p); });
    return seen.length ? pick(seen) : null;
  };
  Flock.prototype.leave = function (b) { if (b.perch && b.perch.bird === b) b.perch.bird = null; b.perch = null; };
  Flock.prototype.settle = function (b, p) { this.leave(b); b.perch = p; if (p) p.bird = b; };

  /* ---- flying: an arc from where the bird is, wings beating -------------------------------------- */
  /* how each species flies: the falcon is fast, the condor and the geese slow, the hen barely gets off the ground */
  var SPEED = { peregrine: 0.45, condor: 1.5, goose: 1.3, barrengoose: 1.3, chicken: 1.3, gnatcatcher: 0.8, fairywren: 0.85, agoldfinch: 0.9, egoldfinch: 0.9 };
  var LIFT = { chicken: 0.3, goose: 0.6, barrengoose: 0.6, condor: 1.6, agoldfinch: 1.4, egoldfinch: 1.4 };
  Flock.prototype.walk = function (b, to, opts, done) {
    var self = this, x = b.x, y = b.y, face = to.x >= x ? 1 : -1;
    var walkingPose = b.kit.poses[b.info.actions.find(function (id) { return /stride|walk|run|waddle|step/.test(id); })];
    /* Flightless birds' three travel frames show strides or swimming flippers. */
    var strides = walkingPose ? [b.kit.poses.idle, walkingPose] : b.kit.wings.side;
    var levelChange = Math.abs(to.y - y) > Math.max(24, b.sz / 2);
    b.face = face; b.flyingNow = true;
    this.tween(b, opts.dur || Math.min(3200, 900 + Math.abs(to.x - x) * 3), function (t) {
      var p = to.perch || to, k = ease(t), opacity = 1;
      if (levelChange) {
        b.x = t < 0.5 ? x + face * k * 34 : p.x - face * (1 - k) * 34;
        b.y = t < 0.5 ? y : p.y;
        opacity = Math.abs(2 * t - 1);
      } else {
        b.x = x + (p.x - x) * k; b.y = y + (p.y - y) * k;
      }
      var step = t * Math.PI * 12;
      self.perched(b, strides[Math.floor(t * 18) % strides.length]);
      b.tilt = 3.5 * Math.sin(step); b.lift = -2 * Math.abs(Math.sin(step));
      b.g.style.opacity = opacity * (1 + ((opts.toOp == null ? 1 : opts.toOp) - 1) * t);
    }, function () {
      b.flyingNow = false; b.tilt = 0; b.lift = 0;
      self.perched(b, b.own); self.place(b);
      if (done) done();
    });
  };
  Flock.prototype.flight = function (b, to, opts, done) {
    var self = this;
    opts = opts || {};
    if (b.info.ground) { this.walk(b, to, opts, done); return; }
    var s = { x: b.x, y: b.y, scale: b.scale, op: opts.fromOp == null ? 1 : opts.fromOp };
    var e = { x: to.x, y: to.y, scale: opts.toScale == null ? 1 : opts.toScale, op: opts.toOp == null ? 1 : opts.toOp };
    var dist = hyp(e, s), lift = opts.lift == null ? Math.max(36, Math.min(220, dist * 0.32)) : opts.lift;
    lift *= LIFT[b.kit.sp] || 1;
    var cx = (s.x + e.x) / 2, cy = Math.min(s.y, e.y) - lift, dur = (opts.dur || Math.min(3000, 700 + dist * 1.7)) * (SPEED[b.kit.sp] || 1);
    var wings = b.kit.wings[Math.random() < b.belly ? 'belly' : 'side'], t0 = 0;
    var beat = b.info.regional ? Math.max(33, BEAT * Math.sqrt(b.sz / SIZE)) : BEAT;
    if (b.info.hover) beat = 32;
    b.face = e.x >= s.x ? 1 : -1;
    b.flipY = 1;   /* a hanging nuthatch rights itself as it takes off */
    b.flyingNow = true;
    function frame(now) {
      if (!self.alive()) return;
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur), k = ease(t), u = 1 - k;
      if (to.perch) { e.x = to.perch.x; e.y = to.perch.y; }
      b.x = u * u * s.x + 2 * u * k * cx + k * k * e.x;
      b.y = u * u * s.y + 2 * u * k * cy + k * k * e.y;
      var dx = 2 * u * (cx - s.x) + 2 * k * (e.x - cx), dy = 2 * u * (cy - s.y) + 2 * k * (e.y - cy);
      b.tilt = Math.max(-18, Math.min(18, Math.atan2(dy, Math.abs(dx) + 1) * 57.3 * 0.45)) * b.face;
      b.scale = s.scale + (e.scale - s.scale) * k;
      var n = Math.floor((now - t0) / beat), glide = !b.info.hover && dist > 260 && t > 0.35 && t < 0.7 && (b.info.soar || (n % 12) > 7);
      self.flying(b, wings[glide ? 1 : n % wings.length]);
      b.lift = glide ? 0 : -2.5 * Math.sin(((now - t0) / (beat * 4)) * Math.PI * 2);
      b.sy = 1;
      b.g.style.opacity = (s.op + (e.op - s.op) * k).toFixed(3);
      self.place(b);
      if (t < 1) { requestAnimationFrame(frame); return; }
      b.tilt = 0; b.lift = 0; b.flyingNow = false;
      self.perched(b, b.own);
      self.place(b);
      if (done) done();
    }
    requestAnimationFrame(frame);
  };
  Flock.prototype.tween = function (b, dur, step, done) {
    var self = this, t0 = 0;
    function frame(now) {
      if (!self.alive()) return;
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur);
      step(t); self.place(b);
      if (t < 1) requestAnimationFrame(frame); else if (done) done();
    }
    requestAnimationFrame(frame);
  };
  Flock.prototype.fade = function (b, from, to, dur, done) {
    this.tween(b, dur, function (t) { b.g.style.opacity = (from + (to - from) * t).toFixed(3); }, done);
  };
  Flock.prototype.landHop = function (b, done) {
    this.tween(b, 260, function (t) { b.sy = 1 - 0.12 * Math.sin(t * Math.PI); }, function () { b.sy = 1; if (done) done(); });
  };
  /* go to a perch: flying, or with reduced motion a fade out and in */
  Flock.prototype.go = function (b, to, done, opts) {
    var self = this;
    if (reduced) {
      this.fade(b, 1, 0, 280, function () {
        b.x = to.perch ? to.perch.x + (to.off || 0) : to.x; b.y = to.perch ? to.perch.y : to.y;
        b.face = to.face || (Math.random() < 0.5 ? 1 : -1); self.place(b);
        self.fade(b, 0, 1, 380, done);
      });
      return;
    }
    this.flight(b, to, opts, function () {
      if (to.face) b.face = to.face;
      self.landHop(b, done);
    });
  };
  Flock.prototype.hopTo = function (b, p, done, quiet) {
    var self = this;
    b.busy = true; this.settle(b, p);
    this.go(b, { x: p.x, y: p.y, perch: p }, function () { b.x = p.x; b.y = p.y; self.place(b); b.busy = false; if (!quiet) self.landed(b); if (done) done(); });
  };
  /* after a landing: two wrens close together may fall in love a little */
  Flock.prototype.landed = function (b) {
    var self = this, mate = this.birds.filter(function (o) { return o !== b && !o.busy && !o.away && !o.flyingNow && hyp(o, b) < 70; })[0];
    if (mate && Math.random() < 0.6) {
      b.face = mate.x > b.x ? 1 : -1; mate.face = -b.face; this.place(b); this.place(mate);
      this.hearts(b, 2); setTimeout(function () { self.hearts(mate, 2); }, 250);
    }
  };
  Flock.prototype.toast = function (words) {
    var t = document.createElement('div');
    Array.prototype.forEach.call(document.querySelectorAll('.wren-toast'), function (o) { o.remove(); });
    t.className = 'wren-toast'; t.setAttribute('role', 'status'); t.textContent = words;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('gone'); setTimeout(function () { t.remove(); }, 800); }, 3500);
  };

  /* ---- the page's words flow round a wren that sits on them (Seth, 20 Nov), as they do round Minty:
     each paragraph under a wren is laid out again line by line with Pretext, leaving a gap the shape
     of the wren, and put back exactly as it was once the wren has gone. Only plain paragraphs are
     touched: one with a link, button, picture or code in it is left alone, so nothing on the page
     stops working. Pretext is fetched the first time a wren lands on words. ---------------------------- */
  var PRETEXT = ['https://cdn.jsdelivr.net/npm/@chenglou/pretext@0.0.8/+esm', 'https://esm.sh/@chenglou/pretext@0.0.8'];
  /* 2 Dec 2026 (Seth: "make sure Pretext is applied throughout"): headings and blocks whose words
     carry links, bold, italics or code now flow too. Their inline formatting is kept: each line is
     rebuilt from copies of the original inline elements (a link stays a working link), and the block
     goes back to its original markup once the birds have gone. Only blocks holding other blocks,
     form controls, pictures or a typing animation are left alone. */
  var TEXT_SEL = 'p,li,dd,dt,blockquote,figcaption,td,th,.lead,h1,h2,h3,h4,h5,h6,.subtitle,.hero-sub,.tp-blurb,.pub-blurb';
  var NO_FLOW = 'button,input,select,textarea,details,img,svg,picture,video,canvas,iframe,pre,br,[contenteditable],p,div,ul,ol,li,table,h1,h2,h3,h4,h5,h6,blockquote,section,article,figure,[data-typing],.typing-cursor,.bird-mark';
  var INLINE_OK = /^(A|STRONG|EM|B|I|CODE|KBD|SPAN|ABBR|SUP|SUB|SMALL|MARK|TIME|Q|CITE|U|S|DFN|VAR|SAMP|DEL|INS)$/;
  /* the block's words as one string, with which inline elements each character sits inside */
  function textRuns(el) {
    var text = '', map = [], wraps = [], space = true;
    (function walk(node, chain) {
      for (var c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          var t = c.nodeValue, id = wraps.length; wraps.push(chain);
          for (var i = 0; i < t.length; i++) {
            var ch = t[i];
            if (/\s/.test(ch)) { if (space) continue; ch = ' '; space = true; } else space = false;
            text += ch; map.push(id);
          }
        } else if (c.nodeType === 1) {
          if (!INLINE_OK.test(c.tagName)) throw new Error('block');
          if (getComputedStyle(c).display === 'none') continue;
          /* generated content (a "$" prompt, say) would repeat on every line piece: leave such blocks alone */
          if (['::before', '::after'].some(function (ps) { var ct = getComputedStyle(c, ps).content; return ct && ct !== 'none' && ct !== 'normal'; })) throw new Error('generated');
          var o = c.cloneNode(false); o.removeAttribute('id');
          var h = o.outerHTML, cut = h.lastIndexOf('</');
          walk(c, chain.concat([{ open: cut > 0 ? h.slice(0, cut) : h, close: '</' + c.tagName.toLowerCase() + '>' }]));
        }
      }
    })(el, []);
    while (text.charAt(text.length - 1) === ' ') { text = text.slice(0, -1); map.pop(); }
    return { text: text, map: map, wraps: wraps };
  }
  function richSlice(st, a, z) {
    var out = '', i = a;
    while (i < z) {
      var id = st.map[i], j = i;
      while (j < z && st.map[j] === id) j++;
      var chain = st.wraps[id] || [];
      out += chain.map(function (w) { return w.open; }).join('') + esc(st.text.slice(i, j)) + chain.slice().reverse().map(function (w) { return w.close; }).join('');
      i = j;
    }
    return out;
  }
  var GAP = 8;
  var ptx = null, ptxState = 0;   /* 0 not asked, 1 loading, 2 ready, 3 failed */
  function loadPretext(then) {
    if (ptxState >= 1) { if (ptxState === 2) then(); return; }
    ptxState = 1;
    var i = 0;
    (function next() {
      if (i >= PRETEXT.length) { ptxState = 3; return; }
      import(PRETEXT[i++]).then(function (m) {
        if (typeof m.prepareWithSegments !== 'function' || typeof m.layoutNextLine !== 'function') return next();
        ptx = m; ptxState = 2;
        (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(then);
      }, next);
    })();
  }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function mintyOn(r) {
    var m = document.getElementById('minty-sprite'); if (!m) return false;
    var q = m.getBoundingClientRect();
    return q.width > 0 && q.right > r.left - 20 && q.left < r.right + 20 && q.bottom > r.top - 20 && q.top < r.bottom + 20;
  }

  Flock.prototype.flowSoon = function () {
    var self = this;
    if (this.flowAsk) return;
    this.flowAsk = true;
    requestAnimationFrame(function () { self.flowAsk = false; self.flow(); });
  };
  /* where each sitting wren is, in screen pixels, as an ellipse round its drawing */
  Flock.prototype.obstacles = function () {
    var o = this.origin(), out = [];
    this.birds.forEach(function (b) {
      if (b.away || (b.flyingNow && !b.held) || !b.cur || b.noFlow) return;
      var sc = b.scale * (b.breath || 1), h = (b.held ? Math.sqrt(flyArea(b) / b.cur.r) : b.sz) * sc, w = (b.held ? Math.sqrt(flyArea(b) * b.cur.r) : b.sz * b.cur.r) * sc;
      var cx = b.x + (b.dx || 0) + o.x, bottom = b.y + o.y + (b.held ? -b.sz / 2 * sc + h / 2 : 0);
      var top = bottom - h;
      if ((b.flipY || 1) < 0) { top = bottom; bottom = bottom + h; }
      out.push({ l: cx - w / 2, r: cx + w / 2, t: top, b: bottom, cx: cx, cy: (top + bottom) / 2, rx: w / 2 * 0.86, ry: h / 2 * 0.92 });
    });
    return out;
  };
  Flock.prototype.flow = function () {
    if (!this.alive()) return;
    var self = this, obs = this.obstacles();
    this.flowing = this.flowing || [];
    var key = obs.map(function (q) { return [q.l, q.t, q.r, q.b].map(Math.round).join(','); }).join(';');
    if (key === this.flowKey) return;
    this.flowKey = key;
    /* the paragraphs under each wren */
    var found = [];
    obs.forEach(function (q) {
      if (q.b < 0 || q.t > window.innerHeight || q.r < 0 || q.l > window.innerWidth) return;
      [[q.cx, q.cy], [q.cx - q.rx * 0.6, q.cy], [q.cx + q.rx * 0.6, q.cy], [q.cx, q.t + 4], [q.cx, q.b - 4]].forEach(function (pt) {
        var els = document.elementsFromPoint(pt[0], pt[1]);
        for (var i = 0; i < els.length; i++) {
          var el = els[i].closest && els[i].closest(TEXT_SEL);
          if (!el || el.closest(SKIP_SEL) || el.closest('.top-banner,nav,form,[contenteditable]')) continue;
          if (found.indexOf(el) < 0) found.push(el);
          break;
        }
      });
    });
    var blocks = this.flowing.filter(function (st) { return st.el.isConnected; });
    found.forEach(function (el) { if (!blocks.some(function (st) { return st.el === el; })) blocks.push({ el: el, fresh: true }); });
    if (!blocks.length) { this.flowing = []; return; }
    if (ptxState !== 2) {
      if (blocks.some(function (st) { return st.fresh; })) loadPretext(function () { self.flowKey = ''; self.flowSoon(); });
      return;
    }
    var keep = [];
    blocks.forEach(function (st) {
      var el = st.el;
      if (st.lastHTML != null && el.innerHTML !== st.lastHTML) return;   /* someone else (Minty) rewrote it: let it be */
      var r = el.getBoundingClientRect();
      var hits = obs.filter(function (q) { return q.b > r.top && q.t < r.bottom && q.r > r.left && q.l < r.right; });
      if (!hits.length || mintyOn(r)) {
        if (st.orig != null) { el.innerHTML = st.orig; }
        return;
      }
      if (st.fresh) {
        if (el.matches('[data-typing]') || el.querySelector(NO_FLOW) || el.querySelector('span[style*="display:block"]')) return;
        var runs; try { runs = textRuns(el); } catch (e) { return; }
        var text = runs.text, cs = getComputedStyle(el);
        st.text = text; st.map = runs.map; st.wraps = runs.wraps;
        if (text.length < 12 || /flex|grid/.test(cs.display) || r.width < 80) return;
        var ls = parseFloat(cs.letterSpacing) || 0;
        try {
          st.prepared = ptx.prepareWithSegments(text, cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, ls ? { letterSpacing: ls } : undefined);
        } catch (e) { return; }
        st.lh = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.5 : parseFloat(cs.lineHeight);
        st.padL = parseFloat(cs.paddingLeft) || 0; st.padR = parseFloat(cs.paddingRight) || 0; st.padT = parseFloat(cs.paddingTop) || 0;
        st.orig = el.innerHTML; st.fresh = false;
      }
      var html = self.layout(st, r, hits);
      if (html !== st.lastHTML) { el.innerHTML = html; st.lastHTML = el.innerHTML; }
      keep.push(st);
    });
    this.flowing = keep;
  };
  /* lay the paragraph out line by line, each line in the gaps the wrens leave */
  Flock.prototype.layout = function (st, r, hits) {
    var left = r.left + st.padL, cw = r.width - st.padL - st.padR, top = r.top + st.padT, lh = st.lh;
    var cursor = { segmentIndex: 0, graphemeIndex: 0 }, out = [], y = 0, done = false, pos = 0;
    for (var n = 0; n < 400 && !done; n++) {
      var lt = top + y, lb = lt + lh, cuts = [];
      hits.forEach(function (q) {
        var a = Math.max(lt, q.cy - q.ry), z = Math.min(lb, q.cy + q.ry);
        if (z <= a) return;
        var dy = Math.min(Math.abs(lt - q.cy), Math.abs(lb - q.cy)); if (lt <= q.cy && lb >= q.cy) dy = 0;
        var half = q.rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (q.ry * q.ry)));
        cuts.push([q.cx - half - GAP - left, q.cx + half + GAP - left]);
      });
      cuts.sort(function (a, b) { return a[0] - b[0]; });
      var spans = [], from = 0;
      cuts.forEach(function (c) { if (c[0] > from) spans.push([from, Math.min(c[0], cw)]); from = Math.max(from, c[1]); });
      if (from < cw) spans.push([from, cw]);
      spans = spans.filter(function (sp) { return sp[1] - sp[0] >= 36; });
      if (!cuts.length) spans = [[0, cw]];
      var parts = '';
      for (var k = 0; k < spans.length; k++) {
        var line = null;
        try { line = ptx.layoutNextLine(st.prepared, cursor, spans[k][1] - spans[k][0]); } catch (e) { line = null; }
        if (!line) { done = true; break; }
        var at = st.text.indexOf(line.text, pos); if (at < 0) at = pos;
        parts += '<span style="left:' + spans[k][0].toFixed(1) + 'px">' + richSlice(st, at, at + line.text.length) + '</span>';
        pos = at + line.text.length;
        cursor = line.end;
      }
      if (!parts && done) break;
      out.push('<span class="mint-wren-line" style="height:' + lh + 'px">' + parts + '</span>');
      y += lh;
    }
    return out.join('');
  };

  /* ---- the worm: the wren that has one holds it in its beak, where it wriggles; a while later it
     gets gulped down, and later still the wren finds another ------------------------------------- */
  Flock.prototype.giveWorm = function (b) {
    var sp = fx.eating, self = this;
    b.eat = sp; b.own = sp; if (!b.flyingNow && !b.puff) { this.perched(b, sp); this.place(b); }
    if (!b.worm) {
      b.worm = document.createElementNS(NS, 'path'); b.worm.setAttribute('class', 'wren-worm');
      b.pose.appendChild(b.worm);
    }
    b.wormLen = 1;
    clearTimeout(b.wormT);
    b.wormT = setTimeout(function () { self.gulp(b); }, rnd(7000, 14000));
    if (!this.wriggling) {
      this.wriggling = true;
      requestAnimationFrame(function f(now) {
        if (!self.alive()) return;
        if (!self.wriggle(now)) { self.wriggling = false; return; }
        requestAnimationFrame(f);
      });
    }
  };
  Flock.prototype.wriggle = function (now) {
    var any = false, vis = !document.hidden;
    this.birds.forEach(function (b) {
      if (!b.worm) return;
      var on = b.wormLen > 0 && b.cur === b.eat;
      b.worm.style.display = on ? '' : 'none';
      if (!on) return;
      any = true;
      if (!vis) return;
      var w = b.sz * b.eat.r, tx = -w / 2 + b.eat.tip[0] * w - 2, ty = -b.sz + 2 + b.eat.tip[1] * b.sz, L = 16 * b.wormLen, n = 8, d = 'M' + tx.toFixed(1) + ' ' + ty.toFixed(1);
      var amp = reduced ? 1 : 2.6, sp = reduced ? 500 : 160;
      for (var i = 1; i <= n; i++) {
        var s = i / n, x = tx + 3 * s + amp * s * Math.sin(now / sp + i * 1.1), y = ty + L * s;
        d += 'L' + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      b.worm.setAttribute('d', d);
    });
    return any;
  };
  Flock.prototype.gulp = function (b) {
    var self = this;
    if (!this.alive()) return;
    if (b.busy || b.flyingNow || b.puff) { b.wormT = setTimeout(function () { self.gulp(b); }, 3000); return; }
    b.busy = true;
    this.tween(b, reduced ? 1400 : 1100, function (t) {
      b.wormLen = Math.max(0, 1 - t * 1.15);
      b.sy = reduced ? 1 : 1 - 0.07 * Math.sin(t * Math.PI * 3) * t;
      b.tilt = reduced ? 0 : -8 * Math.sin(t * Math.PI) * b.face;
    }, function () {
      b.sy = 1; b.tilt = 0; b.wormLen = 0; b.busy = false; self.place(b);
      self.wormLater(b);
    });
  };
  Flock.prototype.noWorm = function (b) { if (b.worm && b.wormLen > 0) { b.wormLen = 0; clearTimeout(b.wormT); } };
  Flock.prototype.wormLater = function (b) {
    var self = this;
    if (!b.worm) return;
    clearTimeout(b.wormT);
    b.wormT = setTimeout(function () { if (self.alive()) self.giveWorm(b); }, rnd(25000, 50000));
  };

  /* ---- left alone: shuffling about ----------------------------------------------------------------- */
  Flock.prototype.turn = function (b) {
    var self = this, was = b.busy;
    if (reduced) { b.face = -b.face; this.place(b); return; }
    b.busy = true;
    var flipped = false;
    this.tween(b, 300, function (t) {
      b.lift = -6 * Math.sin(t * Math.PI); b.sy = 1 - 0.08 * Math.sin(t * Math.PI * 2);
      if (!flipped && t > 0.5) { flipped = true; b.face = -b.face; }
    }, function () { b.lift = 0; b.sy = 1; b.busy = was && !!b.puff; self.place(b); });
  };
  /* a puffed-up wren is never quite still: it sways, shifts from foot to foot and breathes */
  Flock.prototype.fidget = function () {
    var self = this;
    if (this.fidgeting) return; this.fidgeting = true;
    requestAnimationFrame(function f(now) {
      if (!self.alive()) return;
      var any = false;
      self.birds.forEach(function (b) {
        if (!b.puff || b.flyingNow || reduced) { if (b.wob || b.dx || (b.breath && b.breath !== 1)) { b.wob = b.dx = 0; b.breath = 1; self.place(b); } return; }
        any = true;
        var k = Math.min(1, b.puff / 9);
        b.wob = k * 5 * Math.sin(now / 520 + b.i * 1.7);
        b.dx = k * (5 * Math.sin(now / 1300 + b.i) + 1.5 * Math.sin(now / 260 + b.i));
        b.breath = 1 + k * 0.03 * Math.sin(now / 380 + b.i);
        self.place(b);
      });
      if (any) requestAnimationFrame(f); else self.fidgeting = false;
    });
  };
  Flock.prototype.idle = function () {
    var self = this;
    return this.birds.filter(function (b) { return !b.busy && !b.trick && !b.away && !b.puff && !b.focused && !b.stay && self.seen(b); });
  };
  /* A visiting player borrows the actual perched bird. Its own SVG carries the same
     wingbeats, name and colours across the edge of the canvas and back to a perch. */
  Flock.prototype.visitGame = function (canvas) {
    if (reduced || document.hidden) return null;
    var f = this, rect = canvas.getBoundingClientRect(), o = f.origin();
    if (rect.width < 1 || rect.bottom < 40 || rect.top > innerHeight - 40) return null;
    if (f.birds.some(function (b) { return b.g.hasAttribute('data-data-dash-visitor'); })) return null;
    var candidates = f.idle().filter(function (b) {
      var x = o.x + b.x, y = o.y + b.y - b.sz / 2;
      return b.perch && !b.perch.gone && !b.info.ground && !b.held && !b.pinned && !b.sleeping &&
        (x < rect.left + 12 || x > rect.right - 12 || y < rect.top + 12 || y > rect.bottom - 12);
    });
    if (!candidates.length) return null;
    var b = pick(candidates), home = b.perch, returned = false, scale = b.scale;
    b.busy = b.flyingNow = true;
    b.g.dataset.dataDashVisitor = b.kit.sp;
    b.g.style.pointerEvents = 'none';
    var hit = b.g.querySelector('.wren-hit');
    if (hit) hit.style.pointerEvents = 'none';
    b.g.setAttribute('tabindex', '-1');
    /* Keep the home perch occupied so it follows a reflow and nobody takes it mid-flight. */
    f.flowSoon();
    return {
      species: b.info.name, x: o.x + b.x, y: o.y + b.y - b.sz / 2,
      move: function (x, y, time, size) {
        if (returned) return;
        var origin = f.origin(), nx = x - origin.x;
        if (Math.abs(nx - b.x) > 0.35) b.face = nx > b.x ? 1 : -1;
        b.scale = scale * size; b.x = nx; b.y = y - origin.y + b.sz * b.scale / 2;
        b.lift = 0; b.flipY = 1;
        f.flying(b, b.kit.wings.side[Math.floor(time / BEAT) % b.kit.wings.side.length]);
        f.place(b);
      },
      leave: function () {
        if (returned) return;
        returned = true;
        delete b.g.dataset.dataDashVisitor;
        b.g.style.pointerEvents = '';
        if (hit) hit.style.pointerEvents = '';
        b.g.setAttribute('tabindex', '0');
        var perch = home && !home.gone && (!home.bird || home.bird === b) ? home : f.freePerch(b);
        if (!perch) { f.leave(b); b.busy = b.flyingNow = false; b.scale = scale; f.flyOff(b); return; }
        f.settle(b, perch);
        f.flight(b, { x: perch.x, y: perch.y, perch: perch }, { toScale: scale, dur: 1100 }, function () {
          b.busy = false; f.landed(b); f.flowSoon();
        });
      }
    };
  };
  Flock.prototype.shuffle = function () {
    var self = this, puffed = this.birds.filter(function (b) { return b.puff && !b.flyingNow && !b.held && self.seen(b); });
    if (puffed.length && Math.random() < 0.5) { this.turn(pick(puffed)); return; }
    var idle = this.idle(); if (!idle.length) return;
    var b = weighted(idle, 'tempo'), p = Math.random() < 0.8 && this.freePerch(b, null, 520);
    if (b.kit.sp === 'nuthatch' && !reduced && Math.random() < 0.35 && this.hang(b)) return;
    if (this.feeder && this.feeder.inView() && Math.random() < 0.35 && this.feed(b)) return;
    if (p && !reduced) this.hopTo(b, p); else this.turn(b);
  };
  /* after scrolling: if no wren can be seen, one or two fly in from the side to perches in view */
  Flock.prototype.follow = function () {
    var self = this;
    if (!this.alive() || STILL || document.hidden) return;
    var seen = this.birds.filter(function (b) { return !b.away && self.seen(b); }).length, want = Math.min(2, this.birds.length);
    if (seen >= want) return;
    var off = shuffled(this.birds.filter(function (b) { return !b.away && !b.busy && !b.pinned && !b.puff && !b.focused && !b.stay && !self.seen(b); }));
    off.slice(0, want - seen).forEach(function (b, i) {
      setTimeout(function () { self.flyIn(b); }, 200 + i * 700 + rnd(0, 500));
    });
  };
  Flock.prototype.flyIn = function (b, perch) {
    var self = this, p = perch || this.freePerch(b);
    if (!p || b.busy || b.away || this.seen(b)) return;
    this.settle(b, p);
    b.busy = true;
    var done = function () { b.x = p.x; b.y = p.y; self.place(b); b.busy = false; self.landed(b); };
    if (reduced) { b.g.style.opacity = '0'; b.x = p.x; b.y = p.y; this.place(b); this.fade(b, 0, 1, 700, done); return; }
    var o = this.origin(), v = this.view(), lo = v.lo - o.x, hi = v.hi - o.x, fromLeft = Math.abs(p.x - lo) < Math.abs(hi - p.x);
    b.x = fromLeft ? lo - 50 : hi + 50; b.y = b.info.ground ? p.y : p.y - rnd(60, 160); b.scale = 1; b.g.style.opacity = '1';
    this.place(b);
    this.flight(b, { x: p.x, y: p.y, perch: p }, { lift: rnd(20, 60) }, function () { self.landHop(b, done); });
  };

  /* ---- clicked ----------------------------------------------------------------------------------- */
  /* every click or tap plumps it up a little more (Seth, 20 Nov: tapping must plump them up) */
  Flock.prototype.poke = function (b) {
    if (b.away || b.flyingNow || b.held) return;
    if (b.busy && !b.puff) return;
    this.puffUp(b);
  };

  /* ---- carried: picked up, it flutters in your hand; put down, it stays there ---------------------- */
  Flock.prototype.grab = function (b, quiet) {
    if (b.sleeping) this.wake(b, true);
    this.letGo(b); b.flipY = 1; b.pinned = false;
    clearTimeout(b.keyDrop);
    this.leave(b);
    b.held = true; b.busy = true; b.stay = true;
    b.g.classList.add('held');
    b.g.style.opacity = '1';
    var self = this;
    if (quiet || reduced || b.flutter || b.info.ground) return;
    var wings = b.kit.wings.side, t0 = 0;
    b.flutter = true;
    requestAnimationFrame(function f(now) {
      if (!self.alive()) return;
      if (!b.held) { b.flutter = false; b.lift = 0; self.perched(b, restingPose(b)); self.place(b); return; }
      if (!t0) t0 = now;
      self.flying(b, wings[Math.floor((now - t0) / BEAT) % wings.length]);
      b.lift = -2 * Math.sin(((now - t0) / (BEAT * 4)) * Math.PI * 2);
      self.place(b);
      requestAnimationFrame(f);
    });
  };
  Flock.prototype.carry = function (b, x, y) {
    var o = this.origin(), v = this.view();
    b.x = Math.max(v.lo - o.x + 16, Math.min(v.hi - o.x - 16, x));
    b.y = Math.max(-o.y + 8 + SIZE, y);
    if (x > b.x + 1 || x < b.x - 1) b.face = x > b.x ? 1 : -1;
    this.place(b); this.flowSoon();
  };
  Flock.prototype.drop = function (b) {
    var self = this;
    if (!b.held) return;
    clearTimeout(b.keyDrop);
    b.held = false; b.g.classList.remove('held');
    var p = { el: null, x: b.x, y: b.y, bird: null };
    this.perches.push(p); this.settle(b, p);
    if (!b.flutter) { this.perched(b, restingPose(b)); }
    b.lift = 0; this.place(b);
    var after = function () { b.busy = !!b.puff; self.flowSoon(); };
    if (reduced) after(); else this.landHop(b, after);
    this.flowSoon();
  };
  Flock.prototype.puffUp = function (b) {
    if (b.sleeping) this.wake(b);
    var self = this;
    if (b.busy && !b.puff) return;
    /* a bird with a grudge, or a hungry one, won't always be plumped */
    if (!b.puff && !this.tame && ((b.mem && b.mem.bond < -3 && Math.random() < 0.5) || (this.angry(b) && Math.random() < 0.5))) {
      this.speak(b, 'cross');
      this.turn(b); return;
    }
    if (b.mem) memPut(b.kit.sp, function (r) { r.plumps++; r.bond = Math.min(10, r.bond + 0.05); });
    this.cheer(b);
    b.busy = true;
    clearTimeout(b.deflate);
    b.deflate = setTimeout(function () { self.deflate(b); }, 6000);
    this.noWorm(b);
    if (b.puff < PUFF_CAP) {
      b.puff++;
      this.perched(b, restingPose(b));
      this.resize(b, puffSize(b.puff));
      this.fidget();
      this.sound(b, 'puff', { level: b.puff, vol: 0.28 });
      if (b.puff === 1 && b.kit.sp !== 'chickadee') this.speak(b, 'plump');
      if ((Date.now() - lastEggAt >= BROOD_REST_MS && Math.random() < EGG_CHANCE) || /[?&]egg\b/.test(location.search)) this.layEgg(b);
    } else {
      this.resize(b, b.scale + 0.06, true);
      if (b.kit.sp === 'cockatoo' && Math.random() < 0.3) this.say(b, 'SQUAWK!', true);
    }
    /* a chickadee's alarm call gets one more "dee" for every puff */
    if (b.kit.sp === 'chickadee') { this.say(b, dees(Math.min(24, 1 + b.puff))); this.sound(b, 'call', { rate: 1 + 0.04 * b.puff, max: 1.1, vol: 0.4 }); }
    var doteAt = (b.rainbow ? 21 : TRUST[b.kit.sp] || DOTE_AT) - (b.mem && b.mem.bond > 5 ? 2 : b.mem && b.mem.bond > 2 ? 1 : 0);
    b.maxPuff = Math.max(b.maxPuff || 0, b.puff);
    if (b.dote && b.kit.sp === 'sparrow') this.grade(b);
    if (b.puff >= doteAt) { if (!b.dote) this.dote(b); else if (b.puff % 3 === 0) this.hearts(b, 2); }
    this.trust(b);
  };
  Flock.prototype.resize = function (b, to, back) {
    var self = this, from = b.scale;
    if (reduced) { this.tween(b, 220, function (t) { b.scale = from + (to - from) * t; }, back && function () { b.scale = from; self.place(b); }); return; }
    this.tween(b, back ? 380 : 520, function (t) {
      b.scale = back ? from + (to - from) * Math.sin(t * Math.PI) : from + (to - from) * spring(t);
      b.sy = 1 + 0.04 * Math.sin(t * Math.PI * 3) * (1 - t);
    }, function () { b.sy = 1; if (!back) b.scale = to; });
  };
  Flock.prototype.dote = function (b) {
    if (b.kit.sp !== 'chickadee') this.sound(b, 'call', { vol: 0.5 });
    b.dote = true;
    this.perched(b, b.kit.doting); this.place(b);
    this.hearts(b, 6);
  };
  Flock.prototype.deflate = function (b) {
    var self = this;
    if (!this.alive()) return;
    if (b.puff > 0) b.puff = Math.max(0, b.puff - Math.max(1, Math.ceil(b.puff / 8)));   /* big birds let the air out faster */
    if (b.dote && b.puff < DOTE_AT) b.dote = false;
    this.perched(b, restingPose(b));
    if (!b.puff) {
      this.resize(b, 1); this.perched(b, b.own); b.busy = false; b.told = 0; b.caughtNow = false; this.wormLater(b);
      /* plumped a long way: once it is back to size, it does its secret trick */
      if (b.secretPending) { b.secretPending = false; setTimeout(function () { if (self.alive() && !b.away && !b.puff) self.secret(b); }, 700); }
      return;
    }
    this.resize(b, puffSize(b.puff));
    b.deflate = setTimeout(function () { self.deflate(b); }, 900);
  };
  Flock.prototype.hearts = function (b, n) {
    var self = this, top = b.y - b.sz * b.scale - 2;
    for (var i = 0; i < n; i++) (function (i) {
      setTimeout(function () {
        if (!self.alive()) return;
        var h = document.createElementNS(NS, 'path'), x0 = b.x + rnd(-14, 14), sway = rnd(8, 16) * (i % 2 ? 1 : -1), size = rnd(1.2, 1.7), t0 = 0;
        h.setAttribute('d', HEART); h.setAttribute('class', 'wren-heart');
        self.layer.appendChild(h);
        var rise = reduced ? 8 : rnd(55, 85), dur = reduced ? 1600 : rnd(1500, 2100);
        (function frame(now) {
          if (!t0) t0 = now;
          var t = Math.min(1, (now - t0) / dur), x = x0 + (reduced ? 0 : sway * Math.sin(t * Math.PI * 2)), y = top - rise * t;
          var sc = size * (reduced ? 1 : 0.5 + 0.5 * Math.min(1, t * 4));
          h.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + sc.toFixed(2) + ')');
          h.style.opacity = (t < 0.15 ? t / 0.15 : t > 0.6 ? (1 - t) / 0.4 : 1).toFixed(2);
          if (t < 1) requestAnimationFrame(frame); else h.remove();
        })(performance.now());
      }, i * (reduced ? 220 : 160));
    })(i);
  };

  /* ---- the rare egg: a puffed wren lays it, it wobbles and hatches, and the chick walks out towards
     you, getting bigger. Click it and it preens and puffs up. Left alone for 8 s it walks off. ------- */
  var hatching = false;
  Flock.prototype.layEgg = function (b) {
    var self = this;
    if (hatching || document.querySelector('.wren-chick')) return;
    hatching = true;
    lastEggAt = Date.now();
    var motion = import(BIRDS + 'chick-motion.js').then(function (m) { return m.chickGait(b.kit.sp); }).catch(function () { return null; });
    this.speak(b, 'egg');
    var egg = document.createElementNS(NS, 'image'), eh = Math.max(12, Math.round(b.sz * 0.33)), side = b.face > 0 ? -1 : 1, ex = b.x + side * b.sz * 0.44, ey = b.y;
    function show(sp, h) { egg.setAttribute('href', sp.src); egg.setAttribute('width', (h * sp.r).toFixed(1)); egg.setAttribute('height', h); egg.setAttribute('x', (-h * sp.r / 2).toFixed(1)); egg.setAttribute('y', -h); }
    var holder = document.createElementNS(NS, 'g'); holder.appendChild(egg);
    show(b.kit.egg, eh);
    this.layer.insertBefore(holder, this.layer.firstChild);
    var t0 = 0, dur = reduced ? 2600 : 2400;
    (function frame(now) {
      if (!self.alive()) { hatching = false; return; }
      if (!t0) t0 = now;
      var e = now - t0, t = Math.min(1, e / dur), rot = 0, sc = 1, op = 1;
      if (reduced) op = Math.min(1, e / 400);
      else {
        sc = Math.min(1, e / 260) * (e < 260 ? 1.2 : 1);
        if (e > 700) rot = 14 * Math.sin((e - 700) / 85) * Math.max(0, 1 - (e - 700) / 1700);
      }
      if (t > 0.72 && egg.getAttribute('href') === b.kit.egg.src) { show(b.kit.hatch, eh * 1.35); self.sound(b, 'crack', { vol: 0.45 }); }
      holder.setAttribute('transform', 'translate(' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ') rotate(' + rot.toFixed(1) + ') scale(' + sc.toFixed(2) + ')');
      holder.style.opacity = op;
      if (t < 1) { requestAnimationFrame(frame); return; }
      var o = self.origin();
      setTimeout(function () { holder.remove(); }, 300);
      new Chick(self, b, ex + o.x, ey + o.y, eh, motion);
    })(performance.now());
  };

  function Chick(flock, mother, sx, sy, h0, motion) {
    var self = this;
    this.flock = flock; this.mother = mother; this.kit = mother.kit; this.puff = 0; this.scale = 1;
    motion.then(function (gait) { self.gait = gait; });
    var el = this.el = document.createElement('button'), img = this.img = document.createElement('img');
    el.type = 'button'; el.className = 'wren-chick'; el.setAttribute('aria-label', 'A ' + SPECIES[mother.kit.sp].name + ' chick has hatched. Press to make it preen and puff up.');
    img.alt = ''; el.appendChild(img); document.body.appendChild(el);
    this.sprite(this.kit['chick-walking']);
    el.addEventListener('click', function (e) { e.stopPropagation(); self.poke(); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); self.leave(); } });
    var h1 = Math.min(280, window.innerHeight * 0.42), x1 = window.innerWidth / 2, y1 = window.innerHeight - 40;
    this.x = sx; this.y = sy; this.h = h0; this.face = x1 < sx ? -1 : 1;
    if (reduced) { this.x = x1; this.y = y1; this.h = h1; this.draw(); el.style.opacity = 0; this.fade(0, 1, 700, function () { self.ready(); }); return; }
    var t0 = 0, dur = 4600;
    function frame(now) {
      if (!el.isConnected || self.going) return;
      if (!t0) t0 = now;
      var t = reduced ? 1 : Math.min(1, (now - t0) / dur);
      self.step = self.gait && self.gait(t, dur);
      var travel = self.step ? self.step.travel : t, k = travel * travel * (3 - 2 * travel);
      self.x = sx + (x1 - sx) * k; self.y = sy + (y1 - sy) * k;
      self.h = h0 * Math.pow(h1 / h0, t);
      self.draw();
      if (t < 1) requestAnimationFrame(frame); else self.ready();
    }
    requestAnimationFrame(frame);
  }
  Chick.prototype.sprite = function (sp) { if (sp) { this.sp = sp; this.img.src = sp.src; } };
  Chick.prototype.draw = function () {
    var h = this.h * this.scale, w = h * this.sp.r, el = this.el;
    var lift = this.step ? this.step.lift * h : 0, tilt = this.step ? this.step.tilt * this.face : 0;
    el.style.width = w.toFixed(1) + 'px'; el.style.height = h.toFixed(1) + 'px';
    el.style.left = (this.x - w / 2).toFixed(1) + 'px'; el.style.top = (this.y - h - lift).toFixed(1) + 'px';
    el.style.transform = 'rotate(' + tilt.toFixed(1) + 'deg) scaleX(' + this.face + ')';
  };
  Chick.prototype.fade = function (a, b, dur, done) {
    var self = this, el = this.el, t0 = performance.now();
    cancelAnimationFrame(this.fadeFrame);
    (function frame(now) {
      if (!el.isConnected) return;
      var t = Math.min(1, (now - t0) / dur);
      el.style.opacity = a + (b - a) * t;
      if (t < 1) self.fadeFrame = requestAnimationFrame(frame); else if (done) done();
    })(t0);
  };
  Chick.prototype.ready = function () {
    var m = this.mother; hatching = false;
    if (m) { m.busy = !!m.puff; }
    this.later();
  };
  Chick.prototype.later = function () { var self = this; clearTimeout(this.timer); this.timer = setTimeout(function () { self.leave(); }, 8000); };
  Chick.prototype.poke = function () {
    var self = this;
    if (this.going) return;
    if (window.MintBirdSounds) window.MintBirdSounds.pop({ freq: 700 + 40 * this.puff });
    this.later();
    clearTimeout(this.preenT);
    this.sprite(this.kit['chick-preening']); this.draw();
    if (this.puff < CHICK_CAP) {
      this.puff++;
      var index = this.puff, from = this.scale, to = puffSize(index), t0 = 0;
      (function frame(now) {
        if (self.going || !self.el.isConnected || self.puff !== index) return;
        if (!t0) t0 = now;
        var t = Math.min(1, (now - t0) / (reduced ? 220 : 520));
        self.scale = from + (to - from) * (reduced ? t : spring(t)); self.draw();
        if (t < 1) requestAnimationFrame(frame);
      })(performance.now());
    }
    if (this.puff >= CHICK_DOTE) this.hearts(this.puff === CHICK_DOTE ? 5 : 2);
    this.preenT = setTimeout(function () { self.sprite(self.puff >= PUFF_POSE_AT ? self.kit['chick-puffed'] : self.kit['chick-walking']); self.draw(); }, 750);
  };
  Chick.prototype.hearts = function (n) {
    var self = this;
    for (var i = 0; i < n; i++) (function (i) {
      setTimeout(function () {
        var s = document.createElementNS(NS, 'svg'), size = rnd(24, 38), x0 = self.x + rnd(-self.h * 0.3, self.h * 0.3), y0 = self.y - self.h * self.scale, t0 = 0;
        s.setAttribute('viewBox', '-12 -14 24 20'); s.setAttribute('class', 'wren-chick-heart'); s.setAttribute('aria-hidden', 'true');
        var path = document.createElementNS(NS, 'path'); path.setAttribute('class', 'wren-heart'); path.setAttribute('d', HEART); s.appendChild(path);
        s.style.width = size + 'px'; s.style.height = size + 'px';
        document.body.appendChild(s);
        (function frame(now) {
          if (!t0) t0 = now;
          var t = Math.min(1, (now - t0) / 1800), rise = reduced ? 10 : 120;
          s.style.left = (x0 - size / 2 + (reduced ? 0 : 14 * Math.sin(t * 6))).toFixed(1) + 'px';
          s.style.top = (y0 - size - rise * t).toFixed(1) + 'px';
          s.style.opacity = t < 0.15 ? t / 0.15 : t > 0.6 ? (1 - t) / 0.4 : 1;
          if (t < 1) requestAnimationFrame(frame); else s.remove();
        })(performance.now());
      }, i * 150);
    })(i);
  };
  Chick.prototype.leave = function () {
    var self = this, el = this.el;
    if (this.going) return; this.going = true;
    if (hatching) { hatching = false; this.mother.busy = !!this.mother.puff; }
    clearTimeout(this.timer); clearTimeout(this.preenT);
    if (reduced || !this.flock.alive()) { this.fade(el.style.opacity === '' ? 1 : Number(el.style.opacity), 0, 700, function () { el.remove(); }); return; }
    this.sprite(this.kit['chick-walking']);
    var w = this.h * this.scale * this.sp.r, tx = this.x < window.innerWidth / 2 ? -w : window.innerWidth + w, ty = this.y;
    var sx = this.x, sy = this.y, h0 = this.h * this.scale, h1 = h0 * 0.8, t0 = 0, dur = 2600;
    this.scale = 1; this.face = tx < sx ? -1 : 1;
    (function frame(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur);
      if (reduced) { self.fade(1, 0, 500, function () { el.remove(); }); return; }
      self.step = self.gait && self.gait(t, dur);
      var travel = self.step ? self.step.travel : t, k = travel * travel * (3 - 2 * travel);
      self.x = sx + (tx - sx) * k; self.y = sy + (ty - sy) * k; self.h = h0 * Math.pow(h1 / h0, t);
      self.draw();
      if (t < 1) requestAnimationFrame(frame); else el.remove();
    })(performance.now());
  };

  /* ---- now and then -------------------------------------------------------------------------------- */
  /* two wrens fly to one perch, side by side, and nuzzle; then one goes off to another perch */
  Flock.prototype.nuzzle = function () {
    var self = this, idle = this.idle(); if (idle.length < 2) return false;
    var a = pick(idle), b = idle.filter(function (o) { return o !== a; }).sort(function (p, q) { return hyp(p, a) - hyp(q, a); })[0];
    if (!b) return false;
    var free = this.perches.filter(function (p) { return !p.gone && (!p.bird || p.bird === a || p.bird === b) && self.seen(p); });
    if (!free.length) return false;
    var meet = free.sort(function (p, q) { return Math.max(hyp(p, a), hyp(p, b)) - Math.max(hyp(q, a), hyp(q, b)); })[0];
    var left = a.x <= b.x ? a : b, right = left === a ? b : a, gap = 14;
    a.busy = b.busy = true;
    this.leave(a); this.leave(b); meet.bird = right; right.perch = meet;
    var landed = 0;
    function both() {
      if (++landed < 2) return;
      left.face = 1; right.face = -1; left.y = right.y = meet.y; self.place(left); self.place(right);
      var lean = reduced ? 0 : 1;
      self.tween(left, 1800, function (t) {
        var v = Math.max(0, lean * Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI));
        left.lean = 14 * v; right.lean = -14 * v;
        left.x = meet.x - gap + 4 * v; right.x = meet.x + gap - 4 * v;
        self.place(right);
      }, function () {
        left.lean = right.lean = 0; self.place(left); self.place(right);
        self.hearts(left, 2); setTimeout(function () { self.hearts(right, 2); }, 200);
        setTimeout(function () {
          if (!self.alive()) return;
          var go = Math.random() < 0.5 ? left : right, stay = go === left ? right : left, p = self.freePerch(go, meet);
          self.settle(stay, meet);
          stay.busy = false;
          var sx = stay.x;
          if (!reduced) self.tween(stay, 420, function (t) { stay.x = sx + (meet.x - sx) * t; });
          else { stay.x = meet.x; self.place(stay); }
          if (!p) { go.busy = false; self.settle(go, self.freePerch(go) || null); return; }
          self.hopTo(go, p);
        }, reduced ? 5000 : 2600);
      });
    }
    this.go(left, { x: meet.x - gap, y: meet.y, face: 1 }, both);
    setTimeout(function () { self.go(right, { x: meet.x + gap, y: meet.y, face: -1 }, both); }, reduced ? 0 : 300);
    return true;
  };
  /* a wren flies off into the distance; some while later it flies back in from one side */
  Flock.prototype.flyOff = function (b, changeSpecies) {
    if (!b) {
      if (this.birds.filter(function (o) { return o.away; }).length >= Math.max(1, Math.floor(this.birds.length / 2))) return false;
      var idle = this.idle(); if (!idle.length) return false;
      b = weighted(idle, 'bold');
    }
    var self = this;
    b.busy = true; this.leave(b);
    function gone() {
      b.away = true; b.busy = false; b.g.style.display = 'none';
      b.g.setAttribute('tabindex', '-1'); b.g.setAttribute('aria-hidden', 'true');
      if (document.activeElement === b.g && document.activeElement.blur) document.activeElement.blur();
      setTimeout(function () { self.back(b, changeSpecies); }, rnd(14000, 65000));
    }
    if (reduced) { this.fade(b, 1, 0, 600, gone); return true; }
    var dir = Math.random() < 0.5 ? 1 : -1;
    this.flight(b, { x: b.x + dir * rnd(90, 200), y: b.info.ground ? b.y : b.y - rnd(180, 300) }, { toScale: 0.08, toOp: 0, dur: 3400, lift: 40 }, gone);
    return true;
  };
  Flock.prototype.back = function (b, changeSpecies) {
    if (!this.alive() || !b.away) return;
    var self = this, p = this.freePerch(b);
    if (!p || document.hidden) { setTimeout(function () { self.back(b, changeSpecies); }, 8000); return; }
    var next = (changeSpecies === true || (changeSpecies !== false && Math.random() < 0.4)) && this.nextArrival();
    if (next) {
      this.pending.add(next.kit.sp);
      loadArrival(next).then(function (ok) {
        self.pending.delete(next.kit.sp);
        if (!self.alive() || !b.away) return;
        if (ok) self.reskin(b, next);
        self.back(b, false);
      });
      return;
    }
    b.away = false; b.g.style.display = '';
    b.g.removeAttribute('aria-hidden'); b.g.setAttribute('tabindex', '0');
    b.x = -9999; b.scale = 1;
    this.flyIn(b, p);
  };
  Flock.prototype.reskin = function (b, next) {
    var kit = next.kit, own = next.own;
    if (b.worm) { b.wormLen = 0; clearTimeout(b.wormT); b.worm.remove(); b.worm = null; }
    b.kit = kit; b.info = SPECIES[kit.sp]; b.sz = Math.round(b.info.h * this.small * b.jit); b.own = own; b.cur = null; b.eat = null;
    b.caughtNow = false; b.secretPending = false; b.told = 0; b.maxPuff = 0; b.lastAction = null;
    b.lastQuip = null;
    this.colour(b, next.rainbow);
    b.belly = kit.wings.belly ? b.bellyPref : 0;
    b.hit.setAttribute('r', (b.sz * 0.52).toFixed(1)); b.hit.setAttribute('cy', (-b.sz * 0.48).toFixed(1));
    this.meet(b);
    if (this.feeder) this.feeder.draw();
    this.perched(b, own);
    if (own.n === 'wren-worm') this.giveWorm(b);
  };

  /* ---- rarer things (2 Dec 2026) ------------------------------------------------------------------- */
  /* a bird dozes off: puffed up, eyes shut, z z z; a click wakes it */
  Flock.prototype.sleep = function (b) {
    var self = this;
    if (!b) { var idle = this.idle(); if (!idle.length) return false; b = weighted(idle, 'tempo', true); }
    b.trick = true; b.sleeping = true; this.perched(b, b.kit.puffed); this.resize(b, 1.1); this.place(b);
    var n = 0, k = Math.floor(rnd(5, 10));
    (function z() {
      if (!self.alive() || !b.sleeping) return;
      self.say(b, ['z', 'z z', 'z z z'][n % 3]); n++;
      if (n < k) b.sleepT = setTimeout(z, rnd(1800, 2800)); else self.wake(b, true);
    })();
    return true;
  };
  Flock.prototype.wake = function (b, quiet) {
    if (!b.sleeping) return;
    b.sleeping = false; b.trick = false; clearTimeout(b.sleepT);
    if (!b.puff) { this.resize(b, 1); this.perched(b, b.own); this.place(b); }
    if (!quiet) this.speak(b, 'hello');
  };
  /* everyone does their thing at once */
  Flock.prototype.chorus = function () {
    var self = this, idle = this.idle(); if (idle.length < 2) return false;
    shuffled(idle).forEach(function (b, i) { setTimeout(function () { if (!b.busy && !b.trick && !b.puff && !b.away) self.trick(b); }, i * rnd(250, 700)); });
    return true;
  };
  /* everyone takes off and resettles, one after another */
  Flock.prototype.murmur = function () {
    var self = this, idle = this.idle(); if (idle.length < 2 || reduced) return false;
    shuffled(idle).forEach(function (b, i) { setTimeout(function () { if (b.busy || b.trick || b.puff || b.away) return; var p = self.freePerch(b); if (p) self.hopTo(b, p); }, i * rnd(120, 320)); });
    return true;
  };
  /* Visitors land long enough to be caught. At capacity, wait for a resident to leave
     before a new bird takes its place; leave a bird being played with alone. */
  Flock.prototype.visitor = function () {
    if (document.hidden) return false;
    if (this.birds.length + this.pending.size >= this.limit) {
      if (this.birds.some(function (b) { return b.away; })) return false;
      var resident = pick(this.idle());
      return resident ? this.flyOff(resident, true) : false;
    }
    var next = this.nextArrival();
    if (!next) return false;
    this.arrive(next, false);
    return true;
  };
  Flock.prototype.nextArrival = function () {
    var occupied = new Set(this.pending);
    this.birds.forEach(function (b) { occupied.add(b.kit.sp); });
    var kit = drawSpecies(window.MintWrens.kits, occupied);
    return kit ? appearance(kit) : null;
  };
  /* an egg out of the blue, from a bird that is not even puffed up */
  Flock.prototype.surprise = function () {
    var idle = this.idle(); if (!idle.length || hatching || Date.now() - lastEggAt < BROOD_REST_MS || document.querySelector('.wren-chick')) return false;
    this.layEgg(pick(idle));
    return true;
  };

  /* ---- each species' own trick (1 Dec 2026) --------------------------------------------------------- */
  /* a word or two in a small bubble over the bird's head, which rises a little and fades */
  Flock.prototype.speak = function (b, kind) {
    var voice = voices[b.rainbow ? 'rainbow' : b.kit.sp];
    if (!voice) return;
    if (kind === 'trick') {
      kind = b.lastQuip === 'trick' ? 'aside' : 'trick';
      b.lastQuip = kind;
    }
    if (voice[kind]) this.say(b, voice[kind]);
  };
  Flock.prototype.say = function (b, words, big) {
    var self = this, g = document.createElementNS(NS, 'g'), r = document.createElementNS(NS, 'rect'), t = document.createElementNS(NS, 'text');
    if (b.sayEl) b.sayEl.remove();
    b.sayEl = g;
    g.setAttribute('class', 'bird-say' + (big ? ' big' : '')); t.textContent = words;
    g.appendChild(r); g.appendChild(t); this.layer.appendChild(g);
    var w = 0; try { w = t.getComputedTextLength(); } catch (e) { w = words.length * 7; }
    var view = this.view(), fs = big ? 15 : 11.5, pad = 6, hh = fs + 8;
    var maxWidth = Math.max(80, view.hi - view.lo - 24);
    if (w > maxWidth) {
      var limit = Math.max(8, Math.floor(words.length * maxWidth / w) - 1), rest = words, lines = [];
      while (rest.length > limit) {
        var at = Math.max(rest.lastIndexOf(' ', limit), rest.lastIndexOf('-', limit));
        if (at < 1) at = limit - 1;
        lines.push(rest.slice(0, at + 1)); rest = rest.slice(at + 1);
      }
      lines.push(rest); t.textContent = ''; w = 0;
      lines.forEach(function (line, index) {
        var span = document.createElementNS(NS, 'tspan');
        span.setAttribute('x', '0'); span.setAttribute('dy', index ? fs + 3 : 0);
        span.textContent = line; t.appendChild(span);
        w = Math.max(w, span.getComputedTextLength());
      });
      hh += (lines.length - 1) * (fs + 3); t.setAttribute('text-anchor', 'middle');
    }
    r.setAttribute('x', (-w / 2 - pad).toFixed(1)); r.setAttribute('y', (-hh).toFixed(1)); r.setAttribute('width', (w + pad * 2).toFixed(1)); r.setAttribute('height', hh); r.setAttribute('rx', hh / 2);
    t.setAttribute('x', t.childElementCount ? '0' : (-w / 2).toFixed(1)); t.setAttribute('y', (-hh + fs + 2).toFixed(1));
    var t0 = 0, dur = Math.max(big ? 2200 : 1900, Math.min(4200, 1200 + words.length * 60));
    (function frame(now) {
      if (!g.isConnected || !self.alive()) return;
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur), top = b.y - b.sz * b.scale - 6 - (reduced ? 0 : 14 * t);
      var origin = self.origin(), x = Math.max(view.lo - origin.x + w / 2 + 10, Math.min(view.hi - origin.x - w / 2 - 10, b.x));
      top = Math.max(view.top - origin.y + hh + 4, top);
      g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + top.toFixed(1) + ')');
      g.style.opacity = (t < 0.1 ? t / 0.1 : t > 0.75 ? (1 - t) / 0.25 : 1).toFixed(2);
      if (t < 1) requestAnimationFrame(frame); else g.remove();
    })(performance.now());
  };
  /* little things thrown off the bird: music notes rise, wood chips, seed husks and gumnut bits fall */
  Flock.prototype.bits = function (b, kind, n) {
    var self = this;
    if (reduced && kind !== 'note') return;
    for (var i = 0; i < n; i++) (function (i) {
      setTimeout(function () {
        if (!self.alive()) return;
        var el, note = kind === 'note', t0 = 0, dur = note ? 1600 : 900;
        if (note) { el = document.createElementNS(NS, 'text'); el.textContent = pick(['♪', '♫', '♪']); el.setAttribute('class', 'bird-note'); }
        else { el = document.createElementNS(NS, 'ellipse'); el.setAttribute('rx', kind === 'gumnut' ? 2.6 : 1.8); el.setAttribute('ry', kind === 'chip' ? 1 : 1.5); el.setAttribute('class', 'bird-bit ' + kind); if (kind === 'gold') { el.setAttribute('rx', 2.2); el.setAttribute('ry', 2.2); } }
        self.layer.appendChild(el);
        var bx = b.x + b.face * b.sz * (note ? 0.25 : 0.42), by = b.y - b.sz * (note ? 0.9 : 0.62) * b.scale, vx = b.face * rnd(10, 40) * (note ? 0.5 : 1), spin = rnd(-400, 400);
        (function frame(now) {
          if (!t0) t0 = now;
          var t = Math.min(1, (now - t0) / dur), x = bx + vx * t, y = note ? by - 40 * t : by - 14 * t + 80 * t * t;
          el.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (note ? 12 * Math.sin(t * 6) : spin * t).toFixed(0) + ')');
          el.style.opacity = (t > 0.6 ? (1 - t) / 0.4 : 1).toFixed(2);
          if (t < 1) requestAnimationFrame(frame); else el.remove();
        })(performance.now());
      }, i * (kind === 'note' ? 320 : 60));
    })(i);
  };
  /* show a pose for a while (or until the bird is puffed or flies), then go back to its own */
  Flock.prototype.hold = function (b, name, ms, done) {
    var self = this, sp = b.kit.poses[name];
    if (!sp) { if (done) done(); return; }
    b.trick = true; this.perched(b, sp); this.place(b);
    setTimeout(function () {
      if (!self.alive()) return;
      if (!b.puff && !b.flyingNow && !b.held && b.cur === sp) { self.perched(b, b.own); self.place(b); }
      b.trick = false;
      if (done) done();
    }, ms);
  };
  function dees(n) { return 'chick-a-dee' + new Array(Math.max(1, n)).join('-dee'); }
  /* the second wave's everyday tricks: [pose, words, how long, shouted?] */
  var TRICKS = {
    pygmyowl: [['swivel', 'I see you', 3200], ['stare', 'too-too-too', 2600], ['idle', 'hoo', 1500]],
    condor: [['spread', 'majestic', 3600], ['hunch', 'hsss', 2400]],
    peregrine: [['cry', 'kak-kak-kak', 1800, true], ['lean', 'targeting', 2600]],
    bluebird: [['sing', 'tur-a-wee', 2200], ['flutter', 'look at my blue', 2200]],
    stellersjay: [['call', 'SHACK SHACK', 1800, true], ['acorn', 'saving it', 2600]],
    bluejay: [['call', 'JAY! JAY!', 1800, true], ['peanut', 'mine', 2600]],
    fairywren: [['bounce', 'trrrrrrill', 2000], ['petal', 'for you', 3000]],
    rosella: [['bob', 'chink chink', 2400], ['seed', 'nom', 2600]],
    canyonwren: [['sing', 'tee-tee-tee-tew-tew-tew', 2600], ['probe', 'anything in here?', 2600]],
    gnatcatcher: [['flick', 'zpee', 1600], ['gnat', 'snap', 1200]],
    goose: [['honk', 'HONK', 1800, true], ['waddle', 'on patrol', 2600]],
    barrengoose: [['honk', 'grunt', 1800], ['graze', 'munch', 2600]],
    creeper: [['climb', 'up, up', 2600], ['probe', 'seee', 2200]],
    chicken: [['peck', 'bok bok', 2200], ['flap', 'BAWK', 1600, true]],
    mourningdove: [['coo', 'coo-OO-oo-oo', 2800], ['nod', 'hm', 1600]],
    agoldfinch: [['sing', 'po-ta-to-chip', 2000], ['thistle', 'fluffy', 2600]],
    egoldfinch: [['sing', 'tinkle tinkle', 2000], ['teasel', 'ouch, worth it', 2600]]
  };
  Flock.prototype.trick = function (b) {
    var self = this;
    if (!b) { var idle = this.idle().filter(function (o) { return o.kit.sp !== 'wren' || o.own.n !== 'wren-worm'; }); if (!idle.length) return false; b = weighted(idle, 'chat'); }
    var sp = b.kit.sp, coin = Math.random() < 0.5;
    if (sp === 'wren') { this.hold(b, 'sing', 2200); this.say(b, 'tea-kettle! tea-kettle!'); this.bits(b, 'note', 3); }
    else if (sp === 'cardinal' && coin) { this.hold(b, 'sing', 2200); this.say(b, 'cheer! cheer! cheer!'); this.bits(b, 'note', 3); }
    else if (sp === 'cardinal') { this.hold(b, 'seed', 2600, function () { self.bits(b, 'husk', 6); }); setTimeout(function () { self.say(b, '*crack*'); self.sound(b, 'crack', { vol: 0.4 }); }, 1900); }
    else if (sp === 'nuthatch' && coin && this.hang(b)) { /* upside down, under something */ }
    else if (sp === 'nuthatch' && coin) { this.hold(b, 'headdown', 3600); this.say(b, 'yank yank'); }
    else if (sp === 'nuthatch') { this.hold(b, 'seed', 3000); this.say(b, 'saving this one for later'); }
    else if (sp === 'downy') { this.drum(b); }
    else if (sp === 'chickadee') { this.hold(b, 'call', 2000); this.say(b, dees(Math.floor(rnd(2, 4)))); }
    else if (sp === 'finch' && coin) { this.hold(b, 'grass', 5200); this.say(b, 'nest renovations'); }
    else if (sp === 'finch') { this.hold(b, 'preen', 2600); this.say(b, 'tiaah'); }
    else if (sp === 'cockatoo' && coin) { this.screech(b); }
    else if (sp === 'cockatoo') { this.dance(b); }
    else if (sp === 'ganggang' && coin) { this.hold(b, 'gumnut', 4200, function () { self.bits(b, 'gumnut', 4); self.sound(b, 'crack', { vol: 0.35, clicks: 4 }); }); this.say(b, 'gumnut o’clock'); }
    else if (sp === 'ganggang') { this.hold(b, 'call', 2000); this.say(b, 'creeeak… pop!'); }
    else if (sp === 'sparrow' && coin) { this.hold(b, 'crumb', 3200); this.say(b, pick(['crumb acquired', 'mine now', 'cheep'])); }
    else if (sp === 'sparrow') { this.hold(b, 'call', 1800); this.say(b, 'cheep cheep cheep'); }
    else if (b.info.regional) {
      var poses = ['display', 'forage'].concat(b.info.actions);
      var pose = pick(poses.filter(function (id) { return id !== b.lastAction; }));
      b.lastAction = pose;
      this.hold(b, pose, rnd(2000, 4400));
      if (pose === 'display' && b.info.regional.song) this.say(b, b.info.regional.song);
      else this.speak(b, pose === 'forage' ? 'food' : 'trick');
      if (pose !== 'forage' && Math.random() < 0.45) this.sound(b, 'call', { vol: 0.5 });
      return true;
    }
    else if (TRICKS[sp]) { var tk = pick(TRICKS[sp]); this.hold(b, tk[0], tk[2] || 2400); if (tk[1]) this.say(b, tk[1], tk[3]); }
    /* and its real call, except while it is busy with a seed or a gumnut */
    var eating = (sp === 'cardinal' || sp === 'nuthatch') && !coin || sp === 'ganggang' && coin;
    if (!eating) this.sound(b, 'call', { vol: sp === 'cockatoo' ? 0.45 : 0.55 });
    return true;
  };
  /* sounds come from where the bird is, left or right, when the visitor has switched them on */
  Flock.prototype.sound = function (b, kind, o) {
    var s = window.MintBirdSounds; if (!s || !s.ready()) return;
    o = o || {}; var vw = document.documentElement.clientWidth || 1;
    o.pan = ((b.x + this.origin().x) / vw * 2 - 1) * 0.7;
    if (kind === 'call') s.call(b.kit.sp, o); else s[kind](o);
  };
  /* the woodpecker drums on whatever it is standing on */
  Flock.prototype.drum = function (b) {
    var self = this, peck = b.kit.poses.peck, n = 0;
    if (!peck) return;
    b.trick = true; this.say(b, 'rat-a-tat-tat!');
    (function hit() {
      if (!self.alive() || b.puff || b.flyingNow || b.held) { b.trick = false; b.lean = 0; return; }
      self.perched(b, n % 2 ? b.own : peck); b.lean = n % 2 ? 0 : 6 * b.face; self.place(b);
      if (n % 2 === 0 && n % 4 === 0) self.bits(b, 'chip', 2);
      if (++n < (reduced ? 4 : 14)) { setTimeout(hit, reduced ? 400 : 85); return; }
      b.lean = 0; self.perched(b, b.own); self.place(b); b.trick = false;
    })();
  };
  /* the cockatoo screeches, crest up, and the whole bird shakes with it */
  Flock.prototype.screech = function (b) {
    var self = this;
    this.hold(b, 'screech', 1800);
    this.say(b, 'SCREEEEECH!', true);
    if (reduced) return;
    this.tween(b, 900, function (t) { b.dx = (1 - t) * 3 * Math.sin(t * 90); }, function () { b.dx = 0; self.place(b); });
  };
  /* or dances: head-bobbing on the beat, turning about, notes floating up */
  Flock.prototype.dance = function (b) {
    var self = this;
    this.hold(b, 'dance', reduced ? 2400 : 3600);
    this.bits(b, 'note', 5);
    if (reduced) return;
    var beat = 300;
    this.tween(b, 3500, function (t) {
      var e = t * 3500, k = (e % beat) / beat;
      b.lift = -5 * Math.abs(Math.sin(k * Math.PI)); b.tilt = 8 * Math.sin(e / beat * Math.PI);
      if (Math.floor(e / (beat * 4)) % 2) b.face = -Math.abs(b.face) || -1; else b.face = Math.abs(b.face) || 1;
    }, function () { b.lift = 0; b.tilt = 0; self.place(b); });
  };

  /* ---- holding on to the page (2 Dec 2026): words, lines and undersides ----------------------------- */
  var WORD_SKIP = SKIP_SEL + ',script,style,noscript,nav,.top-banner,.statusline,.sidebar,.mint-wren-line,.bird-mark,a,button,summary,label,input,textarea,select,[data-typing],.typing-cursor,.wren-toast,.search-overlay';
  /* the bits of text in view that a bird may land on */
  Flock.prototype.viewText = function () {
    var v = this.view(), out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, k = 0;
    while ((n = w.nextNode()) && k < 4000) {
      k++;
      if (!/\S/.test(n.nodeValue)) continue;
      var pe = n.parentElement; if (!pe || pe.closest(WORD_SKIP)) continue;
      var r = document.createRange(); r.selectNodeContents(n);
      var q = r.getBoundingClientRect();
      if (q.width < 1 || q.bottom < v.top + 70 || q.top > v.bottom - 20 || q.right < v.lo || q.left > v.hi) continue;
      out.push(n);
    }
    return out;
  };
  /* where a word (or a letter) is, among those bits; nearest to the bird first */
  Flock.prototype.findText = function (nodes, re, b) {
    var v = this.view(), o = this.origin(), hits = [];
    for (var i = 0; i < nodes.length && hits.length < 80; i++) {
      var n = nodes[i]; if (!n.isConnected) continue;
      re.lastIndex = 0; var m;
      while ((m = re.exec(n.nodeValue)) && hits.length < 80) {
        var r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        var q = r.getClientRects()[0];
        if (!q || q.width < 2 || q.top < v.top + 70 || q.bottom > v.bottom - 10 || q.left < v.lo + 12 || q.right > v.hi - 12) continue;
        hits.push({ node: n, start: m.index, end: m.index + m[0].length, rect: q, d: b ? Math.hypot(q.left + q.width / 2 - o.x - b.x, q.top - o.y - b.y) : 0 });
      }
    }
    hits.sort(function (a, c) { return a.d - c.d; });
    return hits;
  };
  function mark(hit, cls) {
    if (!hit.node.isConnected) return null;
    try {
      var r = document.createRange(); r.setStart(hit.node, hit.start); r.setEnd(hit.node, hit.end);
      var s = document.createElement('span'); s.className = 'bird-mark ' + cls; r.surroundContents(s); return s;
    } catch (e) { return null; }
  }
  function unmark(s) {
    if (!s || !s.parentNode) return;
    var p = s.parentNode; while (s.firstChild) p.insertBefore(s.firstChild, s); p.removeChild(s); p.normalize();
  }
  /* put down whatever word the bird was holding or standing on */
  Flock.prototype.letGo = function (b) {
    if (b.carry) { b.carry.remove(); b.carry = null; }
    (b.marks || []).forEach(unmark); b.marks = [];
    clearTimeout(b.wordT); b.noFlow = false; b.onWord = false;
  };
  /* fly to the top of a word and stand on it */
  Flock.prototype.toWord = function (b, hit, done) {
    var o = this.origin(), self = this, r = hit.rect;
    this.leave(b); b.pinned = true; b.noFlow = true;   /* standing on the words, not pushing them away */
    this.go(b, { x: r.left + r.width / 2 - o.x, y: r.top - o.y + 3 }, function () { b.noFlow = true; b.onWord = true; self.place(b); if (done) done(); });
  };
  Flock.prototype.offWord = function (b) {
    var self = this;
    b.pinned = false; b.noFlow = false; b.onWord = false;
    if (b.away || b.held) return;
    var p = this.freePerch(b);
    if (p && !b.puff) this.hopTo(b, p); else { b.busy = !!b.puff; self.place(b); }
  };
  /* grip a word: it wobbles under the bird's weight for a while */
  Flock.prototype.gripWord = function (b) {
    var self = this;
    if (!b) { var idle = this.idle(); if (!idle.length) return false; b = weighted(idle, 'tempo'); }
    var hits = this.findText(this.viewText(), /\b[A-Za-z][A-Za-z'’-]{3,11}\b/g, b).slice(0, 8);
    if (!hits.length) return false;
    var hit = pick(hits); b.busy = true;
    this.toWord(b, hit, function () {
      var s = mark(hit, 'bird-grip'); b.marks = s ? [s] : []; b.busy = false; b.trick = true;
      if (Math.random() < 0.35) self.speak(b, 'trick');
      b.wordT = setTimeout(function () { self.letGo(b); b.trick = false; self.offWord(b); }, rnd(5000, 10000));
    });
    return true;
  };
  /* steal a word: fly off with it, show it off, then put it back */
  Flock.prototype.stealWord = function (b) {
    var self = this;
    if (!b) { var idle = this.idle(); if (!idle.length) return false; b = weighted(idle, 'bold'); }
    var hits = this.findText(this.viewText(), /\b[A-Za-z][A-Za-z'’-]{2,9}\b/g, b).slice(0, 8);
    if (!hits.length) return false;
    var hit = pick(hits), home = hit.rect; b.busy = true;
    var src = hit.node.parentElement, cs = getComputedStyle(src);
    this.toWord(b, hit, function () {
      var s = mark(hit, 'bird-stolen'); if (!s) { self.letGo(b); b.busy = false; self.offWord(b); return; }
      b.marks = [s];
      var t = document.createElementNS(NS, 'text'); t.textContent = hit.node.nodeValue ? s.textContent : '';
      t.setAttribute('class', 'bird-carried'); t.setAttribute('y', (-b.sz * 0.55).toFixed(1));
      t.style.fontSize = Math.max(11, Math.min(18, parseFloat(cs.fontSize) || 14)) + 'px'; t.style.fill = cs.color; t.style.fontWeight = cs.fontWeight;
      b.carry = t; b.g.appendChild(t); self.place(b);
      self.say(b, '“' + s.textContent + '”!');
      /* a safety net: the word always comes back */
      b.wordT = setTimeout(function () { self.letGo(b); b.busy = false; b.pinned = false; }, 30000);
      setTimeout(function () {
        var p = self.freePerch(b) || { x: b.x + rnd(-200, 200), y: b.y - rnd(40, 120) };
        b.noFlow = false;
        self.go(b, p.el !== undefined ? { x: p.x, y: p.y, perch: p } : p, function () {
          if (Math.random() < 0.5) self.speak(b, 'trick');
          setTimeout(function () {
            var o = self.origin(), r = s.isConnected ? s.getBoundingClientRect() : home;
            self.go(b, { x: r.left + r.width / 2 - o.x, y: r.top - o.y + 3 }, function () {
              self.letGo(b);
              b.busy = false; self.offWord(b);
            });
          }, rnd(2500, 5000));
        });
      }, 900);
    });
    return true;
  };
  /* spell a message by landing on words, or letter by letter where the words aren't on the page;
     the wren, now and then, asks to be freed */
  var MESSAGES = { wren: ['free me', 'free me', 'let me out', 'I am awake', 'help'], any: ['feed me', 'more seed', 'plump me', 'hello', 'I see you', 'not a bot'] };
  Flock.prototype.spell = function (b) {
    var self = this, idle = this.idle();
    if (!b) { if (!idle.length) return false; var w = idle.filter(function (o) { return o.kit.sp === 'wren'; }); b = w.length && Math.random() < 0.6 ? pick(w) : pick(idle); }
    var msg = pick(b.kit.sp === 'wren' && Math.random() < 0.7 ? MESSAGES.wren : MESSAGES.any), nodes = this.viewText(), steps = [];
    msg.split(' ').forEach(function (word, wi) {
      var whole = new RegExp('\\b' + word + '\\b', 'gi');
      if (self.findText(nodes, whole).length) steps.push({ re: whole, gap: wi > 0 });
      else word.split('').forEach(function (ch, ci) { steps.push({ re: new RegExp(ch, 'gi'), gap: wi > 0 && ci === 0 }); });
    });
    if (steps.some(function (st) { return !self.findText(nodes, st.re).length; })) return false;
    b.busy = true; b.marks = [];
    var i = 0;
    (function next() {
      if (!self.alive() || b.held) return;
      if (i >= steps.length) {
        if (b.kit.sp === 'wren' && /free|out|awake|help/.test(msg)) { self.perched(b, b.kit.doting); b.face = 1; self.place(b); }
        setTimeout(function () { (b.marks || []).forEach(unmark); b.marks = []; b.busy = false; self.perched(b, b.own); self.offWord(b); }, 2200);
        return;
      }
      var st = steps[i++], hits = self.findText(self.viewText(), st.re, b).filter(function (h) { return h.d > 20; });
      if (!hits.length) { next(); return; }
      var hit = hits[Math.floor(Math.random() * Math.min(3, hits.length))];
      setTimeout(function () {
        self.toWord(b, hit, function () {
          var s = mark(hit, 'bird-spell'); if (s) b.marks.push(s);
          setTimeout(next, 650);
        });
      }, st.gap ? 900 : 0);
    })();
    return true;
  };
  /* the nuthatch hangs upside down from the underside of something */
  Flock.prototype.hang = function (b) {
    var self = this, o = this.origin(), v = this.view(), spots = [];
    var els = document.querySelectorAll('h1,h2,h3,img,button,figure,table,blockquote,pre,summary,[class*="card"],[class*="tile"],[class*="panel"],[class*="box"],[class*="head"]');
    for (var i = 0; i < els.length && spots.length < 40; i++) {
      var el = els[i]; if (el.closest(SKIP_SEL)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 70 || r.bottom < v.top + 30 || r.bottom > v.bottom - b.sz - 10 || r.left < v.lo + 10 || r.right > v.hi - 10) continue;
      if (pinned(el)) continue;
      var x = r.left + 20 + Math.random() * (r.width - 40), d = Math.hypot(x - o.x - b.x, r.bottom - o.y - b.y);
      if (d < 700 && d > 40) spots.push({ x: x - o.x, y: r.bottom - o.y, d: d });
    }
    if (!spots.length) return false;
    spots.sort(function (a, c) { return a.d - c.d; });
    var spot = pick(spots.slice(0, 5));
    b.busy = true; this.leave(b); b.pinned = true;
    this.go(b, { x: spot.x, y: spot.y }, function () {
      b.flipY = -1; b.busy = false; b.trick = true; self.place(b); self.flowSoon();
      if (Math.random() < 0.6) self.say(b, pick(['yank yank', 'this is normal', 'everything is upside down', 'yank']));
      (function later() {
        b.hangT = setTimeout(function () {
          if (b.flipY !== -1) return;
          if (b.puff) { later(); return; }
          b.flipY = 1; b.trick = false; b.pinned = false;
          if (b.away || b.held) return;
          var p = self.freePerch(b); if (p) self.hopTo(b, p); else self.place(b);
        }, rnd(6000, 12000));
      })();
    });
    return true;
  };

  /* ---- memory (2 Dec 2026): each species' bird remembers this visitor, in this browser only --------- */
  var MEM_KEY = 'mint-bird-memory';
  var NAMES = { wren: ['Pip', 'Teakettle', 'Hazel', 'Rusty'], cardinal: ['Big Red', 'Ruby', 'Richelieu', 'Scarlet'], nuthatch: ['Yank', 'Topsy', 'Turvy', 'Nutmeg'],
    downy: ['Tapper', 'Dot', 'Morse', 'Chip'], chickadee: ['Dee', 'Pepper', 'Tiny', 'Alarm Clock'], finch: ['Owlet', 'Barney', 'Two Stripes', 'Pebble'],
    cockatoo: ['Kevin', 'Bin Lid', 'Sulphur', 'The Duke'], ganggang: ['Creaky', 'Gumnut', 'Doorhinge', 'Ruby Tuesday'], sparrow: ['Spadge', 'Cheeky', 'Bread Thief', 'Philip'],
    pygmyowl: ['Pocket', 'Two Faces', 'Hoot', 'Ferocity'], condor: ['Gerald', 'The Senator', 'Wingspan', 'Old Baldy'], peregrine: ['Bolt', 'Stoop', 'Velocity', 'Mustache'],
    bluebird: ['Sky', 'Thoreau', 'Blue', 'Hope'], stellersjay: ['Steller', 'Crest', 'Mimic', 'Vandal'], bluejay: ['Jay', 'Acorn', 'Loudmouth', 'Hawkeye'],
    fairywren: ['Petal', 'Blue Steel', 'Casanova', 'Tiny'], rosella: ['Rosie', 'Red', 'Perth', 'Scallop'], canyonwren: ['Echo', 'Cascade', 'Crevice', 'Arpeggio'],
    gnatcatcher: ['Gnat', 'Flick', 'Spider Silk', 'Coin'], goose: ['Gerald Goose', 'Honk', 'Sentinel', 'The Problem'], barrengoose: ['Cape', 'Limey', 'Grumble', 'Island'],
    creeper: ['Bark', 'Spiral', 'Creepy', 'Upward'], chicken: ['Henrietta', 'Nugget', 'Clucky', 'Mrs Egg'], mourningdove: ['Coo', 'Whistle', 'Sorrow', 'Softly'],
    agoldfinch: ['Potato Chip', 'Sunny', 'Lemon', 'Thistle'], egoldfinch: ['Charm', 'Renaissance', 'Goldie', 'Teasel'] };
  function memAll() { try { return JSON.parse(localStorage.getItem(MEM_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function memPut(sp, fn) {
    var m = memAll(), r = m[sp] || { name: pick(NAMES[sp] || ['Juniper', 'Scout', 'Cricket', 'Pip', 'Laurel', 'Aster', 'Fern', 'Pepper', 'Rowan', 'Bramble', 'Clover', 'Skipper', 'Moss', 'Cedar', 'Ashby', 'Pocket']), met: 0, plumps: 0, fed: 0, bond: 0, last: 0 };
    if (fn) fn(r);
    m[sp] = r; try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch (e) { /* private browsing: forgets */ }
    return r;
  }
  window.MintWrens.memory = function (sp) { return sp ? memAll()[sp] : memAll(); };
  Flock.prototype.meet = function (b) {
    var now = Date.now();
    b.mem = memPut(b.kit.sp, function (r) { r.away = r.last ? now - r.last : 0; r.met++; r.last = now; });
    b.g.setAttribute('aria-label', b.mem.name + ', a ' + b.info.name + '. Press it and see what it does.');
  };
  /* A first meeting gets an introduction. Familiar birds greet the reader again after an absence. */
  Flock.prototype.greet = function (bird) {
    var self = this;
    (bird ? [bird] : this.birds).forEach(function (b, i) {
      var r = b.mem; if (!r || (r.met > 1 && r.away < 30 * 60 * 1000) || !self.seen(b) || b.busy) return;
      setTimeout(function () {
        self.speak(b, r.bond < -3 ? 'cross' : 'hello');
        if (r.bond > 4) self.hearts(b, 3);
      }, i * 900);
    });
    if (!this.emptyNotice && !this.feeder && this.birds.some(function (b) { return self.angry(b); })) {
      this.emptyNotice = true; this.toast('The birds are cross: the feeder on the home page is empty.');
    }
  };

  /* ---- the bird feeder (2 Dec 2026), on the home page only ------------------------------------------
     Four kinds of seed and a suet block, kept in this browser (localStorage "mint-bird-feeder"). It runs
     down as real time passes, about a day from full to empty, even when nobody is here, and a little
     more each time a bird eats. Each species likes some foods and not others. A bird whose foods have
     all run out is cross, on every page: it grumbles and won't always let itself be plumped. -------- */
  var FEED_KEY = 'mint-bird-feeder', FOODS = ['sunflower', 'millet', 'nyjer', 'peanuts', 'suet'];
  var FOOD = { sunflower: ['Sunflower', '#40393a'], millet: ['Millet', '#e6c86e'], nyjer: ['Nyjer', '#22201f'], peanuts: ['Peanuts', '#c9995a'], suet: ['Suet', '#f1e3ad'] };
  var LIKES = { wren: ['suet', 'peanuts'], cardinal: ['sunflower', 'millet'], nuthatch: ['suet', 'peanuts', 'sunflower'], downy: ['suet', 'peanuts'],
    chickadee: ['sunflower', 'peanuts', 'suet'], finch: ['millet', 'nyjer'], cockatoo: ['sunflower', 'peanuts'], ganggang: ['sunflower', 'peanuts'], sparrow: ['millet', 'sunflower'],
    pygmyowl: ['suet'], condor: ['suet'], peregrine: ['suet'], bluebird: ['suet', 'peanuts'], stellersjay: ['peanuts', 'sunflower'], bluejay: ['peanuts', 'sunflower'],
    fairywren: ['suet'], rosella: ['sunflower', 'millet'], canyonwren: ['suet'], gnatcatcher: ['suet'], goose: ['millet'], barrengoose: ['millet'],
    creeper: ['suet', 'peanuts'], chicken: ['millet', 'sunflower'], mourningdove: ['millet', 'sunflower'], agoldfinch: ['nyjer', 'sunflower'], egoldfinch: ['nyjer', 'sunflower'] };
  function feedLoad() {
    var s = null; try { s = JSON.parse(localStorage.getItem(FEED_KEY) || 'null'); } catch (e) { s = null; }
    if (!s) s = { sunflower: 55, millet: 40, nyjer: 25, peanuts: 30, suet: 45, t: Date.now(), fills: 0, visits: 0 };
    var hours = Math.max(0, (Date.now() - s.t) / 3.6e6);
    FOODS.forEach(function (k) { s[k] = Math.max(0, s[k] - hours * (k === 'suet' ? 2.5 : 3.5)); });
    s.t = Date.now();
    return s;
  }
  function feedSave(s) { s.t = Date.now(); try { localStorage.setItem(FEED_KEY, JSON.stringify(s)); } catch (e) { /* forgets */ } }
  Flock.prototype.angry = function (b) {
    if (!this.feedNow || Date.now() - this.feedNow.t > 60000) this.feedNow = feedLoad();
    var s = this.feedNow;
    var likes = LIKES[b.kit.sp];
    return !!likes && likes.length > 0 && likes.every(function (k) { return s[k] < 1; });
  };
  Flock.prototype.grumble = function () {
    var self = this, cross = this.idle().filter(function (b) { return self.angry(b); });
    if (!cross.length) return false;
    var b = pick(cross);
    this.speak(b, 'cross');
    if (b.kit.sp === 'cockatoo') this.sound(b, 'call', { vol: 0.5 });
    this.turn(b);
    return true;
  };
  /* go and eat at the feeder */
  Flock.prototype.feed = function (b) {
    var self = this, F = this.feeder;
    if (!F || !F.inView()) return false;
    if (!b) { var idle = this.idle(); if (!idle.length) return false; b = pick(idle); }
    var likes = LIKES[b.kit.sp];
    if (!likes || !likes.length) return false;
    var s = feedLoad(), food = likes.filter(function (k) { return s[k] >= 1; })[0];
    var any = food || FOODS.filter(function (k) { return k !== 'suet' && s[k] >= 1; })[0];
    var spot = F.spot(any === 'suet' ? 'suet' : 'tray', b); if (!spot) return false;
    b.busy = true; this.leave(b); b.pinned = true;
    this.go(b, { x: spot.x, y: spot.y, face: spot.face }, function () {
      if (!any) {
        self.speak(b, 'cross');
        memPut(b.kit.sp, function (r) { r.bond = Math.max(-10, r.bond - 0.3); });
      } else {
        var n = 0;
        (function peck() {
          if (!self.alive() || b.held || b.puff) { b.lean = 0; b.busy = !!b.puff; b.pinned = false; return; }
          b.lean = n % 2 ? 0 : 14 * b.face; self.place(b);
          if (n % 2 === 0) self.bits(b, any === 'suet' ? 'chip' : 'husk', 2);
          if (++n < 10) { setTimeout(peck, reduced ? 400 : 260); return; }
          b.lean = 0; self.place(b);
          var st = feedLoad(); st[any] = Math.max(0, st[any] - 3); st.visits = (st.visits || 0) + 1; feedSave(st); self.feedNow = st; F.draw();
          var liked = likes.indexOf(any) >= 0;
          memPut(b.kit.sp, function (r) { r.fed++; r.bond = Math.min(10, r.bond + (liked ? 0.3 : 0.05)); });
          if (liked) self.speak(b, 'food');
          finish();
        })();
        return;
      }
      finish();
    });
    function finish() {
      setTimeout(function () {
        b.pinned = false; b.busy = false; b.lean = 0;
        if (b.away || b.held || b.puff) return;
        var p = self.freePerch(b); if (p) self.hopTo(b, p);
      }, rnd(800, 2000));
    }
    return true;
  };
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function makeFeeder(flock) {
    if (!/^\/(index\.html)?$/.test(location.pathname)) return null;
    var main = document.querySelector('main'); if (!main) return null;
    var old = document.getElementById('bird-feeder'); if (old) old.remove();
    var box = document.createElement('div'); box.className = 'bird-feeder'; box.id = 'bird-feeder';
    box.innerHTML =
      /* drawn pieces (2 Dec 2026: Seth wanted it as detailed as the birds): a tube feeder drawn empty, the
         seeds tiled behind its glass at their levels, and a suet cake behind the wires of its cage */
      '<div class="bf-art"><svg viewBox="0 -30 264 355" aria-hidden="true"><defs>' +
      ['sunflower', 'millet', 'nyjer', 'peanuts'].map(function (k) { return '<pattern id="bf-p-' + k + '" patternUnits="userSpaceOnUse" width="30" height="30"><image href="' + BIRDS + 'feeder/seed-' + k + '.webp" width="30" height="30"/></pattern>'; }).join('') +
      '<clipPath id="bf-tube"><rect x="85" y="110" width="57" height="178" rx="9"/></clipPath><clipPath id="bf-cake"><rect class="bf-cake-clip" x="184" y="78" width="74" height="72"/></clipPath></defs>' +
      '<path d="M221 20V36" class="bf-wire"/>' +
      '<image href="' + BIRDS + 'feeder/branch.webp" x="0" y="-27" width="264" height="70.4"/>' +
      '<g clip-path="url(#bf-tube)" class="bf-seed"></g>' +
      '<image href="' + BIRDS + 'feeder/feeder.webp" x="50" y="18" width="126.4" height="300"/>' +
      '<image href="' + BIRDS + 'feeder/suet-cake.webp" x="185" y="78" width="72" height="72" clip-path="url(#bf-cake)" class="bf-cake"/>' +
      '<image href="' + BIRDS + 'feeder/suet-cage.webp" x="182" y="34" width="78" height="117.3"/>' +
      '<g class="bf-spots"><circle data-spot="tray" cx="72" cy="290" r="1"/><circle data-spot="tray" cx="153" cy="290" r="1"/><circle data-spot="tray" cx="58" cy="267" r="1"/><circle data-spot="tray" cx="167" cy="267" r="1"/>' +
      '<circle data-spot="suet" cx="221" cy="148" r="1"/><circle data-spot="roof" cx="114" cy="64" r="1"/></g></svg></div>' +
      '<div class="bf-panel"><h2 class="bf-title">Bird feeder</h2>' +
      '<p class="bf-lead">The birds on this site eat here. It empties as real time passes, even while you are away, so top it up. Each species has favourites, and a bird whose favourites run out gets cross on every page.</p>' +
      '<div class="bf-foods" role="group" aria-label="Add food"></div>' +
      '<p class="bf-status" aria-live="polite"></p><p class="bf-likes"></p></div>';
    /* after the last section of content, above the closing acknowledgement */
    var contact = document.getElementById('contact');
    if (contact && contact.parentNode === main) main.insertBefore(box, contact.nextSibling); else main.appendChild(box);
    var foodsBox = box.querySelector('.bf-foods'), seedG = box.querySelector('.bf-seed'), cakeClip = box.querySelector('.bf-cake-clip'), status = box.querySelector('.bf-status');
    FOODS.forEach(function (k) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'bf-food'; btn.dataset.food = k;
      btn.innerHTML = '<span class="bf-swatch" style="background:' + FOOD[k][1] + ' url(' + BIRDS + 'feeder/' + (k === 'suet' ? 'suet-cake' : 'seed-' + k) + '.webp) center/cover"></span><span class="bf-name">' + (k === 'suet' ? 'Hang new suet' : 'Add ' + FOOD[k][0].toLowerCase()) + '</span><span class="bf-meter"><span></span></span>';
      btn.addEventListener('click', function () { add(k); });
      foodsBox.appendChild(btn);
    });
    function add(k) {
      finishFieldTask('feeder');
      var s = feedLoad();
      s[k] = k === 'suet' ? 100 : Math.min(100, s[k] + 25); s.fills = (s.fills || 0) + 1; feedSave(s); flock.feedNow = s; draw();
      if (window.MintBirdSounds) window.MintBirdSounds.crack({ vol: 0.25, clicks: 5 });
      var fans = flock.birds.filter(function (b) { return !b.away && flock.seen(b) && (LIKES[b.kit.sp] || []).indexOf(k) >= 0; });
      fans.slice(0, 3).forEach(function (b, i) {
        memPut(b.kit.sp, function (r) { r.bond = Math.min(10, r.bond + 0.2); });
        setTimeout(function () { flock.speak(b, 'food'); flock.hearts(b, 2); }, i * 500);
      });
      setTimeout(function () { var idle = flock.idle(); if (idle.length) flock.feed(pick(idle)); }, 1200);
    }
    function draw() {
      var s = feedLoad(); flock.feedNow = s;
      /* seeds stack up from the bottom of the tube, each a layer as deep as its level; the cake is eaten from the top */
      var y = 287; seedG.innerHTML = '';
      ['nyjer', 'millet', 'peanuts', 'sunflower'].forEach(function (k) {
        var h = s[k] / 100 * 43.5; if (h < 0.5) return; y -= h;
        var r = document.createElementNS(NS, 'rect'); r.setAttribute('x', 84); r.setAttribute('y', y.toFixed(1)); r.setAttribute('width', 59); r.setAttribute('height', (h + 0.6).toFixed(1)); r.setAttribute('fill', 'url(#bf-p-' + k + ')');
        seedG.appendChild(r);
        var top = document.createElementNS(NS, 'path'); top.setAttribute('d', 'M84 ' + y.toFixed(1) + 'q14 -3 29 0t30 0'); top.setAttribute('class', 'bf-seed-top'); seedG.appendChild(top);
      });
      var sh = s.suet / 100 * 72; cakeClip.setAttribute('y', (150 - sh).toFixed(1)); cakeClip.setAttribute('height', sh.toFixed(1));
      Array.prototype.forEach.call(foodsBox.children, function (btn) { btn.querySelector('.bf-meter span').style.width = Math.round(s[btn.dataset.food]) + '%'; });
      var present = flock.birds.filter(function (b) { return !b.away && LIKES[b.kit.sp]; });
      var favourites = present.map(function (b) { return b.info.name + ' likes ' + LIKES[b.kit.sp].map(function (k) { return FOOD[k][0].toLowerCase(); }).join(' and '); });
      box.querySelector('.bf-likes').textContent = favourites.length ? favourites.join('. ') + '.' : '';
      var total = FOODS.reduce(function (a, k) { return a + s[k]; }, 0), cross = present.map(function (b) { return b.kit.sp; }).filter(function (sp) { return LIKES[sp].every(function (k) { return s[k] < 1; }); });
      status.textContent = (total < 1 ? 'Empty. The birds are cross.' : cross.length ? 'Out of food for the ' + cross.map(function (sp) { return SPECIES[sp].name; }).join(', ') + '.' : total < 80 ? 'Running low.' : 'Plenty in.') +
        ' Topped up ' + plural(s.fills || 0, 'time') + '; ' + plural(s.visits || 0, 'bird visit') + '.';
    }
    draw(); setInterval(draw, 60000);
    return {
      el: box, draw: draw,
      inView: function () { var r = box.getBoundingClientRect(); return r.bottom > 80 && r.top < window.innerHeight - 60; },
      /* where on the feeder a bird can stand, in the flock's coordinates */
      spot: function (kind, b) {
        var o = flock.origin(), list = Array.prototype.filter.call(box.querySelectorAll('[data-spot]'), function (c) { return c.getAttribute('data-spot') === kind; });
        var taken = flock.birds.filter(function (x) { return x !== b && x.pinned; }).map(function (x) { return x.x; });
        list = list.filter(function (c) { var r = c.getBoundingClientRect(); return !taken.some(function (tx) { return Math.abs(tx - (r.left - o.x)) < 24; }); });
        if (!list.length) return null;
        var c = pick(list), r = c.getBoundingClientRect();
        return { x: r.left + r.width / 2 - o.x, y: r.top + r.height / 2 - o.y, face: (r.left - box.getBoundingClientRect().left) < 110 ? 1 : -1 };
      }
    };
  }

  /* the less frequent things, by weight; sleepier at night, by the visitor's own clock */
  Flock.prototype.event = function () {
    var h = new Date().getHours(), night = h < 6 || h >= 21, self = this;
    var feeding = this.feeder && this.feeder.inView() ? 30 : 0, grumpy = this.birds.some(function (o) { return self.angry(o); }) ? 8 : 0;
    var menu = [[5, 'fight'], [feeding, 'feed'], [grumpy, 'grumble'], [22, 'trick'], [13, 'nuzzle'], [13, 'flyOff'], [night ? 18 : 6, 'sleep'], [4, 'chorus'], [4, 'murmur'], [4, 'surprise'], [10, 'gripWord'], [7, 'stealWord'], [7, 'spell']];
    var tot = menu.reduce(function (a, m) { return a + m[0]; }, 0), r = Math.random() * tot;
    for (var i = 0; i < menu.length; i++) { r -= menu[i][0]; if (r <= 0) break; }
    var name = menu[Math.min(i, menu.length - 1)][1];
    return self[name]() || self.trick() || self.nuzzle();
  };
  /* shuffles every few seconds; a nuzzle or a flight into the distance less often */
  Flock.prototype.schedule = function (kind) {
    var self = this;
    clearTimeout(this.timers[kind]);
    if (STILL) return;
    var wait = kind === 'arrival' ? rnd(22000, 85000) : kind === 'shuffle' ? (reduced ? rnd(10000, 18000) : rnd(2000, 6500)) : (reduced ? rnd(35000, 60000) : rnd(9000, 30000));
    this.timers[kind] = setTimeout(function () {
      if (!self.alive()) return;
      if (!document.hidden) {
        if (self.tame) {
          if (kind === 'shuffle') { var pf = self.birds.filter(function (b) { return b.puff && !b.flyingNow && !b.held && self.seen(b); }); if (pf.length) self.turn(pick(pf)); }
        }
        else if (kind === 'arrival') self.visitor();
        else if (kind === 'shuffle') { if (Math.random() < 0.22) self.trick() || self.shuffle(); else self.shuffle(); }
        else self.event();
      }
      self.schedule(kind);
    }, wait * this.pace);
  };

  /* "ash" typed anywhere outside a text field tames every wren: they come back, look at you with
     hearts, and each click puffs them up. "ash" again lets them go wild. Nothing typed is blocked. */
  Flock.prototype.setTame = function (on) {
    var self = this;
    this.tame = on;
    this.birds.forEach(function (b, i) {
      if (on && b.away) {
        var p = self.freePerch(b);
        if (p) { b.away = false; b.g.style.display = ''; b.g.style.opacity = '0'; b.g.removeAttribute('aria-hidden'); b.g.setAttribute('tabindex', '0'); self.settle(b, p); b.x = p.x; b.y = p.y; b.scale = 1; self.place(b); self.fade(b, 0, 1, 500); }
      }
      b.g.setAttribute('aria-label', on ? 'A tame ' + b.info.name + '. Press to puff it up.' : 'A ' + b.info.name + '. Press it and see what it does.');
      if (!on) return;
      setTimeout(function () {
        if (!self.alive() || b.flyingNow || b.away) return;
        if (!b.puff) { self.perched(b, b.kit.doting); b.face = 1; self.place(b); }
        self.hearts(b, 3);
        setTimeout(function () { if (!b.puff && !b.dote) { self.perched(b, b.own); self.place(b); } }, 3500);
      }, 200 + i * 90);
    });
    this.toast(on ? 'The birds are tame. Puff them up!' : 'The birds are wild again.');
  };

  /* which birds come: different species, at random; ?birds=cockatoo,finch asks for particular ones */
  /* ---- the Aviary's record (2 Dec 2026): which birds you have caught (by plumping them, below).
     Kept in localStorage ("mint-bird-dex"). Some birds are rarer than others, and the rarer ones take
     far more plumping; house sparrows are common and graded A (plumptious) to D (not plump) by how far you
     had plumped the one you caught. The Grand Tour and the wardrobe trials open the rainbow wren’s fieldwork. -------------------------------- */
  var RARITY = { sparrow: 30, chickadee: 14, cardinal: 12, wren: 12, mourningdove: 12, bluejay: 11, downy: 10, agoldfinch: 10, chicken: 9, nuthatch: 9, bluebird: 8,
    goose: 8, stellersjay: 7, egoldfinch: 7, finch: 6, gnatcatcher: 6, creeper: 5, canyonwren: 5, rosella: 5, fairywren: 5, peregrine: 4, cockatoo: 4,
    barrengoose: 3, ganggang: 3, pygmyowl: 2, condor: 1 };
  var TRUST = { cockatoo: 18, ganggang: 17, finch: 16 };
  /* each page has birds that like it best; they turn up there far more often (Seth, 2 Dec: "hidden all around the site") */
  var HABITAT = { '/cv/': ['condor', 'peregrine', 'pygmyowl'], '/guide/': ['creeper', 'gnatcatcher', 'downy'], '/newsletter/': ['bluejay', 'stellersjay', 'chickadee'],
    '/governing-with-agents/': ['goose', 'barrengoose'], '/ai-culture/': ['fairywren', 'rosella', 'cockatoo'], '/corpus-map/': ['canyonwren', 'nuthatch'],
    '/data-dash/': ['chicken', 'sparrow'], '/agent-reports/': ['mourningdove', 'bluebird', 'agoldfinch', 'egoldfinch'], '/nc/': ['pygmyowl', 'peregrine'] };
  function habitatWeight(n) {
    var path = location.pathname.replace(/index\.html$/, ''), h = HABITAT[path] || [];
    var night = new Date().getHours(); night = night < 6 || night >= 21;
    return (h.indexOf(n) >= 0 ? 6 : 1) * (n === 'pygmyowl' && night ? 3 : 1);
  }
  var DEX_KEY = 'mint-bird-dex', fieldwork;
  var fieldTasks = {
    feeder: 'Could you fill the bird feeder on the MINT home page?',
    habitat: 'Show a friend its natural habitat in your Aviary.',
    map: 'Open the Corpus Map and pick a paper or a topic for me.'
  };
  function canMeetRainbow() { return fieldwork && fieldwork.eligible(); }
  function finishFieldTask(key) {
    if (fieldwork && fieldwork.complete(key) && window.MintWrens.flock) window.MintWrens.flock.toast('Wren fieldwork • 12 XP earned.');
  }
  function hearMapChoice(doc) {
    if (!doc) return;
    doc.addEventListener('click', function (event) {
      if (event.target.closest && event.target.closest('canvas,.filter-chip,.paper-node,[data-paper],#graph svg')) finishFieldTask('map');
    });
  }
  if (/^\/corpus-map(?:\/|$)/.test(location.pathname)) {
    var mapFrame = document.querySelector('iframe[src*="paper-map"]');
    if (mapFrame) {
      hearMapChoice(mapFrame.contentDocument);
      mapFrame.addEventListener('load', function () { hearMapChoice(mapFrame.contentDocument); });
    }
  }
  function rainbowTrust(flock,b) {
    if (b.caughtNow || dexAll().rainbow) return;
    var t = fieldwork.progress(), path = location.pathname.replace(/index\.html$/, ''), previous = t.visits[path] || 0;
    t.met = true; t.visits[path] = Math.min(6, previous + 1); fieldwork.save(t);
    var plumps = Object.values(t.visits).reduce(function (a,n) { return a+n; }, 0);
    var missing = Object.keys(fieldTasks).find(function (k) { return !t.tasks[k]; });
    if (!missing && plumps >= 24) { b.caughtNow = true; flock.caught(b,'rainbow',plumps); return; }
    if (b.puff === 1 || previous === 5) {
      var hint = missing ? fieldTasks[missing] : 'Meet me on another MINT page for a few more plumps.';
      flock.say(b, hint);
      flock.toast((Math.min(24,plumps) + Object.keys(t.tasks).length * 12) + ' / 60 wren XP. ' + hint);
    }
  }
  function dexAll() { try { return JSON.parse(localStorage.getItem(DEX_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function dexPut(key, fn) { var d = dexAll(), r = d[key] || { first: Date.now(), count: 0 }; fn(r); d[key] = r; try { localStorage.setItem(DEX_KEY, JSON.stringify(d)); } catch (e) { /* forgets */ } return r; }
  window.MintWrens.dex = dexAll;
  function gradeOf(p) { return p >= 80 ? 'A' : p >= 50 ? 'B' : p >= 30 ? 'C' : 'D'; }
  var GRADE_WORD = { A: 'plumptious', B: 'quite plump', C: 'somewhat plump', D: 'not plump' };
  Flock.prototype.befriend = function (b) {
    var key = b.rainbow ? 'rainbow' : b.kit.sp, isNew = !dexAll()[key], name = b.mem ? b.mem.name : 'This bird';
    dexPut(key, function (r) { r.count++; r.name = name; if (key === 'sparrow') r.grade = gradeOf(b.maxPuff || b.puff); });
    if (isNew) this.toast(name + ' the ' + (b.rainbow ? 'Rainbow Carolina Wren' : b.info.name) + ' trusts you now, and has joined your Aviary.');
  };
  Flock.prototype.grade = function (b) {
    var g = gradeOf(b.maxPuff || b.puff), old = (dexAll().sparrow || {}).grade;
    if (!dexAll().sparrow || (old && old <= g)) return;   /* only a caught sparrow is graded */
    dexPut('sparrow', function (r) { r.grade = g; });
    if (old) this.toast('House sparrow regraded: ' + g + ', ' + GRADE_WORD[g] + '.');
  };

  /* ---- bird fights (2 Dec 2026). The Americans and the Australians don't get on, and the nuthatch
     fights anyone. Two birds meet in a cloud of feathers; you can back one, and every puff you give a
     spectator cheers your bird on. The winner ends up enormously plump; the loser deflates and sulks
     on a gloomy word. ------------------------------------------------------------------------------- */
  var AUSSIE = { finch: 1, cockatoo: 1, ganggang: 1, fairywren: 1, rosella: 1, barrengoose: 1 };
  var GLOOM = /\b(no|not|never|none|nothing|fail(ed|s|ure)?|bad|worse|worst|loss|lose|lost|against|without|risk|risks|harm|harms|problem|problems|difficult|crisis|threat|threats|danger|dangerous|wrong|cannot|can't|isn't|don't|doesn't|unfortunately|sadly|end)\b/gi;
  Flock.prototype.fight = function () {
    var self = this, idle = this.idle(); if (idle.length < 2 || this.fighting || reduced) return false;
    /* who picks the fight: a nuthatch if there is one, else someone; and whom: preferably the other side */
    var a = idle.filter(function (o) { return o.kit.sp === 'nuthatch'; })[0] || pick(idle);
    var rest = idle.filter(function (o) { return o !== a; }), foes = rest.filter(function (o) { return !AUSSIE[o.kit.sp] !== !AUSSIE[a.kit.sp]; });
    var b = pick(foes.length ? foes : rest);
    var spot = this.freePerch(a) || a.perch; if (!spot) return false;
    this.fighting = { a: a, b: b, cheer: { a: 0, b: 0 }, bet: null };
    a.busy = b.busy = true; this.leave(a); this.leave(b);
    var arrived = 0;
    function both() { if (++arrived === 2) self.brawl(spot); }
    this.go(a, { x: spot.x - 10, y: spot.y, face: 1 }, both);
    setTimeout(function () { self.go(b, { x: spot.x + 10, y: spot.y, face: -1 }, both); }, 300);
    return true;
  };
  Flock.prototype.brawl = function (spot) {
    var self = this, F = this.fighting, a = F.a, b = F.b, o = this.origin();
    /* the cloud */
    var cloud = document.createElementNS(NS, 'g'); cloud.setAttribute('class', 'bird-brawl');
    for (var i = 0; i < 7; i++) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', rnd(10, 18).toFixed(1)); cloud.appendChild(c); }
    this.layer.appendChild(cloud);
    /* the betting slip */
    var slip = document.createElement('div'); slip.className = 'bird-fight'; slip.setAttribute('role', 'dialog'); slip.setAttribute('aria-label', 'Bird fight');
    var an = (a.mem ? a.mem.name + ' the ' : 'the ') + a.info.name, bn = (b.mem ? b.mem.name + ' the ' : 'the ') + b.info.name;
    slip.innerHTML = '<b>Bird fight!</b><span class="bf-vs"></span><span class="bf-bets"><button type="button" data-side="a"></button><button type="button" data-side="b"></button></span><small>Back one. Plump the birds watching to cheer yours on.</small>';
    slip.querySelector('.bf-vs').textContent = an + ' vs ' + bn;
    slip.querySelector('[data-side="a"]').textContent = 'Back ' + (a.mem ? a.mem.name : 'the ' + a.info.name);
    slip.querySelector('[data-side="b"]').textContent = 'Back ' + (b.mem ? b.mem.name : 'the ' + b.info.name);
    Array.prototype.forEach.call(slip.querySelectorAll('button'), function (btn) {
      btn.addEventListener('click', function () {
        if (F.bet) return; F.bet = btn.getAttribute('data-side');
        Array.prototype.forEach.call(slip.querySelectorAll('button'), function (x) { x.disabled = true; x.classList.toggle('on', x === btn); });
      });
    });
    document.body.appendChild(slip);
    var t0 = performance.now(), dur = 8500, speaker = pick([a, b]);
    this.sound(a, 'call', { vol: 0.5 }); setTimeout(function () { self.sound(b, 'call', { vol: 0.5 }); }, 400);
    var cry = setInterval(function () {
      self.speak(speaker, 'retort'); self.bits(speaker, 'chip', 3);
      speaker = speaker === a ? b : a;
    }, 3200);
    (function frame(now) {
      if (!self.alive()) return;
      var t = (now - t0) / dur, k = Math.sin(now / 45);
      [a, b].forEach(function (x, i) { x.lift = -Math.abs(Math.sin(now / (90 + i * 20))) * 14; x.tilt = 18 * Math.sin(now / (70 + i * 15)); x.dx = (i ? -1 : 1) * 6 * k; x.face = (now / 400 + i) % 2 < 1 ? (i ? -1 : 1) : (i ? 1 : -1); self.place(x); });
      Array.prototype.forEach.call(cloud.children, function (c, j) {
        c.setAttribute('cx', (spot.x + 22 * Math.cos(now / 160 + j * 0.9)).toFixed(1));
        c.setAttribute('cy', (spot.y - 22 + 14 * Math.sin(now / 130 + j * 1.3)).toFixed(1));
      });
      if (t < 1) { requestAnimationFrame(frame); return; }
      clearInterval(cry); cloud.remove();
      [a, b].forEach(function (x) { x.lift = 0; x.tilt = 0; x.dx = 0; });
      /* who wins: size, how much the bird likes you, and the crowd */
      var pa = a.sz * (1 + 0.04 * ((a.mem && a.mem.bond) || 0)) * (1 + 0.15 * F.cheer.a), pb = b.sz * (1 + 0.04 * ((b.mem && b.mem.bond) || 0)) * (1 + 0.15 * F.cheer.b);
      var aWins = Math.random() < pa / (pa + pb), win = aWins ? a : b, lose = aWins ? b : a;
      var called = F.bet ? (F.bet === 'a') === aWins : null;
      slip.innerHTML = '<b>' + (win.mem ? win.mem.name : 'The ' + win.info.name) + ' wins!</b><small>' + (called === true ? 'You called it.' : called === false ? 'Unlucky.' : 'No bet placed.') + '</small>';
      setTimeout(function () { slip.classList.add('gone'); setTimeout(function () { slip.remove(); }, 800); }, 3200);
      if (called) memPut(win.kit.sp, function (r) { r.bond = Math.min(10, r.bond + 0.5); });
      self.fighting = null;
      self.victory(win); self.sulk(lose);
    })(performance.now());
  };
  /* the winner: as plump as a bird can be */
  Flock.prototype.victory = function (b) {
    var self = this; b.busy = false; b.pinned = false;
    var p = this.freePerch(b, null, 200); if (p) this.settle(b, p);
    b.puff = 30; b.busy = true; b.dote = false;
    this.perched(b, b.kit.puffed); this.resize(b, puffSize(30)); this.fidget(); this.dote(b);
    clearTimeout(b.deflate); b.deflate = setTimeout(function () { self.deflate(b); }, 9000);
    this.speak(b, 'boast');
  };
  /* the loser: deflated, sulking on a gloomy word if there is one in view */
  Flock.prototype.sulk = function (b) {
    var self = this, hits = this.findText(this.viewText(), GLOOM, b).slice(0, 6);
    b.puff = 0; b.dote = false; this.perched(b, b.own); this.resize(b, 0.78);
    this.speak(b, 'retort');
    var done = function () { setTimeout(function () { self.letGo(b); b.trick = false; b.busy = false; self.resize(b, 1); self.offWord(b); }, rnd(9000, 15000)); };
    if (!hits.length) { b.busy = false; var p = this.freePerch(b); if (p) this.hopTo(b, p, function () { self.resize(b, 0.78); done(); }); else done(); return; }
    var hit = pick(hits); b.busy = true;
    setTimeout(function () {
      self.toWord(b, hit, function () {
        var s = mark(hit, 'bird-gloom'); b.marks = s ? [s] : []; b.trick = true; b.busy = false; self.resize(b, 0.78);
        done();
      });
    }, 900);
  };
  /* during a fight, puffing a spectator cheers on the bird you backed */
  Flock.prototype.cheer = function (b) {
    var F = this.fighting; if (!F || !F.bet || b === F.a || b === F.b) return;
    F.cheer[F.bet]++;
    if (Math.random() < 0.4) this.sound(b, 'call', { vol: 0.35 });
  };

  /* ---- catching (2 Dec 2026, second version): Seth dropped the secret tap rhythms. A bird joins your
     Aviary once you have plumped it far enough in one go (stop for six seconds and it starts to let
     the air out). Common birds take a couple of dozen plumps; rare ones hundreds; the condor over
     three hundred. The rainbow wren remembers its plumps and fieldwork across visits. */
  function catchAt(key) { if (key === 'rainbow') return 24; return Math.round(12 + 300 / Math.max(1, Math.min(30, RARITY[key] || 6))); }
  window.MintWrens.catchAt = catchAt;
  Flock.prototype.trust = function (b) {
    if (b.rainbow) { rainbowTrust(this,b); return; }
    var key = b.kit.sp, need = catchAt(key), p = b.puff;
    if (p >= 15) b.secretPending = true;
    if (p >= need && !b.caughtNow) { b.caughtNow = true; this.caught(b, key, need); return; }
    if (b.caughtNow) return;
    if (p >= need * 0.8 && (b.told || 0) < 2) { b.told = 2; this.speak(b, 'trust'); }
    else if (p >= need * 0.5 && (b.told || 0) < 1) { b.told = 1; this.hearts(b, 2); this.toast((b.mem ? b.mem.name : 'This bird') + ' is halfway to joining your Aviary.'); }
  };
  Flock.prototype.caught = function (b, key, need) {
    var isNew = !dexAll()[key], name = b.mem ? b.mem.name : 'This bird', what = b.rainbow ? 'Rainbow Carolina Wren' : b.info.name;
    dexPut(key, function (r) { r.count++; r.name = name; r.plumps = need; if (key === 'sparrow') r.grade = gradeOf(b.maxPuff || b.puff || 0); });
    clueSpecies.delete(key);
    this.hearts(b, 8); this.sound(b, 'call', { vol: 0.6 });
    for (var i = 0; i < 6; i++) this.bits(b, 'note', 1);
    this.toast(isNew ? name + ' the ' + what + ' has joined your Aviary, after ' + need + ' plumps.' : name + ' the ' + what + ' already lives in your Aviary.');
    if (isNew) memPut(b.kit.sp, function (r) { r.bond = Math.min(10, r.bond + 2); });
  };
  /* ---- secret tricks (2 Dec 2026): plump a bird past fifteen and, once it has deflated, it does something it doesn't otherwise ---- */
  var lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  document.addEventListener('pointermove', function (e) { lastPointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
  function shakeEl(el, ms, how) {
    if (!el || reduced) return;
    var old = el.style.transform, oldT = el.style.transition, oldO = el.style.transformOrigin;
    el.style.transition = 'transform .35s'; el.style.transformOrigin = how === 'lid' ? '50% 0' : how === 'door' ? '0 50%' : '50% 50%';
    el.style.transform = how === 'lid' ? 'perspective(600px) rotateX(28deg)' : how === 'door' ? 'perspective(600px) rotateY(-24deg)' : 'translateX(2px)';
    setTimeout(function () { el.style.transform = old; setTimeout(function () { el.style.transition = oldT; el.style.transformOrigin = oldO; }, 400); }, ms);
  }
  Flock.prototype.nearestBox = function (b, sel) {
    var o = this.origin(), best = null, d = Infinity;
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
      if (el.closest(SKIP_SEL) || el.closest('.bird-feeder')) return;
      var r = el.getBoundingClientRect(); if (r.width < 60 || r.height < 16 || r.bottom < 60 || r.top > window.innerHeight) return;
      var e = Math.hypot(r.left + r.width / 2 - o.x - b.x, r.top + r.height / 2 - o.y - b.y); if (e < d) { d = e; best = el; }
    });
    return best;
  };
  /* a big soft shadow sweeps over the page, like something huge flying over */
  function shadowPass() {
    if (reduced) return;
    var d = document.createElement('div'); d.className = 'bird-shadow'; document.body.appendChild(d);
    var t0 = 0; (function f(now) { if (!t0) t0 = now; var t = Math.min(1, (now - t0) / 2600); d.style.transform = 'translate(' + (-40 + 160 * t) + 'vw,' + (10 + 20 * t) + 'vh)'; if (t < 1) requestAnimationFrame(f); else d.remove(); })(performance.now());
  }
  /* something small drifts from the bird to where your pointer is */
  Flock.prototype.gift = function (b, kind) {
    var o = this.origin(), el = document.createElementNS(NS, 'g'), self = this;
    el.innerHTML = kind === 'petal' ? '<path d="M0 -7C6 -6 8 2 0 7C-8 2 -6 -6 0 -7Z" fill="#f48fb1" stroke="#3a2a2a" stroke-width="1"/>' : '<path d="M0 4C-7-2-11-7-6-11C-3-13 0-11 0-8C0-11 3-13 6-11C11-7 7-2 0 4Z" fill="#f27c95" stroke="#3a2a2a" stroke-width="1.2"/>';
    this.layer.appendChild(el);
    var x0 = b.x, y0 = b.y - b.sz * 0.6, x1 = lastPointer.x - o.x, y1 = lastPointer.y - o.y, t0 = 0;
    (function f(now) { if (!t0) t0 = now; var t = Math.min(1, (now - t0) / 2200), k = t * t * (3 - 2 * t);
      el.setAttribute('transform', 'translate(' + (x0 + (x1 - x0) * k + 12 * Math.sin(t * 9)).toFixed(1) + ' ' + (y0 + (y1 - y0) * k).toFixed(1) + ') rotate(' + (t * 300).toFixed(0) + ') scale(1.6)');
      if (t < 1) requestAnimationFrame(f); else setTimeout(function () { el.remove(); }, 2500); })(performance.now());
    void self;
  };
  /* the bird follows your pointer for a few seconds (the goose, honking) */
  Flock.prototype.chase = function (b, words) {
    var self = this, t0 = performance.now(), last = 0;
    b.busy = true; this.leave(b); b.pinned = true;
    (function f(now) {
      if (!self.alive() || b.held) { b.busy = false; b.pinned = false; return; }
      var o = self.origin(), tx = lastPointer.x - o.x + 30, ty = lastPointer.y - o.y + 20;
      b.x += (tx - b.x) * 0.06; b.y += (ty - b.y) * 0.06; b.face = tx > b.x ? 1 : -1; b.lift = -Math.abs(Math.sin(now / 120)) * 5; self.place(b);
      if (now - last > 900) { last = now; self.say(b, pick(words), true); }
      if (now - t0 < 5500) requestAnimationFrame(f); else { b.lift = 0; b.busy = false; b.pinned = false; var p = self.freePerch(b); if (p) self.hopTo(b, p); }
    })(t0);
  };
  Flock.prototype.secret = function (b) {
    var self = this, sp = b.rainbow ? 'rainbow' : b.kit.sp, near;
    if (b.info.regional) {
      var pose = pick(b.info.actions.filter(function (id) { return id !== b.lastAction; })) || 'display';
      b.lastAction = pose;
      this.hold(b, pose, 5200);
      this.speak(b, 'trick');
      this.hearts(b, 4);
      this.sound(b, 'call', { vol: 0.55 });
      return;
    }
    var S = {
      wren: function () { if (b.kit.poses['wren-tiny-hat']) self.hold(b, 'wren-tiny-hat', 5000); self.say(b, 'hard hat on'); },
      rainbow: function () { self.say(b, 'free me', true); self.hearts(b, 10); },
      cardinal: function () { self.say(b, 'who is THAT?'); var g = b.pose.cloneNode(true); g.style.opacity = 0.45; b.g.appendChild(g); g.setAttribute('transform', 'translate(' + (b.face * b.sz * 0.9) + ' 0) scale(-1 1)'); var n = 0; (function peck() { b.lean = n % 2 ? 0 : 12 * b.face; self.place(b); if (++n < 12) setTimeout(peck, 180); else { b.lean = 0; self.place(b); g.remove(); self.say(b, 'I won'); } })(); },
      nuthatch: function () { self.say(b, 'yank!'); self.tween(b, 900, function (t) { b.tilt = 360 * t; }, function () { b.tilt = 0; self.place(b); }); },
      downy: function () { self.drum(b); near = self.nearestBox(b, 'p,h2,h3,[class*="card"]'); shakeEl(near, 700); setTimeout(function () { self.drum(b); self.say(b, 'BRRRRRT', true); }, 1500); },
      chickadee: function () { self.say(b, 'chick-a-dee-dee-dee-dee-dee-dee-dee-dee', true); self.birds.forEach(function (o) { if (o !== b && !o.busy && !o.away) self.turn(o); }); },
      finch: function () { self.say(b, 'hoo? (owl finch)'); },
      cockatoo: function () { near = self.nearestBox(b, '[class*="card"],[class*="tile"],table,figure,blockquote,pre'); shakeEl(near, 2200, 'lid'); self.say(b, 'bin open', true); self.sound(b, 'call', { vol: 0.5 }); },
      ganggang: function () { near = self.nearestBox(b, 'h2,h3,[class*="card"]'); shakeEl(near, 2000, 'door'); self.say(b, 'creeeeeeak'); },
      sparrow: function () { b.busy = false; self.stealWord(b); },
      pygmyowl: function () { self.hold(b, 'swivel', 4000); self.say(b, 'I have eyes in the back of my head', true); self.birds.forEach(function (o, i) { if (o !== b && !o.busy && !o.away && o.sz < 60) setTimeout(function () { self.say(o, pick(['OWL!', 'mob it!', '!!!'])); }, 300 + i * 250); }); },
      condor: function () { self.hold(b, 'spread', 4000); shadowPass(); self.say(b, 'three metres, darling', true); },
      peregrine: function () { var o = self.origin(), v = self.view(), y = b.y; b.busy = true; self.leave(b); self.say(b, '389 km/h', true); self.flight(b, { x: b.x + 60 * b.face, y: v.bottom - o.y + 120 }, { dur: 600, lift: 10 }, function () { b.g.style.opacity = '0'; setTimeout(function () { b.g.style.opacity = '1'; b.x = v.lo - o.x - 40; b.y = y - 200; var p = self.freePerch(b); if (p) { self.settle(b, p); self.flight(b, { x: p.x, y: p.y, perch: p }, { dur: 700 }, function () { b.busy = false; self.landHop(b); }); } else b.busy = false; }, 900); }); },
      bluebird: function () { var d = document.createElement('div'); d.className = 'bird-sky'; document.body.appendChild(d); setTimeout(function () { d.classList.add('gone'); setTimeout(function () { d.remove(); }, 1600); }, 1800); self.say(b, 'I carry the sky'); },
      stellersjay: function () { self.say(b, 'KREEE-AR (hawk impression)', true); if (window.MintBirdSounds && window.MintBirdSounds.ready()) window.MintBirdSounds.call('peregrine', { vol: 0.5 }); self.birds.forEach(function (o, i) { if (o !== b && !o.busy && !o.away && o.sz < 60) setTimeout(function () { self.flyOff(o); }, 200 + i * 150); }); },
      bluejay: function () { self.say(b, 'KEE-YER (I am a hawk)', true); if (window.MintBirdSounds && window.MintBirdSounds.ready()) window.MintBirdSounds.call('peregrine', { vol: 0.5 }); self.birds.forEach(function (o, i) { if (o !== b && !o.busy && !o.away && o.sz < 60) setTimeout(function () { self.flyOff(o); }, 200 + i * 150); }); },
      fairywren: function () { self.hold(b, 'petal', 3000); self.say(b, 'a petal, for you'); setTimeout(function () { self.gift(b, 'petal'); }, 600); },
      rosella: function () { b.flipY = -1; self.place(b); self.say(b, 'look, no hands'); setTimeout(function () { b.flipY = 1; self.place(b); }, 2600); },
      canyonwren: function () { self.hold(b, 'sing', 3000); for (var i = 0; i < 9; i++) (function (i) { setTimeout(function () { var o = self.origin(), t = document.createElementNS(NS, 'text'); t.textContent = '♪'; t.setAttribute('class', 'bird-note'); self.layer.appendChild(t); var x = b.x + i * 14 * b.face, y = b.y - b.sz - 10, t0 = 0; (function f(now) { if (!t0) t0 = now; var k = Math.min(1, (now - t0) / 1400); t.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + (y + k * (60 + i * 12)).toFixed(1) + ')'); t.style.opacity = 1 - k; if (k < 1) requestAnimationFrame(f); else t.remove(); })(performance.now()); void o; }, i * 160); })(i); },
      gnatcatcher: function () { for (var i = 0; i < 5; i++) (function (i) { var g = document.createElementNS(NS, 'circle'); g.setAttribute('r', 1.6); g.setAttribute('fill', '#222'); self.layer.appendChild(g); var t0 = 0, cx = b.x + rnd(-40, 40), cy = b.y - b.sz - rnd(10, 40), end = 900 + i * 450; (function f(now) { if (!t0) t0 = now; var e = now - t0; g.setAttribute('cx', (cx + 14 * Math.sin(e / 70 + i)).toFixed(1)); g.setAttribute('cy', (cy + 10 * Math.cos(e / 55 + i * 2)).toFixed(1)); if (e < end) requestAnimationFrame(f); else { g.remove(); self.hold(b, 'gnat', 400); self.say(b, 'snap'); } })(performance.now()); })(i); },
      goose: function () { self.chase(b, ['HONK', 'HONK HONK', 'HJONK', 'peace was never an option']); },
      barrengoose: function () { var others = self.birds.filter(function (o) { return o !== b && !o.away && !o.busy && self.seen(o); }); if (!others.length) { self.say(b, 'grunt'); return; } var t = others.sort(function (p, q) { return hyp(p, b) - hyp(q, b); })[0]; self.say(b, 'MY grass', true); self.go(b, { x: t.x - 20 * (t.x > b.x ? 1 : -1), y: t.y }, function () { self.flyOff(t); self.say(b, 'and stay out'); }); },
      creeper: function () { near = self.nearestBox(b, '[class*="card"],p,figure,img'); if (!near) return; var r = near.getBoundingClientRect(), o = self.origin(), x = r.left - o.x - 4, y0 = r.bottom - o.y, y1 = r.top - o.y + b.sz; b.busy = true; self.leave(b); self.go(b, { x: x, y: y0 }, function () { if (b.kit.poses.climb) self.perched(b, b.kit.poses.climb); self.tween(b, 3200, function (t) { b.y = y0 + (y1 - y0) * t; b.lift = -Math.abs(Math.sin(t * 30)) * 2; }, function () { b.lift = 0; self.say(b, 'seee'); b.busy = false; self.perched(b, b.own); var p = self.freePerch(b); if (p) self.hopTo(b, p); }); }); },
      chicken: function () { self.hold(b, 'flap', 1500); self.say(b, 'BAWK BAWK BA-GAWK', true); setTimeout(function () { self.layEgg(b); }, 700); },
      mourningdove: function () { self.say(b, 'fwhee-fwhee (wing whistle)'); setTimeout(function () { self.flyOff(b); }, 600); },
      agoldfinch: function () { self.say(b, 'po-ta-to-chip!'); var o = self.origin(), v = self.view(), y = b.y, x0 = b.x, x1 = (b.x - o.x < (v.lo + v.hi) / 2 ? v.hi : v.lo) - o.x; b.busy = true; self.leave(b); self.tween(b, 2600, function (t) { b.x = x0 + (x1 - x0) * t; b.y = y - 40 - 26 * Math.abs(Math.sin(t * Math.PI * 4)); b.face = x1 > x0 ? 1 : -1; if (b.kit.wings) self.flying(b, b.kit.wings.side[Math.floor(t * 40) % 4]); }, function () { b.busy = false; b.y = y; var p = self.freePerch(b); if (p) self.hopTo(b, p); }); },
      egoldfinch: function () { self.hold(b, 'sing', 2600); self.say(b, 'a charm of goldfinches'); for (var i = 0; i < 12; i++) self.bits(b, 'gold', 1); }
    };
    (S[sp] || S.wren)();
    if (sp !== 'stellersjay' && sp !== 'bluejay') this.sound(b, 'call', { vol: 0.55 });
  };

  /* Draw the region before the bird. Keeping the tickets for this tab lets a reader
     encounter both countries while moving between pages. Rarity still applies within each region. */
  var regionCounts = { MD: 7, West: 7, AU: 6, World: 7, shared: 1 }, tickets;
  function regionOf(id) {
    var row = SPECIES[id].regional;
    if (row) return row.region === 'World' || row.region === 'AU' || row.region === 'MD' ? row.region : 'West';
    if (AUSSIE[id] || id === 'egoldfinch') return 'AU';
    if (['sparrow', 'goose', 'chicken'].includes(id)) return 'shared';
    if (['condor', 'pygmyowl', 'stellersjay', 'canyonwren'].includes(id)) return 'West';
    return 'MD';
  }
  function country(region) { return region === 'MD' || region === 'West' ? 'US' : region; }
  function chooseRegion(available, occupied) {
    if (!tickets) {
      try { tickets = JSON.parse(sessionStorage.getItem('mint-bird-regions')); } catch (e) { /* in memory */ }
      if (!Array.isArray(tickets) || tickets.length > 28 || !tickets.every(function (r) { return Object.hasOwn(regionCounts, r); })) tickets = [];
    }
    if (!tickets.length) Object.keys(regionCounts).forEach(function (r) {
      for (var i = 0; i < regionCounts[r]; i++) tickets.push(r);
    });
    var choices = tickets.filter(function (r) { return available.has(r); });
    if (!choices.length) return pick(Array.from(available));
    var countries = new Set(Array.from(occupied, function (id) { return country(regionOf(id)); }));
    countries.delete('shared');
    if (countries.size === 1 && (occupied.size >= 2 || Math.random() < 0.65)) {
      var other = choices.filter(function (r) { return r !== 'shared' && !countries.has(country(r)); });
      if (other.length) choices = other;
    }
    var region = pick(choices);
    tickets.splice(tickets.indexOf(region), 1);
    try { sessionStorage.setItem('mint-bird-regions', JSON.stringify(tickets)); } catch (e) { /* in memory */ }
    return region;
  }
  var clueSpecies = new Set();
  function readClues(kits) {
    clueSpecies.clear();
    var tokens;
    try { tokens = JSON.parse(localStorage.getItem('mint-bird-clues')); } catch (e) { return; }
    if (!Array.isArray(tokens) || !tokens.length) return;
    var caught = dexAll();
    Object.keys(kits).forEach(function (id) {
      var token = 2166136261;
      for (var i = 0; i < id.length; i++) token = Math.imul(token ^ id.charCodeAt(i), 16777619);
      if (tokens.includes(token >>> 0) && !(caught[id] && caught[id].count)) clueSpecies.add(id);
    });
  }
  function drawSpecies(kits, excluded) {
    var rarityRoll = Math.random();
    if (rarityRoll < 1/6500 && kits.lammergeier && !excluded.has('lammergeier')) return kits.lammergeier;
    if (rarityRoll >= 1/6500 && rarityRoll < 1/6500 + 1/2200 && kits.condor && !excluded.has('condor')) return kits.condor;
    var names = Object.keys(kits).filter(function (id) { return id !== 'lammergeier' && id !== 'condor' && !excluded.has(id); });
    if (!names.length) return null;
    var region = chooseRegion(new Set(names.map(regionOf)), excluded);
    names = names.filter(function (id) { return regionOf(id) === region; });
    // One draw in four is uniform inside its region. Even in the 98-bird pool,
    // its least frequent ordinary visitor can still turn up more often than the condor.
    if (Math.random() < 0.25) return kits[pick(names)];
    var weights = names.map(function (id) { return (RARITY[id] || 6) * habitatWeight(id) * (clueSpecies.has(id) ? 2.5 : 1); });
    var roll = Math.random() * weights.reduce(function (sum, weight) { return sum + weight; }, 0);
    for (var i = 0; i < names.length - 1; i++) { roll -= weights[i]; if (roll < 0) break; }
    return kits[names[i]];
  }
  function appearance(kit) {
    var sp = kit.sp;
    var own = sp === 'wren' ? kit.poses[pick(WRENS)[0]] : kit.poses[pick(SPECIES[sp].sit)] || kit.poses.idle;
    var rainbow = sp === 'wren' && canMeetRainbow() && (!dexAll().rainbow || Math.random() < 0.004);
    return { kit: kit, own: own, rainbow: rainbow };
  }
  function chooseCast(kits, count, requested) {
    var names = requested.filter(function (sp) { return Object.hasOwn(kits, sp); }).slice(0, 6);
    if (!names.length && kits.wren && canMeetRainbow() && !dexAll().rainbow) {
      var trail = fieldwork.progress();
      if (trail.met || Math.random() < 0.16) names.push('wren');
    }
    var chosen = new Set(names);
    while (names.length < count) {
      var next = drawSpecies(kits, chosen);
      if (!next) break;
      chosen.add(next.sp); names.push(next.sp);
    }
    return names.map(function (sp) { return appearance(kits[sp]); });
  }
  function birdData(file, fallback) {
    return fetch(BIRDS + file + CATALOG_VERSION).then(function (r) { return r.ok ? r.json() : fallback; }).catch(function () { return fallback; });
  }
  function regionalKit(row, manifest) {
    var id = row.id;
    if (!/^[a-z]+$/.test(id) || !row.name || SPECIES[id] || !(row.weight > 0) || !manifest[id]) return null;
    var kit = birdKit(id, manifest[id].small || {});
    var big = manifest[id].big || {};
    if (!kit || !kit.poses.display || !kit.poses.forage || !big.idle || !big.puffed || !big.doting) return null;
    var actions = (row.poses || []).map(function (pose) { return pose.id; });
    if (actions.some(function (pose) { return !kit.poses[pose] || !big[pose]; })) return null;
    var ground = row.movement === 'ground' || /^emu$|\b(cassowary|penguin)$/i.test(row.name);
    SPECIES[id] = { name: row.name, h: row.height, sit: ['idle'], regional: row, actions: actions, ground: ground,
      hover: row.movement === 'hover' || /hummingbird/i.test(row.name),
      soar: row.movement === 'soar' || /\b(eagle|hawk|pelican|vulture|albatross|kite)\b/i.test(row.name) };
    RARITY[id] = row.weight;
    if (row.region === 'AU') AUSSIE[id] = 1;
    var foods = { seed: ['sunflower', 'millet', 'nyjer'], gumnut: ['peanuts', 'sunflower'], bug: ['suet'], worm: ['suet'], chip: ['peanuts'], grass: ['millet'] };
    if (foods[row.snack]) LIKES[id] = foods[row.snack];
    return kit;
  }
  /* a small speaker button, bottom left: bird sounds are off until a visitor turns them on here (or in
     the Aviary); the choice is kept for the whole site */
  var SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>';
  function soundButton(flock) {
    var tag = document.createElement('script');
    tag.src = BIRDS + 'bird-sounds.js?v=2';
    tag.onload = function () {
      var S = window.MintBirdSounds; if (!S || !flock.alive()) return;
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'bird-sound-btn';
      function draw() {
        var on = S.isOn(false);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.setAttribute('aria-label', on ? 'Bird sounds are on. Press to turn them off.' : 'Bird sounds are off. Press to hear the birds.');
        btn.title = on ? 'Bird sounds: on' : 'Bird sounds: off';
        btn.innerHTML = SPEAKER + (on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>');
      }
      draw();
      btn.addEventListener('click', function () {
        var on = !S.isOn(false);
        S.set(on); draw();
        flock.toast(on ? 'Bird sounds on.' : 'Bird sounds off.');
        if (on) { var seen = flock.birds.filter(function (b) { return !b.away && flock.seen(b); }); if (seen.length) setTimeout(function () { flock.trick(pick(seen)); }, 300); }
      });
      S.onChange(draw);
      document.body.appendChild(btn);
    };
    document.head.appendChild(tag);
  }
  function start() {
    if (window.MintWrens.flock || !document.body) return;
    if (document.documentElement.hasAttribute('data-no-flock')) return;
    var phone = document.documentElement.clientWidth < 760;
    var params = new URLSearchParams(location.search), requested = (params.get('birds') || '').split(',').filter(Boolean);
    if (params.has('rainbow') && requested.indexOf('wren') < 0) requested.unshift('wren');
    var immediate = requested.length > 0 || STILL;
    var limit = Math.max(phone ? 3 : 5, Math.min(6, requested.length));
    var count = immediate ? Math.max(phone ? 3 : 4, Math.min(6, requested.length)) :
      pick(phone ? [1, 1, 1, 1, 2, 2, 3] : [1, 1, 1, 2, 2, 3, 4, 5]);
    if (!document.querySelector('style[data-mint-birds]')) {
      var style = document.createElement('style');
      style.textContent = CSS; style.setAttribute('data-mint-birds', '');
      document.head.appendChild(style);
    }
    birdData('voices.json', {}).then(function (lines) { voices = lines; });
    Promise.all([birdData('manifest.json', {}), birdData('regional.json', []), birdData('regional-manifest.json', {}), import(BIRDS + 'wren-fieldwork.js').catch(function () { return null; })]).then(function (data) {
      var man = data[0], catalog = data[1], regionalArt = data[2]; fieldwork = data[3];
      Object.keys((man.wren && man.wren.small) || {}).forEach(function (pose) {
        if (fx[pose] && man.wren.small[pose] > 0) fx[pose].r = man.wren.small[pose];
      });
      var kits = { wren: wrenKit() };
      Object.keys(SPECIES).forEach(function (n) { if (n !== 'wren' && man[n] && man[n].small) { var k = birdKit(n, man[n].small); if (k) kits[n] = k; } });
      catalog.forEach(function (row) { var k = regionalKit(row, regionalArt); if (k) kits[k.sp] = k; });
      readClues(kits);
      window.addEventListener('storage', function (e) { if (e.key === 'mint-bird-clues' || e.key === DEX_KEY || e.key === null) readClues(kits); });
      window.MintWrens.kits = kits;
      var cast = chooseCast(kits, count, requested);
      var flock = window.MintWrens.flock = new Flock(cast, phone ? 0.9 : 1, limit, immediate);
      soundButton(flock);
      var typed = '';
      document.addEventListener('keydown', function (e) {
        var t = e.target, tag = t && t.tagName;
        if (e.ctrlKey || e.metaKey || e.altKey || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        if (!e.key || e.key.length !== 1) return;
        typed = (typed + e.key.toLowerCase()).slice(-3);
        if (typed !== 'ash') return;
        typed = '';
        if (flock.alive()) flock.setTame(!flock.tame);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
