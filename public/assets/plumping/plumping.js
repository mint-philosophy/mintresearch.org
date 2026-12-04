/* The Aviary (called the Plumping Simulator until 2 Dec 2026; for Seth and Ash). One bird at a time, close up, on a branch.
   (2 Dec 2026: no limit to plumping any more; birds are caught on the site by plumping them far enough.)
   Tap or click it (or press Enter on it, or the Plump button) and it puffs up a step, springing like the
   birds elsewhere on the site; as it grows it turns to dote on you and sends hearts; left alone it
   slowly deflates. Seven stats, set with the slider or the - and + buttons, change what it does:
     FLUFF     how round it is to begin with          SONG      how often and how loudly it sings
     SWAGGER   chin up, bobbing, strutting, a crown   APPETITE  snacks fall and get eaten
     ROMANCE   hearts, and the chance of an egg        CHAOS     spins, flips, upside-down, rerolled stats
     BUOYANCY  hops, then hovers on beating wings
   Raising a stat spends a point and lowering one gives it back, as in a role-playing game; "Cheat"
   adds five. Each species keeps its own stats in this browser (localStorage). Eggs hatch into a chick
   that walks up to you. With Reduce Motion the bird changes without bouncing, spinning or shaking.
   Pictures and their shapes come from /assets/birds/ (manifest.json; made by website_bird_webp.py). */
(function () {
  'use strict';
  var ROOT = '/assets/birds/';
  var FAMILY_VERSION = '?v=20261202-chicks';
  var PUFF_CAP = Infinity, PUFF_STEP = 0.035, PUFF_POSE_AT = 6, DOTE_AT = 15, CHICK_CAP = 28, CHICK_DOTE = 12, BEAT = 70;
  var HEART = '<svg viewBox="-12 -14 24 20" width="100%" height="100%"><path d="M0 4C-7-2-11-7-6-11C-3-13 0-11 0-8C0-11 3-13 6-11C11-7 7-2 0 4Z" fill="#f27c95" stroke="#3a2a2a" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  var CROWN = '<svg viewBox="0 0 40 26" width="100%" height="100%"><path d="M3 23 L5 7 L13 15 L20 3 L27 15 L35 7 L37 23 Z" fill="#f5c542" stroke="#3a2a2a" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="17" r="2.6" fill="#e2547a" stroke="#3a2a2a" stroke-width="1.2"/></svg>';
  var SNACKS = {
    seed: '<svg viewBox="0 0 20 12" width="100%" height="100%"><ellipse cx="10" cy="6" rx="9" ry="5" fill="#3b3b3b" stroke="#2a2020"/><path d="M3 6 H17 M5 3.6 H15 M5 8.4 H15" stroke="#d9d2c2" stroke-width="1"/></svg>',
    worm: '<svg viewBox="0 0 24 12" width="100%" height="100%"><path d="M2 8 C6 2 9 12 13 6 S20 3 22 7" fill="none" stroke="#e7849a" stroke-width="4" stroke-linecap="round"/></svg>',
    gumnut: '<svg viewBox="0 0 16 18" width="100%" height="100%"><path d="M8 1 V5" stroke="#5b3a1f" stroke-width="2"/><path d="M2 8 Q8 2 14 8 Q14 17 8 17 Q2 17 2 8 Z" fill="#8a5a2b" stroke="#3a2a2a" stroke-width="1.3"/><ellipse cx="8" cy="8" rx="4" ry="1.6" fill="#5b3a1f"/></svg>',
    chip: '<svg viewBox="0 0 22 16" width="100%" height="100%"><path d="M2 5 Q6 1 11 4 Q16 1 20 5 Q21 11 16 14 Q11 11 6 14 Q1 11 2 5 Z" fill="#f2c45a" stroke="#3a2a2a" stroke-width="1.2"/></svg>',
    bug: '<svg viewBox="0 0 18 14" width="100%" height="100%"><path d="M3 4 L1 1 M3 10 L1 13 M9 3 L9 0 M15 4 L17 1 M15 10 L17 13" stroke="#3a2a2a" stroke-width="1.2"/><ellipse cx="9" cy="7" rx="7" ry="5" fill="#4a7a3a" stroke="#2a2020"/></svg>',
    fish: '<svg viewBox="0 0 24 14" width="100%" height="100%"><path d="M2 2l6 3q7-7 15 2-8 9-15 2l-6 3z" fill="#80b9c3" stroke="#35464d"/><circle cx="18" cy="6" r="1.2" fill="#263237"/></svg>',
    nectar: '<svg viewBox="0 0 16 18" width="100%" height="100%"><path d="M8 1C7 5 2 9 2 12a6 6 0 0 0 12 0C14 8 10 5 8 1z" fill="#e9aa48" stroke="#835832"/></svg>',
    fruit: '<svg viewBox="0 0 18 18" width="100%" height="100%"><path d="M9 6q0-4 5-5" fill="none" stroke="#547345" stroke-width="2"/><circle cx="9" cy="11" r="6" fill="#bd5362" stroke="#653744"/></svg>',
    grass: '<svg viewBox="0 0 22 16" width="100%" height="100%"><path d="M2 14Q6 5 18 2L5 13Q12 7 21 8L6 15z" fill="#77a35c" stroke="#456c43"/></svg>',
    meat: '<svg viewBox="0 0 20 16" width="100%" height="100%"><path d="M2 8Q4 2 10 3l6-1 2 7-6 5-8-1z" fill="#ac6163" stroke="#694743"/><path d="M5 9l4-3m1 5 4-4" stroke="#e7aba0"/></svg>',
    shellfish: '<svg viewBox="0 0 20 16" width="100%" height="100%"><path d="M9 15Q3 13 1 6 9-4 19 6q-3 8-10 9z" fill="#dfb89c" stroke="#815e54"/><path d="M4 6l5 7m0-10 1 10m5-8-5 8" fill="none" stroke="#a07a6a"/></svg>',
    sap: '<svg viewBox="0 0 16 18" width="100%" height="100%"><path d="M8 1Q7 6 4 9a5 5 0 1 0 8 1Q9 5 8 1z" fill="#cc863b" stroke="#7a4a2d"/><path d="M6 10l-1 3" stroke="#f9cd80" stroke-linecap="round"/></svg>'
  };

  /* the eight birds. size: how big each looks beside the others. stats: fluff, song, swagger,
     appetite, romance, chaos, buoyancy. */
  var BIRDS = {
    wren: { name: 'Carolina wren', cls: 'Minstrel', size: 1, song: 'tea-kettle! tea-kettle!', snack: 'worm', stats: [6, 9, 5, 6, 5, 3, 1],
      fact: 'State bird of South Carolina. Sings “tea-kettle, tea-kettle” at a volume that makes no sense for something this size, all year round.' },
    cardinal: { name: 'northern cardinal', cls: 'Bard', size: 1.12, song: 'cheer! cheer! cheer!', snack: 'seed', stats: [4, 7, 9, 5, 6, 2, 1],
      fact: 'State bird of seven US states. Males sometimes pick fights with their own reflections in windows, and lose.' },
    nuthatch: { name: 'white-breasted nuthatch', cls: 'Rogue', size: 1, song: 'yank yank yank', snack: 'seed', stats: [3, 4, 4, 6, 3, 7, 1],
      fact: 'Walks down tree trunks head first. Wedges seeds into bark and hacks them open, which is where the name “nut hack” came from.' },
    downy: { name: 'downy woodpecker', cls: 'Artificer', size: 1.05, song: 'pik! pik!', snack: 'bug', stats: [3, 6, 4, 8, 3, 4, 1],
      fact: 'The smallest woodpecker in North America. Drums on trees, and on gutters, to tell everyone where it is.' },
    chickadee: { name: 'chickadee', cls: 'Alarm Wizard', size: 0.95, song: 'chick-a-dee-dee', snack: 'seed', stats: [6, 8, 3, 5, 5, 4, 2],
      fact: 'The more “dees” on the end of its call, the bigger the threat it has spotted. Plump it and count.' },
    finch: { name: 'double-barred finch', cls: 'Homesteader', size: 0.85, song: 'tiaah', snack: 'seed', stats: [7, 2, 3, 4, 9, 2, 2],
      fact: 'Also called the owl finch, for its face. Pairs sit pressed together on a branch and preen each other.' },
    cockatoo: { name: 'sulphur-crested cockatoo', cls: 'Chaos Sorcerer', size: 1.4, song: 'SCREEEEECH!', snack: 'chip', stats: [4, 10, 7, 6, 5, 10, 2],
      fact: 'Lives for decades. In Sydney they have learned to open wheelie bins, and the trick spreads from suburb to suburb by copying.' },
    ganggang: { name: 'gang-gang cockatoo', cls: 'Druid', size: 1.25, song: 'creeeak… pop!', snack: 'gumnut', stats: [5, 3, 6, 9, 5, 5, 1],
      fact: 'Faunal emblem of the ACT. Its call sounds like a creaky door, or a cork being pulled from a bottle. Eats gumnuts with great concentration.' }
  };
  BIRDS.sparrow = { name: 'house sparrow', cls: 'Commoner', size: 0.92, song: 'cheep cheep cheep', snack: 'seed', stats: [5, 5, 6, 8, 6, 5, 1],
    fact: 'Followed people almost everywhere on Earth. The commonest bird here, and the only one graded, from A (plumptious) to D (not plump), by how far you plumped it when you caught it.' };
  BIRDS.rainbow = { name: 'Rainbow Carolina Wren', cls: 'Mythic Minstrel', size: 1.05, song: 'tea-kettle! tea-kettle!', snack: 'worm', stats: [10, 10, 10, 10, 10, 10, 10], art: 'wren',
    fact: 'A Carolina wren whose cinnamon feathers shimmer through the rainbow. It remembers the little errands you did together around MINT.' };
  /* the second wave (2 Dec 2026) */
  var MORE = {
    pygmyowl: ['northern pygmy owl', 'Assassin', 0.78, 'too-too-too', 'bug', [7, 4, 8, 6, 2, 6, 2], 'Smaller than a starling, but hunts by day and takes birds its own size. The two black spots on the back of its head are false eyes, so attackers think it is watching them.'],
    condor: ['California condor', 'Elder', 1.65, 'hsss', 'chip', [3, 1, 9, 9, 3, 2, 4], 'Wingspan nearly three metres. Only 27 were left in 1987, all taken into captivity; there are now over 500. It has no voice box, so it hisses and grunts.'],
    peregrine: ['peregrine falcon', 'Ranger', 1.15, 'kak-kak-kak', 'bug', [2, 6, 9, 6, 3, 4, 3], 'The fastest animal on Earth: over 380 km/h in a dive. Nests on cliffs and on skyscrapers.'],
    bluebird: ['eastern bluebird', 'Cleric', 0.95, 'tur-a-wee', 'bug', [6, 7, 4, 5, 9, 2, 2], 'Thoreau wrote that the bluebird carries the sky on its back.'],
    stellersjay: ['Steller\u2019s jay', 'Trickster', 1.1, 'SHACK SHACK', 'seed', [4, 8, 8, 8, 3, 8, 1], 'A mimic: it does hawks, squirrels, cats and the odd dog. The black-crested jay of western forests.'],
    bluejay: ['blue jay', 'Bard of Lies', 1.1, 'JAY! JAY!', 'seed', [5, 9, 8, 8, 4, 7, 1], 'Imitates a red-tailed hawk so well that other birds scatter. Buries acorns by the thousand, and is credited with spreading oak forests.'],
    fairywren: ['superb fairy-wren', 'Charmer', 0.8, 'trrrrrrill', 'bug', [7, 7, 7, 5, 10, 4, 3], 'Males turn brilliant blue to court, and carry pink and purple petals to show off. Pairs are faithful to each other socially and famously unfaithful otherwise.'],
    rosella: ['western rosella', 'Jester', 1.05, 'chink chink', 'seed', [5, 4, 6, 7, 6, 6, 2], 'Found only in the south-west of Western Australia, and the smallest rosella.'],
    canyonwren: ['canyon wren', 'Troubadour', 0.95, 'tee-tee-tew-tew-tew', 'bug', [4, 10, 5, 5, 5, 3, 2], 'Its song tumbles down the scale like water falling down a canyon. Its flat body lets it squeeze into cracks in rock.'],
    gnatcatcher: ['blue-grey gnatcatcher', 'Monk', 0.75, 'zpee', 'bug', [3, 4, 5, 9, 5, 5, 3], 'Barely heavier than a coin. Builds a tiny cup nest bound with spider silk and covered in lichen.'],
    goose: ['white goose', 'Barbarian', 1.55, 'HONK', 'seed', [8, 9, 10, 8, 3, 10, 1], 'Domesticated over three thousand years ago. Geese famously raised the alarm at Rome, and once guarded a whisky warehouse in Scotland.'],
    barrengoose: ['Cape Barren goose', 'Warden', 1.45, 'grunt', 'seed', [8, 3, 7, 9, 4, 5, 1], 'Among the rarest geese in the world in the 1950s; now recovered on islands off southern Australia. It grazes, and rarely goes into water.'],
    creeper: ['brown creeper', 'Climber', 0.8, 'seee', 'bug', [3, 3, 2, 6, 4, 2, 2], 'Spirals up a tree trunk, then flies to the foot of the next tree and starts again. Its streaks make it nearly invisible on bark.'],
    chicken: ['hen', 'Matriarch', 1.25, 'bok bok', 'seed', [9, 6, 7, 10, 6, 6, 0], 'There are more chickens than any other bird, about 25 billion at any time. Descended from the red junglefowl.'],
    mourningdove: ['mourning dove', 'Poet', 1, 'coo-OO-oo-oo', 'seed', [7, 6, 2, 6, 9, 1, 2], 'Its wings whistle when it takes off. The soft call is often mistaken for an owl\u2019s.'],
    agoldfinch: ['American goldfinch', 'Sunbeam', 0.8, 'po-ta-to-chip', 'seed', [5, 8, 6, 7, 7, 3, 4], 'Nests late in summer, when there is thistle down to line the nest. Its flight call sounds like \u201cpo-ta-to-chip\u201d.'],
    egoldfinch: ['European goldfinch', 'Illuminator', 0.8, 'tinkle tinkle', 'seed', [5, 8, 7, 6, 7, 3, 3], 'Kept for centuries for its song, and painted into Renaissance art. A group of them is called a charm.']
  };
  Object.keys(MORE).forEach(function (k) { var m = MORE[k]; BIRDS[k] = { name: m[0], cls: m[1], size: m[2], song: m[3], snack: m[4], stats: m[5], fact: m[6] }; });
  /* how common each bird is around the site (matches mint-wrens.js), and what catching one means */
  var RARE_N = { sparrow: 30, chickadee: 14, cardinal: 12, wren: 12, mourningdove: 12, bluejay: 11, downy: 10, agoldfinch: 10, chicken: 9, nuthatch: 9, bluebird: 8, goose: 8,
    stellersjay: 7, egoldfinch: 7, finch: 6, gnatcatcher: 6, creeper: 5, canyonwren: 5, rosella: 5, fairywren: 5, peregrine: 4, cockatoo: 4, barrengoose: 3, ganggang: 3, pygmyowl: 2, condor: 1, rainbow: 0 };
  function rarity(sp) {
    if (sp === 'lammergeier') return 'Rarest wild visitor';
    var n = RARE_N[sp];
    return n >= 20 ? 'Very common' : n >= 10 ? 'Common' : n >= 6 ? 'Fairly common' : n >= 4 ? 'Uncommon' : n >= 3 ? 'Rare' : n >= 2 ? 'Very rare' : sp === 'rainbow' ? 'Legendary' : 'Exceedingly rare';
  }
  /* how many plumps in one go it takes to catch each bird on the site (matches mint-wrens.js) */
  function catchAt(k) { if (k === 'rainbow') return 24; return Math.round(12 + 300 / Math.max(1, Math.min(30, RARE_N[k]))); }
  var GRADE_WORD = { A: 'plumptious', B: 'quite plump', C: 'somewhat plump', D: 'not plump' };
  function dex() {
    try { return JSON.parse(localStorage.getItem('mint-bird-dex') || '{}') || {}; } catch (e) { return {}; }
  }
  function memory(sp) { try { return (JSON.parse(localStorage.getItem('mint-bird-memory') || '{}') || {})[sp] || null; } catch (e) { return null; } }
  function art(sp) { return (BIRDS[sp] && BIRDS[sp].art) || sp; }
  var STATS = [
    { k: 'fluff', name: 'FLUFF', hint: 'roundness', lines: ['Aerodynamic. Suspiciously so.', 'Tidy. Has somewhere to be.', 'Comfortably upholstered.', 'Mostly air, by volume.', 'Has its own weather system.'] },
    { k: 'song', name: 'SONG', hint: 'volume', lines: ['Has taken a vow of silence.', 'Hums, mostly to itself.', 'Sings on the hour.', 'The neighbours have opinions.', 'Audible from the Inner Harbor.'] },
    { k: 'swagger', name: 'SWAGGER', hint: 'self-regard', lines: ['Apologises to branches.', 'Modest. Polite. Forgettable.', 'Walks like it owns part of the branch.', 'Struts. Has been told about the strutting.', 'Crowned. By whom is unclear.'] },
    { k: 'appetite', name: 'APPETITE', hint: 'snacks', lines: ['Photosynthesises, apparently.', 'Pecks at a salad.', 'Never says no to a snack.', 'Snacks arrive. Snacks vanish.', 'Has eaten the menu.'] },
    { k: 'romance', name: 'ROMANCE', hint: 'hearts, eggs', lines: ['Married to the work.', 'Open to a nuzzle.', 'Sends the occasional heart.', 'Hopelessly smitten with you.', 'Writing you a sonnet. An egg is possible.'] },
    { k: 'chaos', name: 'CHAOS', hint: 'entropy', lines: ['Lawful. Files its receipts.', 'Mild mischief.', 'Unpredictable before breakfast.', 'Do not leave it alone with the bins.', 'An agent of pure entropy.'] },
    { k: 'buoyancy', name: 'BUOYANCY', hint: 'lift', lines: ['Firmly grounded.', 'Light on its feet.', 'Hovers when excited.', 'Needs a string.', 'Technically now a balloon.'] }
  ];
  var PLUMP_WORDS = [[0, 'Sleek'], [1, 'Ruffling up'], [4, 'Snug'], [8, 'Cosy'], [15, 'Round'], [24, 'Very round'],
    [36, 'Rounder'], [48, 'Spherical'], [65, 'Legally a sphere'], [90, 'A small moon'], [130, 'Visible from space'],
    [170, 'Beyond science'], [220, 'A weather event'], [280, 'Has its own postcode'], [360, 'Gravitationally significant'],
    [450, 'Seen from the Moon'], [550, 'A small sovereign nation'], [700, 'The plumpest thing in the known universe'], [900, 'Plumpness without end']];
  function plumpWord(p) {
    var word = 'Sleek';
    PLUMP_WORDS.forEach(function (level) { if (p >= level[0]) word = level[1]; });
    return p ? word + ' (' + p + ')' : word;
  }
  var CHEATS = ['Five points added. The birds’ union has been notified.', 'Cheat logged with the ethics board.', 'Five more points. Nobody has to know.'];

  var $ = function (id) { return document.getElementById(id); };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(l) { return l[Math.floor(Math.random() * l.length)]; }
  function spring(t) { return 1 - Math.cos(t * Math.PI * 2.5) * Math.exp(-5 * t); }
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* sounds: the bird's real call, or a made-up puff, crack or pop (bird-sounds.js); on by default here */
  if (window.MintBirdSounds) window.MintBirdSounds.defaultOn = true;
  function snd(kind, o, again) {
    var s = window.MintBirdSounds; if (!s || !S || (kind === 'call' && !recordings[art(S.sp)])) return;
    if (!s.ready()) { if (!again && s.isOn(true) && s.unlock()) setTimeout(function () { snd(kind, o, true); }, 90); return; }
    o = o || {}; if (S.box) o.pan = (S.box.x / Math.max(1, stage.clientWidth) * 2 - 1) * 0.6;
    if (kind === 'call') s.call(art(S.sp), o); else s[kind](o);
  }
  var man = Object.create(null), recordings = Object.create(null), fieldGuide = Object.create(null), S = null;
  var voices = {};
  var stage, birdEl, img, fx, branch, branchMetrics, habitatMetrics;

  function src(sp, pose, big) {
    return ROOT + art(sp) + '/' + (big ? 'big/' : '') + pose + '.webp' + (/^(chick-|egg-hatching$)/.test(pose) ? FAMILY_VERSION : '');
  }
  function sprite(pose) {
    var drawings = man[S.sp], r = drawings.big[pose];
    return r ? { pose: pose, r: r, src: src(S.sp, pose, true), perch: drawings.perches && drawings.perches[pose] } : null;
  }
  function preload(sp) {
    Object.keys(man[sp].big).forEach(function (p) { if (!/^(egg|chick)/.test(p)) { var i = new Image(); i.src = src(sp, p, true); } });
  }

  /* ---- choosing a bird ---------------------------------------------------------------------------- */
  function buildPicker(mine, caught) {
    var box = $('picker');
    mine.forEach(function (sp) {
      var b = document.createElement('button'), im = document.createElement('img'), label = document.createElement('span'), rar = document.createElement('small');
      b.type = 'button'; b.className = 'plump-pick' + (sp === 'rainbow' ? ' rainbow' : ''); b.setAttribute('role', 'radio'); b.dataset.sp = sp;
      im.alt = ''; im.loading = 'lazy'; im.src = man[sp].small && man[sp].small.idle ? src(sp, 'idle') : src(sp, 'idle', true);
      label.textContent = BIRDS[sp].name + (sp === 'sparrow' && caught.sparrow.grade ? ' (' + caught.sparrow.grade + ')' : '');
      rar.textContent = rarity(sp);
      b.appendChild(im); b.appendChild(label); b.appendChild(rar);
      b.addEventListener('click', function () { choose(sp, true); });
      box.appendChild(b);
    });
    box.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault();
      var i = (mine.indexOf(S.sp) + d + mine.length) % mine.length;
      choose(mine[i], true); box.querySelector('[data-sp="' + mine[i] + '"]').focus();
    });
  }
  function choose(sp, user) {
    if (S && S.sp === sp) return;
    if (S) { save(); clearTimers(); }
    var saved = store('plump:' + sp), info = BIRDS[sp];
    S = { sp: sp, info: info, stats: {}, points: 0, puff: 0, dote: false, scale: 1, k0: 1, k1: 1, kt: 0, face: 1, x: 0.42, tilt: 0, lift: 0, pose: null, poseUntil: 0,
      spin: 0, upside: 0, dx: 0, strutDir: 1, eggs: 0, timers: {}, lean: 0, flap: false, capped: false };
    STATS.forEach(function (st, i) { S.stats[st.k] = saved && saved.stats && saved.stats[st.k] != null ? saved.stats[st.k] : info.stats[i]; });
    S.points = saved && saved.points != null ? saved.points : 0;
    S.eggs = saved && saved.eggs || 0;
    S.lastEggAt = saved && saved.lastEggAt || 0;
    S.habitat = store('mint-aviary-habitat:' + sp) === true;
    Array.prototype.forEach.call(document.querySelectorAll('.plump-pick'), function (b) {
      var on = b.dataset.sp === sp; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      if (on && user && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    });
    var mm = memory(art(sp));
    var record = dex()[sp] || {}, name = mm && mm.name || record.name;
    $('sheetName').textContent = (name && sp !== 'rainbow' ? name + ', ' : '') + info.name;
    birdEl.classList.toggle('rainbow', sp === 'rainbow');
    $('sheetFact').textContent = info.fact + ' Caught after ' + (record.plumps || catchAt(sp)) + ' plumps.';
    birdEl.setAttribute('aria-label', 'The ' + info.name + '. Press to plump it up.');
    Array.prototype.forEach.call(fx.querySelectorAll('.plump-chick,.plump-snack,.plump-egg'), function (e) { e.remove(); });
    preload(sp);
    buildStats(); updateSheet(); plumpMeter(); showCredit(); showFieldNotes(); startTimers();
    talk('hello');
    if (user && history.replaceState) history.replaceState(null, '', '?bird=' + sp);
  }
  function save() { if (S) store('plump:' + S.sp, { stats: S.stats, points: S.points, eggs: S.eggs, lastEggAt: S.lastEggAt }); }

  /* ---- the character sheet ------------------------------------------------------------------------ */
  function buildStats() {
    var box = $('stats'); box.textContent = '';
    STATS.forEach(function (st) {
      var row = document.createElement('div'); row.className = 'stat';
      row.innerHTML = '<span class="stat-name"></span><span class="stat-ctl"><button type="button" data-d="-1"></button><span class="stat-val"></span><button type="button" data-d="1">+</button></span>' +
        '<input type="range" min="0" max="10" step="1"><p class="stat-flavour"></p>';
      row.querySelector('.stat-name').textContent = st.name;
      var hint = document.createElement('small'); hint.textContent = st.hint; row.querySelector('.stat-name').appendChild(hint);
      var minus = row.querySelector('[data-d="-1"]'), plus = row.querySelector('[data-d="1"]'), range = row.querySelector('input');
      minus.textContent = '−';
      minus.setAttribute('aria-label', 'Lower ' + st.name.toLowerCase()); plus.setAttribute('aria-label', 'Raise ' + st.name.toLowerCase());
      range.setAttribute('aria-label', st.name.toLowerCase());
      minus.addEventListener('click', function () { setStat(st.k, S.stats[st.k] - 1); });
      plus.addEventListener('click', function () { setStat(st.k, S.stats[st.k] + 1); });
      range.addEventListener('input', function () { setStat(st.k, +range.value); });
      row.dataset.k = st.k;
      box.appendChild(row);
    });
  }
  function setStat(k, v, free) {
    v = Math.max(0, Math.min(10, Math.round(v)));
    var cur = S.stats[k];
    if (!free && v > cur) v = Math.min(v, cur + S.points);
    if (v === cur) {
      if (!free && S.points === 0) { var r = document.querySelector('.stat[data-k="' + k + '"] input'); if (r) r.value = cur; if (v < 10) toast('No points left. Lower another stat, or cheat.'); }
      return;
    }
    if (!free) S.points -= v - cur;
    S.stats[k] = v;
    if (k === 'fluff') kick();
    updateSheet(); save(); startTimers();
  }
  function tier(v) { return v === 0 ? 0 : v <= 3 ? 1 : v <= 6 ? 2 : v <= 9 ? 3 : 4; }
  function updateSheet() {
    var st = S.stats, total = 0;
    STATS.forEach(function (s) {
      var row = document.querySelector('.stat[data-k="' + s.k + '"]'), v = st[s.k]; total += v;
      row.querySelector('.stat-val').textContent = v;
      row.querySelector('input').value = v;
      row.querySelector('[data-d="-1"]').disabled = v <= 0;
      row.querySelector('[data-d="1"]').disabled = v >= 10 || S.points <= 0;
      row.querySelector('.stat-flavour').textContent = s.lines[tier(v)];
    });
    var align = st.chaos <= 3 ? 'Lawful' : st.chaos >= 7 ? 'Chaotic' : 'Neutral';
    var mood = st.romance >= 7 ? 'Smitten' : st.appetite >= 8 ? 'Peckish' : st.romance <= 2 ? 'Aloof' : st.swagger >= 8 ? 'Fabulous' : 'Good';
    var gr = S.sp === 'sparrow' && (dex().sparrow || {}).grade;
    $('sheetTitle').textContent = (gr ? 'Grade ' + gr + ' (' + GRADE_WORD[gr] + ') \u00b7 ' : '') + 'Level ' + (1 + Math.floor(total / 6)) + ' ' + align + ' ' + mood + ' ' + S.info.cls;
    $('points').textContent = S.points;
    $('eggCount').textContent = S.eggs ? 'Eggs laid on this browser: ' + S.eggs + '. ' + (S.eggs > 9 ? 'This is a lot of eggs.' : S.eggs > 3 ? 'Nobody asked how.' : 'Congratulations.') : '';
  }

  /* ---- what the stats do, on timers --------------------------------------------------------------- */
  function clearTimers() { Object.keys(S.timers).forEach(function (k) { clearTimeout(S.timers[k]); }); S.timers = {}; }
  function every(name, secs, fn) {
    clearTimeout(S.timers[name]);
    if (!secs) return;
    S.timers[name] = setTimeout(function () { if (!document.hidden) fn(); every(name, secs * rnd(0.7, 1.3), fn); }, secs * 1000 * rnd(0.5, 1));
  }
  function startTimers() {
    var st = S.stats;
    every('song', st.song ? 26 - 2.2 * st.song : 0, sing);
    every('snack', st.appetite ? 20 - 1.7 * st.appetite : 0, snack);
    every('love', st.romance ? 18 - 1.6 * st.romance : 0, function () { hearts(st.romance >= 8 ? 3 : 1); if (st.romance >= 9 && Math.random() < 0.3) talk('trust'); });
    every('chaos', st.chaos ? 24 - 2 * st.chaos : 0, chaos);
    every('idle', 9, function () { if (!S.pose && !S.puff && Math.random() < 0.5) trick(); });
  }
  function sing() {
    var big = S.stats.song >= 9 || S.sp === 'cockatoo';
    if (!S.info.song && !recordings[art(S.sp)]) return;
    if (S.sp === 'chickadee') say(dees(2 + Math.floor(S.stats.song / 3)), big); else if (S.info.song) say(S.info.song, big);
    notes(Math.ceil(S.stats.song / 3));
    if (S.stats.song >= 9) shake();
    snd('call', { vol: Math.min(0.95, 0.25 + 0.065 * S.stats.song) });
    var p = { wren: 'sing', cardinal: 'sing', chickadee: 'call', cockatoo: 'screech', ganggang: 'call', sparrow: 'call' }[art(S.sp)];
    if (p) pose(p, 1600); else if (S.info.moves) pose('display', 1600);
  }
  function chaos() {
    if (S.puff >= DOTE_AT) return;
    snd('pop', { freq: 300 + Math.random() * 600, vol: 0.18 });
    var r = Math.random();
    if (r < 0.2) { S.face = -S.face; talk('trick'); }
    else if (r < 0.4 && !reduced()) S.spin = 1;
    else if (r < 0.55) { S.upside = performance.now() + 1600; talk('trick'); }
    else if (r < 0.7) { S.x = S.x < 0.5 ? rnd(0.62, 0.74) : rnd(0.2, 0.32); S.face = S.x > 0.5 ? -1 : 1; if (!reduced()) S.hopT = performance.now(); }
    else if (r < 0.85) { stage.style.filter = 'hue-rotate(' + Math.round(rnd(60, 300)) + 'deg)'; setTimeout(function () { stage.style.filter = ''; }, 1400); toast('Reality flickered.'); }
    else {
      var s = pick(STATS), d = S.stats[s.k] >= 10 ? -1 : S.stats[s.k] <= 0 ? 1 : pick([-1, 1]);
      setStat(s.k, S.stats[s.k] + d, true); toast('Chaos ' + (d > 0 ? 'raised' : 'lowered') + ' ' + s.name + '. No points were spent.');
    }
  }
  function dees(n) { return 'chick-a-dee' + new Array(Math.max(1, n)).join('-dee'); }

  /* ---- tricks: each species' own ------------------------------------------------------------------ */
  function pose(name, ms) { if (!sprite(name)) return false; S.pose = name; S.poseUntil = performance.now() + ms; return true; }
  function trick(byRequest) {
    var sp = art(S.sp), coin = Math.random() < 0.5;
    if (S.info.moves && S.info.moves.length) {
      if (!S.movesLeft || !S.movesLeft.length) S.movesLeft = S.info.moves.slice();
      var options = S.movesLeft.length > 1 ? S.movesLeft.filter(function (m) { return m !== S.lastMove; }) : S.movesLeft;
      var move = pick(options);
      S.movesLeft.splice(S.movesLeft.indexOf(move), 1);
      S.lastMove = move;
      pose(move.id, 3000);
      if (move.id === 'forage') { talk('food'); snack(); }
      else if (move.id === 'display' && S.info.song) { say(S.info.song); snd('call', { vol: 0.6 }); }
      else talk('trick');
      return;
    }
    if (sp === 'wren') { if (coin) { pose('sing', 2000); say(S.info.song); notes(3); } else { pose('worm', 3000); say('worm acquired'); } }
    else if (sp === 'cardinal') { if (coin) { pose('sing', 2000); say(S.info.song); notes(3); } else { pose('seed', 2600); setTimeout(function () { say('*crack*'); bits('husk', 6); snd('crack', { vol: 0.4 }); }, 1900); } }
    else if (sp === 'nuthatch') { if (coin) { pose('headdown', 3200); say('yank yank'); } else { pose('seed', 2800); say('saving this for later'); } }
    else if (sp === 'downy') drum();
    else if (sp === 'chickadee') { pose('call', 1800); say(dees(2 + Math.floor(rnd(0, 3)))); }
    else if (sp === 'finch') { if (coin) { pose('grass', 4200); say('nest renovations'); } else { pose('preen', 2400); say('tiaah'); } }
    else if (sp === 'cockatoo') { if (coin) { pose('screech', 1800); say('SCREEEEECH!', true); shake(); } else { pose('dance', 3600); S.danceT = performance.now(); notes(5); } }
    else if (MORE[sp]) { var ps = Object.keys(man[S.sp].big).filter(function (k) { return !/^(fly-|egg|chick|puffed|doting|idle)/.test(k); }); if (ps.length) pose(pick(ps), 2600); talk('trick'); }
    else if (sp === 'sparrow') { if (coin) { pose('crumb', 3000); say('crumb acquired'); } else { pose('call', 1800); say(S.info.song); } }
    else if (sp === 'ganggang') { if (coin) { pose('gumnut', 3800); setTimeout(function () { bits('gumnut', 4); snd('crack', { vol: 0.35, clicks: 4 }); }, 2600); say('gumnut o’clock'); } else { pose('call', 1800); say(S.info.song); } }
    if (byRequest && !MORE[sp]) talk('trick');
    var eating = (sp === 'cardinal' || sp === 'nuthatch' || sp === 'wren') && !coin || sp === 'ganggang' && coin;
    if (!eating) snd('call', { vol: sp === 'cockatoo' ? 0.5 : 0.6 });
  }
  function drum() {
    var n = 0; say('rat-a-tat-tat!');
    (function hit() {
      if (S.puff) { S.pose = null; return; }
      S.pose = n % 2 ? 'idle' : 'peck'; S.poseUntil = performance.now() + 400; S.lean = n % 2 ? 0 : 7;
      if (n % 4 === 0) bits('chip', 2);
      if (++n < (reduced() ? 4 : 16)) setTimeout(hit, reduced() ? 380 : 80); else { S.pose = null; S.lean = 0; }
    })();
  }

  /* ---- plumping ----------------------------------------------------------------------------------- */
  function kick() { S.k0 = S.scale; S.kt = performance.now(); }
  function plump() {
    hideHint();
    clearTimeout(S.timers.deflate);
    S.timers.deflate = setTimeout(deflate, 6000);
    if (S.puff < PUFF_CAP) { S.puff++; kick(); snd('puff', { level: S.puff, vol: 0.32 }); }
    else { S.boing = performance.now(); if (S.sp === 'cockatoo' || Math.random() < 0.3) say(S.sp === 'cockatoo' ? 'SQUAWK!' : pick(['maximum plump', 'no more room', 'I am complete']), S.sp === 'cockatoo'); }
    if (S.sp === 'chickadee') { say(dees(Math.min(24, 1 + S.puff))); snd('call', { rate: 1 + 0.04 * S.puff, max: 1.1, vol: 0.45 }); }
    else if (S.puff === 1) talk('plump');
    else if (S.puff === DOTE_AT) talk('trust');
    if (S.puff >= DOTE_AT) { if (!S.dote) { S.dote = true; hearts(6); if (S.sp !== 'chickadee') snd('call', { vol: 0.5 }); } else if (S.puff % 3 === 0) hearts(2); }
    if (S.pose === 'peck' || S.pose) S.pose = null;
    if (Date.now() - S.lastEggAt >= 90000 && Math.random() < 0.003 + 0.001 * Math.min(4, S.stats.romance)) egg();
    plumpMeter();
  }
  function deflate() {
    if (S.puff > 0) S.puff = Math.max(0, S.puff - Math.max(1, Math.ceil(S.puff / 8)));
    if (S.dote && S.puff < DOTE_AT) S.dote = false;
    kick(); plumpMeter();
    if (S.puff) S.timers.deflate = setTimeout(deflate, 900);
  }
  function plumpMeter() {
    $('plumpBar').style.width = Math.min(100, Math.log1p(S.puff * PUFF_STEP) / Math.log1p(400 * PUFF_STEP) * 100).toFixed(0) + '%';
    $('plumpWord').textContent = plumpWord(S.puff);
  }
  function hideHint() { $('hint').classList.add('gone'); }

  /* ---- drawing, every frame ----------------------------------------------------------------------- */
  function geometry() {
    var W = stage.clientWidth, H = stage.clientHeight, perch = H - 70;
    var base = Math.min(H * 0.34, 165) * S.info.size * (W < 420 ? 0.85 : 1);
    return { W: W, H: H, perch: perch, base: base };
  }
  // Toe contact along the foreground log, rock or ground, in original painting
  // coordinates. The end points mark where the painted surface actually ends.
  var habitatPerches = {
    'indian-open-grove': [[.04,.79],[.30,.743],[.50,.735],[.70,.704],[.93,.627]],
    'himalayan-conifer-woods': [[.015,.819],[.16,.788],[.32,.805],[.48,.775],[.575,.735]],
    'african-savanna': [[.07,.912],[.30,.912],[.50,.928],[.72,.940],[.96,.930]],
    'indian-wetland': [[.04,.694],[.17,.751],[.30,.809],[.49,.790],[.67,.758]],
    'new-zealand-forest-floor': [[.04,.840],[.30,.803],[.50,.793],[.70,.777],[.94,.752]],
    'new-zealand-alpine-tussock': [[.06,.833],[.30,.761],[.50,.728],[.70,.682],[.88,.717]],
    'south-american-palm-savanna': [[.07,.944],[.30,.857],[.50,.861],[.70,.842],[.93,.770]],
    'south-american-dry-valley': [[.06,.956],[.30,.883],[.50,.867],[.70,.867],[.94,.882]],
    'tropical-american-river': [[.045,.773],[.30,.858],[.50,.856],[.70,.908],[.94,.850]],
    'neotropical-canopy': [[.07,.869],[.30,.873],[.50,.879],[.70,.850],[.94,.799]],
    'neotropical-cloud-forest': [[.06,.822],[.30,.846],[.50,.831],[.70,.818],[.95,.776]],
    'asian-evergreen-hill-forest': [[.06,.889],[.30,.855],[.50,.835],[.70,.819],[.94,.771]],
    'african-broadleaf-forest': [[.06,.866],[.30,.809],[.50,.793],[.70,.758],[.94,.714]],
    'high-mountain-crags': [[.06,.835],[.30,.769],[.50,.742],[.70,.725],[.90,.715]],
    'european-field-mosaic': [[.07,.838],[.30,.879],[.50,.825],[.70,.792],[.93,.711]],
    'northern-eurasian-coast': [[.06,.833],[.28,.705],[.50,.713],[.68,.690],[.81,.637]],
    'australian-open-woodland': [[.10,.889],[.30,.831],[.49,.771],[.65,.830],[.79,.809]],
    'eastern-wooded-swamp': [[.21,.858],[.33,.825],[.50,.801],[.66,.778],[.81,.788]]
  };
  function habitatSurface(g) {
    if (!stage.classList.contains('in-habitat')) return null;
    var image = $('scenery').firstElementChild, points = image && habitatPerches[image.dataset.habitat];
    if (!points || !image.naturalWidth) return null;
    if (habitatMetrics && habitatMetrics.image === image && habitatMetrics.W === g.W && habitatMetrics.H === g.H) return habitatMetrics;
    // Match the scenery's cover fit and its centre / 80% object position.
    var scale = Math.max(g.W / image.naturalWidth, g.H / image.naturalHeight);
    var w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    habitatMetrics = { image: image, W: g.W, H: g.H, w: w, h: h, left: (g.W - w) / 2,
      top: (g.H - h) * 0.8, points: points };
    return habitatMetrics;
  }
  function supportedX(fit, x) {
    if (!fit) return x;
    var p = fit.points;
    return Math.max(fit.left + p[0][0] * fit.w, Math.min(fit.left + p[p.length - 1][0] * fit.w, x));
  }
  function perchedY(g, x, fit) {
    if (fit) {
      var u = (supportedX(fit, x) - fit.left) / fit.w, p = fit.points, i = 1;
      while (i < p.length - 1 && p[i][0] < u) i++;
      var a = p[i - 1], b = p[i], t = (u - a[0]) / (b[0] - a[0]);
      return fit.top + (a[1] + (b[1] - a[1]) * t) * fit.h;
    }
    if (stage.classList.contains('in-habitat')) return g.perch;
    if (!branchMetrics || branchMetrics.width !== g.W || branchMetrics.height !== g.H) {
      var matrix = new DOMMatrixReadOnly(getComputedStyle(branch).transform);
      branchMetrics = { width: g.W, height: g.H, x: branch.offsetLeft + branch.offsetWidth / 2,
        y: branch.offsetTop + branch.offsetHeight * 0.4, slope: matrix.b / matrix.a };
    }
    return branchMetrics.y + (x - branchMetrics.x) * branchMetrics.slope;
  }
  function spriteLeft(x, w, anchor, face) {
    // Keep the visible picture centred on x when it turns about off-centre toes.
    return x - w / 2 + (face < 0 ? (1 - 2 * anchor) * w : 0);
  }
  function target() { return (0.8 + 0.06 * S.stats.fluff) * (1 + PUFF_STEP * S.puff); }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!S || !man) return;
    var g = geometry(), st = S.stats, rm = reduced();
    /* size: a springy approach to where the fluff and puff say it should be */
    var t = Math.min(1, (now - S.kt) / (rm ? 220 : 560)), goal = target();
    S.scale = S.k0 + (goal - S.k0) * (rm ? t : spring(t));
    var boing = S.boing ? Math.max(0, 1 - (now - S.boing) / 380) : 0;
    var h = g.base * S.scale * (1 + 0.06 * Math.sin(boing * Math.PI));
    /* no limit: the bird grows out of the stage and over the page (drawing stops growing past 8000 px, which nobody will see) */
    var maxH = g.perch - 14;
    if (h > maxH) { if (!S.capped) { S.capped = true; toast('The bird has outgrown the Aviary.'); } } else if (h < maxH * 0.9) S.capped = false;
    h = Math.min(h, 8000);
    /* which picture */
    if (S.pose && now > S.poseUntil) S.pose = null;
    var hover = 0, flying = false;
    if (st.buoyancy >= 4 && !S.pose) { flying = true; hover = (st.buoyancy - 3) / 7 * Math.max(0, g.perch - h - 24); }
    var sp = null;
    if (flying && S.puff < 2) { var n = Math.floor(now / (BEAT * (0.7 + 0.3 * S.info.size))) % 4; sp = sprite(['fly-up', 'fly-mid', 'fly-down', 'fly-mid'][n]); }
    if (!sp && S.pose) sp = sprite(S.pose);
    if (!sp) sp = sprite(S.dote ? 'doting' : (S.puff >= PUFF_POSE_AT || st.fluff >= 9) ? 'puffed' : 'idle');
    if (img.getAttribute('src') !== sp.src) { img.setAttribute('src', sp.src); birdEl.style.setProperty('--rb', 'url("' + sp.src + '")'); }
    var isFly = /^fly-/.test(sp.pose);
    if (isFly) { var area = h * h * 1.1; h = Math.sqrt(area / sp.r); }
    var w = h * sp.r;
    /* where: strutting along the branch, hopping, hovering */
    var lift = 0, tilt = -0.9 * st.swagger * S.face * (rm ? 0 : 1), bob = 0;
    if (!rm) {
      bob = st.swagger * 0.45 * Math.abs(Math.sin(now / 320));
      if (st.swagger >= 7 && !S.pose && S.puff < 3 && !flying) {
        S.x += S.strutDir * 0.0011 * (st.swagger - 5);
        if (S.x > 0.72) { S.strutDir = -1; } if (S.x < 0.24) { S.strutDir = 1; }
        S.face = S.strutDir; tilt += 5 * Math.sin(now / 160) * S.face;
      }
      if (st.buoyancy > 0 && st.buoyancy < 4) lift = -st.buoyancy * 5 * Math.max(0, Math.sin(now / 280));
      if (flying) lift = -hover - 6 * Math.sin(now / 420);
      if (S.puff) { tilt += Math.min(1, S.puff / 9) * 5 * Math.sin(now / 520); S.dx = Math.min(1, S.puff / 9) * 5 * Math.sin(now / 1300); } else S.dx = 0;
      if (S.danceT && now - S.danceT < 3500) { var e = now - S.danceT; lift -= 8 * Math.abs(Math.sin(e / 300 * Math.PI)); tilt += 10 * Math.sin(e / 300 * Math.PI); S.face = Math.floor(e / 1200) % 2 ? -1 : 1; }
      if (S.hopT && now - S.hopT < 500) lift -= 40 * Math.sin((now - S.hopT) / 500 * Math.PI);
    }
    var rot = tilt + S.lean * S.face;
    if (S.pose === 'headdown') rot += 18 * S.face;
    if (S.spin) { if (!S.spinT) S.spinT = now; var k = (now - S.spinT) / 700; if (k >= 1) { S.spin = 0; S.spinT = 0; } else rot += 360 * k; }
    var flip = S.upside > now ? -1 : 1;
    var x = w > g.W - 12 ? g.W / 2 : Math.max(w / 2 + 6, Math.min(g.W - w / 2 - 6, S.x * g.W + S.dx));
    var foot = !flying && sp.perch, px = foot && flip > 0 ? foot[0] : 0.5, py = foot ? foot[1] : 1;
    var surface = foot && habitatSurface(g), footOffset = foot ? S.face * (foot[0] - 0.5) * w : 0;
    if (surface && w < g.W) x = supportedX(surface, x + footOffset) - footOffset;
    var support = foot ? perchedY(g, x + footOffset, surface) : g.perch + 3;
    var top = support - py * h + lift - bob + (isFly ? h * 0.2 : 0);
    S.box = { x: x, top: top, w: w, h: h };
    birdEl.style.width = w.toFixed(1) + 'px'; birdEl.style.height = h.toFixed(1) + 'px';
    birdEl.style.transform = 'translate(' + spriteLeft(x, w, px, S.face).toFixed(1) + 'px,' + top.toFixed(1) + 'px) rotate(' + rot.toFixed(1) + 'deg) scale(' + S.face + ',' + flip + ')';
    birdEl.style.transformOrigin = flip < 0 ? '50% 50%' : px * 100 + '% ' + py * 100 + '%';
    /* the crown */
    var crown = $('crown');
    if (st.swagger >= 10) {
      if (!crown) { crown = document.createElement('div'); crown.id = 'crown'; crown.innerHTML = CROWN; fx.appendChild(crown); }
      var cw = Math.max(26, w * 0.32);
      crown.style.width = cw + 'px'; crown.style.height = cw * 0.65 + 'px';
      crown.style.transform = 'translate(' + (x + S.face * w * 0.12 - cw / 2).toFixed(1) + 'px,' + (top - cw * 0.45).toFixed(1) + 'px) rotate(' + (rot * 0.8 - 8 * S.face).toFixed(1) + 'deg)';
    } else if (crown) crown.remove();
  }

  /* ---- effects: words, notes, hearts, bits, snacks, eggs ------------------------------------------ */
  function anim(el, dur, step) {
    fx.appendChild(el);
    var t0 = 0;
    (function f(now) { if (!t0) t0 = now; var t = Math.min(1, (now - t0) / dur); step(t); if (t < 1 && el.isConnected) requestAnimationFrame(f); else el.remove(); })(performance.now());
  }
  function head() { var b = S.box || { x: stage.clientWidth / 2, top: stage.clientHeight / 2, w: 80, h: 80 }; return b; }
  function talk(kind) {
    var voice = voices[S.sp];
    if (!voice) return;
    if (kind === 'trick') {
      kind = S.lastQuip === 'trick' ? 'aside' : 'trick';
      S.lastQuip = kind;
    }
    if (voice[kind]) say(voice[kind]);
  }
  function say(words, big) {
    Array.prototype.forEach.call(fx.querySelectorAll('.plump-say'), function (e) { e.remove(); });
    var el = document.createElement('div'); el.className = 'plump-say' + (big ? ' big' : ''); el.textContent = words;
    var dur = Math.max(big ? 2300 : 1900, Math.min(4200, 1200 + words.length * 60));
    anim(el, dur, function (t) {
      var b = head(), w = el.offsetWidth, W = stage.clientWidth, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, b.x));
      el.style.left = x + 'px'; el.style.top = Math.max(6, b.top - el.offsetHeight - 10 - (reduced() ? 0 : 14 * t)) + 'px';
      el.style.opacity = t < 0.1 ? t / 0.1 : t > 0.75 ? (1 - t) / 0.25 : 1;
    });
  }
  function toast(words) {
    Array.prototype.forEach.call(fx.querySelectorAll('.plump-toast'), function (e) { e.remove(); });
    var el = document.createElement('div'); el.className = 'plump-toast'; el.textContent = words; el.setAttribute('role', 'status');
    anim(el, 3200, function (t) { el.style.opacity = t < 0.08 ? t / 0.08 : t > 0.8 ? (1 - t) / 0.2 : 1; });
  }
  function notes(n) {
    for (var i = 0; i < n; i++) setTimeout(function () {
      var el = document.createElement('div'), b = head(), x0 = b.x + S.face * b.w * 0.25, y0 = b.top + b.h * 0.2, dx = rnd(-20, 30) * S.face;
      el.className = 'plump-note'; el.textContent = pick(['♪', '♫']);
      anim(el, 1700, function (t) { el.style.left = (x0 + dx * t + 8 * Math.sin(t * 7)) + 'px'; el.style.top = (y0 - 70 * t) + 'px'; el.style.opacity = t > 0.6 ? (1 - t) / 0.4 : 1; });
    }, i * 300);
  }
  function hearts(n) {
    for (var i = 0; i < n; i++) setTimeout(function () {
      var el = document.createElement('div'), b = head(), size = rnd(20, 34), x0 = b.x + rnd(-b.w * 0.3, b.w * 0.3), y0 = b.top, sway = rnd(10, 18) * pick([-1, 1]), rm = reduced();
      el.innerHTML = HEART; el.style.width = size + 'px'; el.style.height = size + 'px';
      anim(el, 1900, function (t) {
        el.style.left = (x0 - size / 2 + (rm ? 0 : sway * Math.sin(t * Math.PI * 2))) + 'px'; el.style.top = (y0 - size - (rm ? 10 : 90) * t) + 'px';
        el.style.opacity = t < 0.15 ? t / 0.15 : t > 0.6 ? (1 - t) / 0.4 : 1;
      });
    }, i * 160);
  }
  var BITS = { chip: ['#d9b27c', 5, 3], husk: ['#3b3b3b', 4, 3], gumnut: ['#8a5a2b', 6, 5], feather: ['#fbf8f1', 9, 4] };
  function bits(kind, n) {
    if (reduced()) return;
    var c = BITS[kind];
    for (var i = 0; i < n; i++) setTimeout(function () {
      var el = document.createElement('div'), b = head(), x0 = b.x + S.face * b.w * 0.42, y0 = b.top + b.h * 0.3, vx = S.face * rnd(10, 60), spin = rnd(-500, 500);
      el.style.cssText = 'width:' + c[1] + 'px;height:' + c[2] + 'px;border-radius:50%;background:' + c[0] + ';border:1px solid #3a2a2a';
      anim(el, 1000, function (t) { el.style.left = (x0 + vx * t) + 'px'; el.style.top = (y0 - 20 * t + 150 * t * t) + 'px'; el.style.transform = 'rotate(' + spin * t + 'deg)'; el.style.opacity = t > 0.7 ? (1 - t) / 0.3 : 1; });
    }, i * 60);
  }
  function shake() { if (reduced()) return; stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); }
  /* a snack falls in; the bird leans over and eats it */
  function snack() {
    if (S.puff >= DOTE_AT) return;
    var el = document.createElement('div'), g = geometry(), b = head(), kind = S.info.snack, size = Math.max(14, b.h * 0.14);
    el.className = 'plump-snack'; el.innerHTML = SNACKS[kind]; el.style.width = size * 1.6 + 'px'; el.style.height = size + 'px';
    var x1 = b.x + S.face * b.w * 0.45, y1 = b.top + b.h * 0.35, x0 = x1 + rnd(-40, 40);
    if (reduced()) { el.style.left = x1 + 'px'; el.style.top = y1 + 'px'; }
    anim(el, reduced() ? 900 : 1300, function (t) {
      var k = t * t, bb = head(); x1 = bb.x + S.face * bb.w * 0.45; y1 = bb.top + bb.h * 0.35;
      if (!reduced()) { el.style.left = (x0 + (x1 - x0) * t - size * 0.8) + 'px'; el.style.top = (-20 + (y1 + 20) * k) + 'px'; el.style.transform = 'rotate(' + 300 * t + 'deg)'; }
      if (t > 0.85) { S.lean = 14; }
      if (t >= 1) { S.lean = 0; snd('crack', { vol: 0.22, clicks: 2 }); if (Math.random() < 0.5 || S.stats.appetite >= 9) talk('food'); if (S.stats.fluff < 10 && S.stats.appetite >= 10 && Math.random() < 0.2) { setStat('fluff', S.stats.fluff + 1, true); toast('All that snacking added a point of FLUFF.'); } }
    });
    void g;
  }
  /* an egg on the branch, which wobbles and hatches; the chick walks up to you */
  function egg() {
    if (fx.querySelector('.plump-egg,.plump-chick')) return;
    var e = sprite('egg'), hch = sprite('egg-hatching');
    if (!e || !hch) return;
    var parent = S, species = art(S.sp);
    var motion = import(ROOT + 'chick-motion.js').then(function (m) { return m.chickGait(species); }).catch(function () { return null; });
    S.eggs++; S.lastEggAt = Date.now(); save(); updateSheet();
    var g = geometry(), b = head(), eh = Math.max(22, b.h * 0.28), ex = Math.max(30, Math.min(g.W - 30, b.x - S.face * b.w * 0.55));
    var fit = man[S.sp].perches && habitatSurface(g);
    ex = supportedX(fit, ex);
    var surface = man[S.sp].perches ? perchedY(g, ex, fit) : g.perch;
    var el = document.createElement('img'); el.className = 'plump-egg'; el.alt = ''; el.src = e.src;
    talk('egg');
    anim(el, 2600, function (t) {
      var ms = t * 2600, sp = t > 0.72 ? hch : e, hh = t > 0.72 ? eh * 1.35 : eh;
      if (el.getAttribute('src') !== sp.src) { el.src = sp.src; if (sp === hch) snd('crack', { vol: 0.5 }); }
      el.style.height = hh + 'px'; el.style.width = hh * sp.r + 'px';
      el.style.left = (ex - hh * sp.r / 2) + 'px'; el.style.top = (surface - hh + (man[parent.sp].perches ? 1 : 4)) + 'px';
      el.style.transformOrigin = '50% 100%';
      el.style.transform = reduced() ? '' : 'rotate(' + (ms > 700 ? 14 * Math.sin((ms - 700) / 85) * Math.max(0, 1 - (ms - 700) / 1700) : 0) + 'deg)';
      if (t >= 1 && S === parent && el.isConnected) chick(ex, surface, eh, motion);
    });
  }
  function chick(sx, sy, h0, motion) {
    var walk = sprite('chick-walking'), preen = sprite('chick-preening'), puffd = sprite('chick-puffed');
    if (!walk) return;
    var el = document.createElement('button'), im = document.createElement('img'), c = { x: sx, y: sy, h: h0, scale: 1, puff: 0, sp: walk };
    motion.then(function (gait) { c.gait = gait; });
    el.type = 'button'; el.className = 'plump-chick'; el.setAttribute('aria-label', 'The ' + S.info.name + ' chick. Press it to make it preen.');
    im.alt = ''; im.src = walk.src; el.appendChild(im); fx.appendChild(el);
    var g = geometry(), x1 = g.W * (S.x < 0.5 ? 0.72 : 0.28), y1 = g.H - 8, h1 = Math.min(g.H * 0.42, 190), t0 = performance.now(), left = 0, preenTimer = 0, gone = false;
    var quietArrival = reduced();
    c.face = x1 < sx ? -1 : 1;
    function draw() {
      var h = c.h * c.scale, w = h * c.sp.r;
      var lift = c.step ? c.step.lift * h : 0, tilt = c.step ? c.step.tilt * c.face : 0;
      var px = c.sp.perch ? c.sp.perch[0] : 0.5, py = c.sp.perch ? c.sp.perch[1] : 1;
      el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = spriteLeft(c.x, w, px, c.face) + 'px'; el.style.top = (c.y - h * py - lift) + 'px';
      el.style.transformOrigin = px * 100 + '% ' + py * 100 + '%';
      el.style.transform = 'rotate(' + tilt.toFixed(1) + 'deg) scaleX(' + c.face + ')';
    }
    function later() { clearTimeout(left); left = setTimeout(leave, 10000); }
    el.addEventListener('click', function (ev) {
      ev.stopPropagation(); if (gone) return; later(); snd('pop', { freq: 700 + 40 * c.puff });
      c.sp = preen || walk; im.src = c.sp.src;
      if (c.puff < CHICK_CAP) { c.puff++; c.scale = 1 + PUFF_STEP * c.puff; }
      if (c.puff >= CHICK_DOTE) { var b = S.box; S.box = { x: c.x, top: c.y - c.h * c.scale, w: c.h * c.sp.r, h: c.h }; hearts(c.puff === CHICK_DOTE ? 5 : 2); S.box = b; }
      clearTimeout(preenTimer);
      preenTimer = setTimeout(function () { if (gone || !el.isConnected) return; c.sp = c.puff >= PUFF_POSE_AT && puffd ? puffd : walk; im.src = c.sp.src; draw(); }, 700);
      draw();
    });
    (function f(now) {
      if (!el.isConnected || gone) return;
      var e = now - t0, duration = 4200, t = Math.min(1, e / duration);
      if (quietArrival || reduced()) {
        quietArrival = true;
        c.x = x1; c.y = y1; c.h = h1; c.step = null; draw();
        el.style.opacity = Math.min(1, e / 420);
        if (e < 420) requestAnimationFrame(f); else later();
        return;
      }
      c.step = c.gait && c.gait(t, duration);
      var travel = c.step ? c.step.travel : t, k = travel * travel * (3 - 2 * travel);
      c.x = sx + (x1 - sx) * k; c.y = sy + (y1 - sy) * k; c.h = h0 * Math.pow(h1 / h0, t);
      draw();
      if (t < 1) requestAnimationFrame(f); else later();
    })(performance.now());
    function leave() {
      if (gone || !el.isConnected) return;
      gone = true; clearTimeout(preenTimer);
      var W = stage.clientWidth, width = c.h * c.scale * walk.r;
      var tx = c.x < W / 2 ? -width : W + width, fx0 = c.x, start = performance.now(), fadeAt = null;
      if (!reduced()) { c.sp = walk; im.src = walk.src; c.face = tx < fx0 ? -1 : 1; }
      (function f(now) {
        if (!el.isConnected) return;
        if (reduced() || fadeAt !== null) {
          if (fadeAt === null) fadeAt = now;
          var opacity = Math.max(0, 1 - (now - fadeAt) / 500);
          el.style.opacity = opacity;
          if (opacity > 0) requestAnimationFrame(f); else el.remove();
          return;
        }
        var duration = 2400, t = Math.min(1, (now - start) / duration);
        c.step = c.gait && c.gait(t, duration);
        var travel = c.step ? c.step.travel : t;
        c.x = fx0 + (tx - fx0) * travel * travel * (3 - 2 * travel);
        draw();
        if (t < 1) requestAnimationFrame(f); else el.remove();
      })(performance.now());
    }
  }

  var FIELD_CLASSES = { fish: 'Angler', nectar: 'Florist', fruit: 'Orchard Keeper', grass: 'Grazer', meat: 'Hunter',
    shellfish: 'Beachcomber', sap: 'Tapper', gumnut: 'Forager', seed: 'Gleaner', worm: 'Groundskeeper', bug: 'Scout', chip: 'Opportunist' };

  function addRegional(row, drawings) {
    var weight = row.weight, food = row.snack, size = row.height / 46;
    var grounded = row.movement === 'ground' || /^(Dromaius|Casuarius|Eudyptula) /.test(row.scientific);
    var buoyancy = grounded ? 0 : size < 1 ? 3 : 1;
    var moves = [{id: 'display'}, {id: 'forage'}].concat(row.poses || []);
    BIRDS[row.id] = {
      name: row.name, cls: FIELD_CLASSES[food], fact: row.fact, size: size, song: row.song, snack: food,
      stats: [Math.min(8, Math.round(3 + size * 2)), row.song ? 7 : 2, size >= 1.25 ? 7 : 4,
        food === 'nectar' || food === 'bug' ? 8 : 6, 5, food === 'gumnut' || food === 'chip' ? 7 : 4, buoyancy],
      moves: moves.filter(function (move) { return drawings.big[move.id]; })
    };
    RARE_N[row.id] = weight;
    man[row.id] = drawings;
  }

  function readJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw Error('Could not load ' + url);
      return r.json();
    });
  }
  function catalogue(file) { return readJson(ROOT + file + (file === 'regional-manifest.json' ? '?v=20261204-perches' : '?v=20261204-world')); }
  function hasArt(a) { return a && a.big && a.big.idle && a.big.puffed && a.big.doting; }

  var NOTE_TITLES = { habitat: 'Where it lives', behavior: 'What it does', significance: 'Why it matters' };
  var NOTE_MOTIFS = {
    nest: '<path fill="#b18b54" d="M3 18q17 8 36-1-3 15-17 15T3 18Z"/><path fill="none" d="m5 19 23 9m8-10L8 27m5-3 21-3m-20 8 13-3"/><path stroke="#876943" d="m2 17 10 3m15 1 14-6"/>',
    seed: '<path fill="none" d="M7 34Q22 19 30 4m-9 16L9 16"/><g fill="#cb9b53"><ellipse cx="13" cy="16" rx="5" ry="2" transform="rotate(32 13 16)"/><ellipse cx="22" cy="11" rx="2.4" ry="5" transform="rotate(-25 22 11)"/><ellipse cx="30" cy="11" rx="4.8" ry="2" transform="rotate(-30 30 11)"/><ellipse cx="30" cy="3.5" rx="2.2" ry="3"/><ellipse cx="33" cy="29" rx="2" ry="3.8" transform="rotate(33 33 29)"/></g>',
    berry: '<path fill="none" d="M5 3q10 9 29 12m-21-8-1 10m11-6-1 13m7-11 4 7"/><path fill="#91a777" d="M16 10Q12-2 4 1q1 8 12 9Z"/><g fill="#c16757"><circle cx="12" cy="20" r="5"/><circle cx="22" cy="25" r="5.3"/><circle cx="34" cy="21" r="4.6"/></g><path stroke="#efc0a0" d="m10 18 1-1m9 6 1-1m11-4 1-1"/>',
    insect: '<path fill="#89a073" d="M3 31q12-14 35-11-10 14-35 11Z"/><path fill="none" d="m6 30 25-8m-11-6-6-4m7 8-7 1m9-7 2-7m3 13 6-3"/><ellipse cx="23" cy="17" rx="7" ry="5.5" transform="rotate(-26 23 17)" fill="#cd745c"/><circle cx="29" cy="14" r="2.8" fill="#544b41"/><path d="m17 20 10-5" fill="none"/><g fill="#55483d" stroke="none"><circle cx="21" cy="16" r="1"/><circle cx="25" cy="18" r="1"/></g>',
    flower: '<path fill="none" d="M21 32V15"/><path fill="#82a57c" d="M21 28Q10 27 9 20q10 0 12 8Zm1-4q2-8 11-9-1 8-11 9Z"/><g fill="#de9680"><path d="M19 12C9 13 7 5 15 5c0-8 10-8 11-1 7-5 12 3 6 7 6 5-1 11-6 6-4 7-12 2-7-5Z"/></g><circle cx="23" cy="10" r="3.5" fill="#e2b84f"/>',
    fish: '<path fill="#90b6b5" d="M6 18q9-11 22-3l10-4-3 8 3 6-11-4q-10 8-21-3Z"/><path fill="#b8d2be" d="m16 12 6-5 4 6"/><circle cx="11" cy="17" r="1.3" fill="#3f5048" stroke="none"/><g fill="none" stroke="#81a8af"><circle cx="3" cy="11" r="1.5"/><circle cx="7" cy="6" r="2"/><path d="M1 30q9 3 17 0m6 3q6 1 12-1"/></g>',
    marsh: '<path fill="none" d="M8 30 10 8m10 23 2-26m1 26q3-10 12-14M10 30Q7 22 2 21"/><g fill="#947247"><rect x="7.5" y="4" width="4" height="10" rx="2"/><rect x="20" y="1" width="4" height="11" rx="2"/></g><path fill="#92ac7d" d="M17 31q-3-13-1-18 5 7 5 18m7 0q1-12 8-16-2 10-8 16Z"/><path stroke="#79a8aa" fill="none" d="M1 33q14-2 27 0m2-3h8"/>',
    canopy: '<path fill="none" d="M4 32Q15 17 37 5m-22 16-2-11m11 4 8 3"/><g fill="#7a9f75"><path d="M13 19Q4 13 8 3q8 2 5 16Zm7-6Q17 3 24 0q4 6-4 13Zm4 1q10-7 16-2-5 7-16 2Z"/><path fill="#a4b67a" d="M10 25Q3 24 0 18q8-2 10 7Zm8-5q10-5 15 1-6 6-15-1Z"/></g>',
    shore: '<path fill="none" stroke="#81a9b0" d="M0 10q8 3 16 0t17 0M4 15q6 2 11 0"/><path fill="#ddbd91" d="m16 28-6-7q1-10 12-10t13 10l-13 7Z"/><path stroke="#a98265" fill="none" d="m14 17 6 9m1-12 1 12m6-11-4 11m-12 3q10 3 17 0"/><circle cx="5" cy="29" r="1" fill="#9f9379" stroke="none"/>',
    burrow: '<path fill="#c8a877" d="M1 29q9-20 24-19 10 1 15 18Z"/><path fill="#67564a" d="M10 28q1-13 10-13 8 0 8 13Z"/><path fill="none" d="m26 12 3-8m-1 6 6-5M3 33l5-1m23-2 4 2"/><path stroke="#dfc596" d="m4 26 6-6m23-1 3 3"/>',
    flock: '<g fill="none" stroke="#586958" stroke-width="2.3"><path d="M2 10q6-2 10 4 2-6 9-7m1 11q4-3 8 1 2-5 8-5M3 24q4-1 7 3 2-4 6-5"/></g>',
    flight: '<path fill="none" stroke="#7b9586" stroke-dasharray="2.4 3" d="M0 28q16 0 18-12 2-7-4-8-8-1-7 7 1 10 17 2l10-6"/><path fill="#78988b" d="m28 10 10-2-5 9-1-5Z"/>',
    track: '<g fill="none" stroke="#9a7654" stroke-width="2.3"><path d="m4 26 5 4 1-8m-1 8 6-4m1-12 5 4 1-8m-1 8 7-4m1-8 4 3 2-7m-2 7 5-2"/></g>',
    water: '<path fill="#9ac1bf" stroke="#789f9d" d="M1 20q7-4 14-1t12-1 13 0v10q-12 4-19 2T1 30Z"/><g fill="none" stroke="#e3eee1"><path d="M5 24q5 2 9 0m7 1q7 2 13-1M13 28l7 1"/></g><path fill="#9bc6ca" d="M12 1q1 5 3 8a4 4 0 1 1-7 0q3-4 4-8Z"/>',
    mountain: '<path fill="#9caaac" d="m0 31 12-20 7 9L29 1l12 30Z"/><path fill="#ece6cf" d="m23 12 6-11 6 13-5-4-2 5-2-4Z"/><path fill="none" stroke="#85938c" d="m14 30 7-11 3 3M4 28l7-10"/>',
    grass: '<g fill="#9dab70"><path d="M12 32Q0 21 1 13q10 6 11 19Zm4 0q-2-14 2-25 4 11-2 25Zm8 0q1-12 11-19-4 12-11 19Z"/></g><path fill="none" d="M19 32Q25 14 27 5m2 26 7-13"/><g fill="#d2aa65"><ellipse cx="27" cy="5" rx="2.2" ry="4" transform="rotate(20 27 5)"/><ellipse cx="33.5" cy="19" rx="1.8" ry="3.6" transform="rotate(27 33.5 19)"/></g>',
    cavity: '<path fill="#b29a74" d="m11 34 2-30 9-4 10 4 2 30Z"/><ellipse cx="23" cy="14" rx="6" ry="7.5" fill="#514e40"/><path stroke="#896e4f" fill="none" d="m16 4-1 8m16 10 1 9M19 25l-1 7m4-29 5-1"/><path fill="#8ba97e" d="m31 6 7-5q2 7-7 7Z"/>',
    courtship: '<g fill="none" stroke="#b77261" stroke-width="2"><path d="m14 12-4-5m12 4V3m8 9 5-5"/></g><g fill="#cb7d72"><path d="M15 24c-9-5-8-12-3-12 3 0 4 2 4 4 2-4 7-5 8-1 2 4-3 7-9 9Z"/><path d="M29 28c-5-3-6-7-3-8 2 0 3 1 3 3 2-2 5-2 5 1-1 1-2 3-5 4Z"/></g>',
    feather: '<path fill="#91aaa2" d="M6 29Q8 11 32 0q3 12-2 19l-4 1 1 3q-6 7-21 6Z"/><g fill="none" stroke="#596b60"><path d="M3 34 29 6m-9 12 1-7m-1 9 6-1m-13 8 1-8"/></g>',
    song: '<path fill="none" stroke="#799a8a" stroke-width="1.8" d="M2 21q4-4 1-8m3 11q7-7 2-14"/><path fill="#b98a55" d="m17 6 17-4v18c0 5-8 7-9 3-1-3 3-5 6-5V9l-11 3v12c0 5-9 7-10 3 0-3 4-6 7-5Z"/>'
  };
  var MOTIF_POSES = {
    nest: ['doting'], seed: ['forage', 'seed', 'crumb'], berry: ['forage', 'seed'], insect: ['forage', 'hunt'],
    flower: ['forage', 'hover'], fish: ['forage', 'hunt'], burrow: ['forage'], flock: ['fly-mid'], flight: ['fly-mid'],
    track: ['forage'], courtship: ['display', 'dance', 'doting'], feather: ['display', 'preen'], song: ['display', 'sing', 'call']
  };

  function landscape(id) {
    if (/shore|coast/.test(id)) return 'coast';
    if (/swamp|river|marsh|lake|stream|billabong/.test(id)) return 'water';
    if (/alpine|canyon|montane/.test(id)) return 'mountain';
    if (/sagebrush|dry|arid|pinyon/.test(id)) return 'dry';
    if (/meadow|prairie|savanna|farmyard|heath/.test(id)) return 'grass';
    return 'wood';
  }

  function fieldPlate(note, land) {
    var plate = document.createElement('div');
    plate.className = 'field-plate'; plate.dataset.land = land; plate.setAttribute('aria-hidden', 'true');
    var motif = Object.hasOwn(NOTE_MOTIFS, note.motif) ? note.motif : 'feather';
    plate.innerHTML = '<svg viewBox="0 0 112 75" aria-hidden="true" focusable="false"><path fill="var(--plate-sky)" d="M0 0h112v75H0z"/>' +
      '<path fill="var(--plate-hill)" d="M0 46Q13 32 29 40t33 0q26-13 50-4v39H0Z"/>' +
      '<path fill="var(--plate-ground)" d="M0 57q17-5 42-1t70-7v26H0Z"/>' +
      '<g transform="translate(66 28)" stroke="#615440" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">' + NOTE_MOTIFS[motif] + '</g></svg>';
    var drawings = man[S.sp], poses = [note.pose].concat(note.kind === 'habitat' ? [] : MOTIF_POSES[motif] || [], 'idle');
    var pose = poses.find(function (id) { return id && drawings.big[id]; });
    var bird = document.createElement('img'); bird.className = 'field-plate-bird'; bird.alt = ''; bird.loading = 'lazy'; bird.src = src(S.sp, pose, !(drawings.small && drawings.small[pose]));
    plate.appendChild(bird);
    if (motif === 'nest' && drawings.big.egg) {
      var egg = document.createElement('img'); egg.className = 'field-plate-egg'; egg.alt = ''; egg.loading = 'lazy'; egg.src = src(S.sp, 'egg', !(drawings.small && drawings.small.egg)); plate.appendChild(egg);
    }
    return plate;
  }

  function showHabitat() {
    var entry = S && fieldGuide[art(S.sp)], on = !!(entry && S.habitat), scenery = $('scenery');
    $('stageTools').hidden = !entry;
    $('habitatSwitch').setAttribute('aria-checked', String(on));
    $('stagePlace').textContent = on ? entry.place : 'Standard stage';
    if (!on) { scenery.replaceChildren(); stage.classList.remove('in-habitat'); return; }
    if (scenery.firstElementChild && scenery.firstElementChild.dataset.habitat === entry.habitat) return;
    stage.classList.remove('in-habitat');
    var scene = document.createElement('img');
    scene.alt = ''; scene.draggable = false; scene.dataset.habitat = entry.habitat;
    scene.onload = function () { if (scene.parentNode === scenery) stage.classList.add('in-habitat'); };
    scene.onerror = function () {
      if (scene.parentNode !== scenery) return;
      S.habitat = false; showHabitat(); $('stagePlace').textContent = 'The habitat could not be loaded. Try again.';
    };
    scenery.replaceChildren(scene);
    scene.src = ROOT + 'habitats/' + entry.habitat + '.webp';
  }

  function showFieldNotes() {
    showHabitat();
    var entry = S && fieldGuide[art(S.sp)], list = $('fieldList'), source = $('fieldSource'), artSource = $('fieldArtSource');
    list.replaceChildren();
    $('fieldNotes').hidden = !entry; source.hidden = true; source.removeAttribute('href'); source.removeAttribute('aria-label');
    artSource.hidden = true; artSource.removeAttribute('href'); artSource.textContent = '';
    if (!entry) return;
    var land = landscape(entry.habitat);
    entry.facts.forEach(function (fact) {
      if (!Object.hasOwn(NOTE_TITLES, fact.kind) || !fact.text) return;
      var item = document.createElement('li'), words = document.createElement('div'), title = document.createElement('h3'), text = document.createElement('p');
      item.className = 'field-note'; title.textContent = NOTE_TITLES[fact.kind]; text.textContent = fact.text;
      words.append(title, text); item.append(fieldPlate(fact, land), words); list.appendChild(item);
    });
    if (/^https:\/\//.test(entry.source)) {
      source.href = entry.source; source.setAttribute('aria-label', 'Species account for ' + BIRDS[art(S.sp)].name); source.hidden = false;
    }
    if (entry.artCredit && entry.artCredit.label && /^https:\/\//.test(entry.artCredit.url)) {
      artSource.href = entry.artCredit.url; artSource.textContent = entry.artCredit.label; artSource.hidden = false;
    }
  }

  function showCredit() {
    var box = $('credits'), rec = S && recordings[art(S.sp)];
    box.replaceChildren();
    box.hidden = !rec;
    if (!rec) return;
    var source = document.createElement('a');
    source.href = rec.source;
    source.textContent = rec.what + ' by ' + rec.by;
    box.append('Edited sound excerpt from ', source, ' · ');
    var cc = rec.licence.match(/^CC (BY(?:-[A-Z]+)*) ([\d.]+)$/);
    var url = rec.licence === 'CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' :
      cc ? 'https://creativecommons.org/licenses/' + cc[1].toLowerCase() + '/' + cc[2] + '/' : '';
    if (url) {
      var licence = document.createElement('a');
      licence.href = url; licence.textContent = rec.licence;
      box.appendChild(licence);
    } else box.append(rec.licence);
  }

  function clueToken(id) {
    var hash = 2166136261;
    for (var i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
    return hash >>> 0;
  }

  function outlineDifference(a, b, bitCounts) {
    var overlap = 0;
    for (var i = 0; i < a.shape.length; i++) overlap += bitCounts[a.shape[i] & b.shape[i]];
    return 1 - overlap / (a.area + b.area - overlap);
  }

  function loadClues() {
    catalogue('outlines.json').then(function (groups) {
      var key = 'mint-bird-clues', byKey = new Map(), legacyWeights = new Map(), current = [];
      var bitCounts = new Uint8Array(256);
      for (var i = 1; i < bitCounts.length; i++) bitCounts[i] = bitCounts[i >> 1] + (i & 1);
      Object.keys(RARE_N).forEach(function (id) { legacyWeights.set(clueToken(id), RARE_N[id]); });
      groups.forEach(function (rows, group) {
        rows.forEach(function (row) {
          row.group = group;
          row.weight = row.weight || legacyWeights.get(row.key);
          row.shape = Uint8Array.from(atob(row.shape), function (ch) { return ch.charCodeAt(0); });
          row.area = row.shape.reduce(function (sum, bits) { return sum + bitCounts[bits]; }, 0);
          byKey.set(row.key, row);
        });
      });
      function refresh() {
        var caught = dex(), unavailable = new Set(), saved = store(key), counts = [0, 0, 0, 0], targets = [2, 3, 2, 3], picks = [];
        Object.keys(caught).forEach(function (id) { if (caught[id] && caught[id].count > 0) unavailable.add(clueToken(id)); });
        function add(row) {
          picks.push(row);
          unavailable.add(row.key);
          counts[row.group]++;
        }
        (Array.isArray(saved) ? saved : current).forEach(function (token) {
          if (picks.length < 10 && byKey.has(token) && !unavailable.has(token)) add(byKey.get(token));
        });
        while (picks.length < 10) {
          var remaining = Array.from(byKey.values()).filter(function (r) { return !unavailable.has(r.key); });
          if (!remaining.length) break;
          // Save the very rare shapes for a collection that has already found the usual visitors.
          var threshold = remaining.some(function (r) { return r.weight >= 4; }) ? 4 :
            remaining.some(function (r) { return r.weight >= 1; }) ? 1 : 0;
          var eligible = remaining.filter(function (r) { return r.weight >= threshold; });
          var pool = eligible.filter(function (r) { return counts[r.group] < targets[r.group]; });
          if (!pool.length) pool = eligible;
          if (picks.length) {
            var distances = pool.map(function (r) {
              return Math.min.apply(null, picks.map(function (other) { return outlineDifference(r, other, bitCounts); }));
            });
            // Retain several candidates near the most distinct remaining outline, then draw by rarity.
            var cutoff = Math.max.apply(null, distances) * 0.87;
            pool = pool.filter(function (r, index) { return distances[index] >= cutoff; });
          }
          var roll = Math.random() * pool.reduce(function (sum, r) { return sum + r.weight; }, 0);
          add(pool.find(function (r) { roll -= r.weight; return roll < 0; }) || pool[pool.length - 1]);
        }
        current = picks.map(function (r) { return r.key; });
        if (JSON.stringify(saved) !== JSON.stringify(current)) store(key, current);
        var list = $('clueList');
        list.replaceChildren();
        picks.forEach(function (row, index) {
          var item = document.createElement('li'), ns = 'http://www.w3.org/2000/svg';
          var image = document.createElementNS(ns, 'svg'), line = document.createElementNS(ns, 'polygon');
          image.setAttribute('viewBox', '0 0 120 90');
          image.setAttribute('role', 'img');
          image.setAttribute('aria-label', 'Unidentified bird outline ' + (index + 1) + ' of ' + picks.length);
          line.setAttribute('points', row.outline);
          image.appendChild(line); item.appendChild(image); list.appendChild(item);
        });
        $('clues').hidden = !picks.length;
      }
      refresh();
      window.addEventListener('storage', function (e) { if (!e.key || e.key === 'mint-bird-dex' || e.key === key) refresh(); });
      window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });
    }).catch(function () { /* the caught collection can still open when the outlines are unavailable */ });
  }

  function loadCollection() {
    var caught = dex(), ids = Object.keys(caught).filter(function (id) { return caught[id] && caught[id].count > 0; });
    var status = $('collectionStatus');
    if (!ids.length) {
      status.textContent = 'Your aviary is empty.';
      $('explore').hidden = false;
      return;
    }
    status.textContent = 'Opening your aviary…';
    var jobs = [], legacy = ids.filter(function (id) { return Object.hasOwn(BIRDS, id); });
    jobs.push(catalogue('voices.json').then(function (lines) { voices = lines; }).catch(function () { /* calls and poses still work */ }));
    if (legacy.length) {
      jobs.push(catalogue('manifest.json').then(function (m) {
        legacy.forEach(function (id) { var a = m[art(id)]; if (hasArt(a)) man[id] = a; });
      }));
    }
    if (ids.length > legacy.length) {
      jobs.push(Promise.all([catalogue('regional.json'), catalogue('regional-manifest.json')]).then(function (data) {
        data[0].forEach(function (row) { if (ids.includes(row.id) && hasArt(data[1][row.id])) addRegional(row, data[1][row.id]); });
      }));
    }
    Promise.allSettled(jobs).then(function (results) {
      var mine = ids.filter(function (id) { return man[id]; });
      if (!mine.length) {
        status.textContent = 'Your birds could not be loaded. Please reload to try again.';
        return;
      }
      status.textContent = results.some(function (r) { return r.status === 'rejected'; }) ? 'Some of your birds could not be loaded. Reload to try again.' :
        mine.length + ' species caught.';
      buildPicker(mine, caught);
      $('picker').hidden = false; $('collection').hidden = false;
      var asked = new URLSearchParams(location.search).get('bird');
      choose(mine.includes(asked) ? asked : pick(mine), false);
      requestAnimationFrame(frame);
      catalogue('field-notes.json').then(function (guide) {
        mine.forEach(function (id) {
          var key = art(id), entry = guide[key];
          if (entry && /^[a-z0-9-]+$/.test(entry.habitat) && Array.isArray(entry.facts)) fieldGuide[key] = entry;
        });
        showFieldNotes();
      }).catch(function () { /* keep the standard stage if the field guide is unavailable */ });
    });
    if (window.MintBirdSounds) {
      readJson(window.MintBirdSounds.credits).then(function (credits) {
        ids.forEach(function (id) { var key = art(id); if (credits[key]) recordings[key] = credits[key]; });
        showCredit();
      }).catch(function () { /* visual actions and feather sounds remain available */ });
    }
  }

  /* ---- start -------------------------------------------------------------------------------------- */
  function init() {
    stage = $('stage'); birdEl = $('bird'); img = $('birdImg'); fx = $('fx'); branch = stage.querySelector('.plump-branch');
    var openingDex = JSON.stringify(dex());
    function reopenChangedCollection() {
      var latest = JSON.stringify(dex());
      if (latest === openingDex) return;
      openingDex = latest;
      location.reload();
    }
    window.addEventListener('pageshow', function (e) { if (e.persisted) reopenChangedCollection(); });
    loadClues();
    loadCollection();
    $('habitatSwitch').addEventListener('click', function () {
      if (!S || !fieldGuide[art(S.sp)]) return;
      S.habitat = !S.habitat; store('mint-aviary-habitat:' + S.sp, S.habitat); showHabitat();
      if (S.habitat) import(ROOT + 'wren-fieldwork.js').then(function (trail) {
        if (trail.complete('habitat')) toast('Wren fieldwork • 12 XP earned.');
      }).catch(function () {});
    });
    birdEl.addEventListener('click', function (e) { e.preventDefault(); if (S) plump(); });
    $('btnPlump').addEventListener('click', function () { if (S) plump(); });
    $('btnDeflate').addEventListener('click', function () { if (!S) return; clearTimeout(S.timers.deflate); S.puff = 0; S.dote = false; kick(); plumpMeter(); say('pfffft'); snd('pop', { freq: 260, vol: 0.3 }); });
    $('btnTrick').addEventListener('click', function () { if (!S) return; hideHint(); S.puff = 0; S.dote = false; kick(); plumpMeter(); trick(true); });
    $('btnEgg').addEventListener('click', function () { if (!S) return; hideHint(); if (S.stats.romance === 0) { toast('Married to the work. Raise ROMANCE first.'); return; } egg(); });
    $('btnCheat').addEventListener('click', function () { if (!S) return; S.points += 5; updateSheet(); save(); toast(pick(CHEATS)); snd('pop', { freq: 900 }); });
    $('btnReset').addEventListener('click', function () {
      if (!S) return;
      STATS.forEach(function (st, i) { S.stats[st.k] = S.info.stats[i]; });
      S.points = 0; updateSheet(); save(); startTimers(); kick(); toast('Back to factory settings.');
    });
    var sb = $('btnSound'), SB = window.MintBirdSounds;
    function drawSound() { var on = !!SB && SB.isOn(true); sb.setAttribute('aria-pressed', on ? 'true' : 'false'); sb.textContent = on ? 'Sound: on' : 'Sound: off'; }
    if (SB) {
      drawSound(); SB.onChange(drawSound);
      sb.addEventListener('click', function () { var on = !SB.isOn(true); SB.set(on); drawSound(); if (on) setTimeout(function () { snd('call', { vol: 0.6 }); }, 120); });
    } else sb.hidden = true;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      reopenChangedCollection();
      if (S) startTimers();
    });
    window.addEventListener('pagehide', save);
  }
  /* for checking it by hand from the console */
  window.MintPlump = { state: function () { return S; }, trick: function () { if (S) trick(true); }, egg: function () { if (S) egg(); }, chaos: function () { if (S) chaos(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
