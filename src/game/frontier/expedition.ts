import { GameStateManager } from '../state/GameStateManager';
import { FrontierWorld } from './world';
import type { FrontierInput } from './types';
import { FrontierView } from './view';
import {
  fieldGuide,
  notebookObjective,
  phaseName,
  plotSurge,
  printCredits,
  showManuscript,
} from './surge-hud';
import { makeFloodSound } from './flood-sound';
import { addRidgeProfile, drawRelief, ridgePoints } from './relief-map';
import { ridgeNamesFor } from './ridge-route';
import { carolPortrait, compass, foxPortrait, icon, mysteryBird, starPaper } from './instruments';
import sheet from './expedition.css';

const sources = [
  ['An IPO and the founder votes', '2026-11-19/anthropic-raises-81-3-billion-in-ipo-as-founders-retain-61-3'],
  [
    'The trillion-dollar cost of compute',
    '2026-09-27/ai-data-centers-could-need-3-7-trillion-annual-revenue-by-20',
  ],
  [
    'Voters and data-center permits',
    '2026-11-04/over-30-data-center-restrictions-pass-as-democratic-gains-ra',
  ],
  ['Evaluating the evaluations', '2026-08-15/red-team-evaluation-game-exposes-sandbagging-exploration-hac'],
  [
    'Can the author explain the paper?',
    '2026-12-01/tmlr-introduces-author-interviews-and-higher-research-expect',
  ],
  [
    'Model welfare and political rights',
    '2026-08-20/ai-welfare-protections-need-not-entail-voting-or-other-agent',
  ],
];
const layout = `
 <canvas class="frontier-world" tabindex="0" aria-label="The Sloplands, an open world. Move with WASD or arrows. Space jumps, F casts the line, and E interacts."></canvas>
 <div class="fr-hud">
  <div class="fr-shade"></div>
  <div class="fr-status">
   <header class="fr-title"><small>${icon('crest')} The Sloplands</small><h1></h1></header>
   <aside class="fr-flood" aria-label="Flood and dispatch">
    <div class="fr-tide">${icon('wave')}<strong></strong><time></time></div>
    <div class="fr-scout">
     ${foxPortrait}
     <div><strong>Detector Fox</strong><div class="fr-order" aria-live="polite"></div></div>
    </div>
    <div class="fr-wards"><div class="fr-shield" hidden>${icon('shield')}<span></span></div><div class="fr-protection" hidden></div></div>
   </aside>
  </div>
  <div class="fr-nav"><canvas width="800" height="76" aria-hidden="true"></canvas><div>${icon('pin')}<span class="fr-bearing"></span><span class="fr-dial"></span></div></div>
  <nav class="fr-tools" aria-label="Expedition">
   <button data-action="map" aria-label="Map" title="Flood map (M)">${icon('map')}</button>
   <button data-action="journal" aria-label="Journal" title="Field journal (J)">${icon('journal')}</button>
   <button data-action="menu" aria-label="Pause and options" title="Pause and options (Esc)">${icon('pause')}</button>
  </nav>
  <div class="fr-score" aria-label="Data Dash score">
   ${starPaper}<strong></strong><span class="fr-combo" hidden></span>
  </div>
  <div class="fr-pop" hidden><strong></strong><span></span></div>
  <div class="fr-sighting" role="status" hidden><img alt=""><span></span><small></small></div>
  <div class="fr-survey">
   <button class="fr-radar" data-action="map" aria-label="Open the flood map"><canvas width="320" height="320"></canvas><i></i><span>N</span></button>
   <div class="fr-stats">
    <div class="fr-levels" aria-label="Survey elevations in metres"><span>Minty <b></b></span><span>Slop <b></b></span><span>Crest <b></b></span></div>
    <div class="fr-ink"><span>Ink</span><meter min="0" max="1" value="0" aria-label="Ink saturation"></meter><small></small></div>
   </div>
  </div>
  <div class="fr-pin" aria-hidden="true" hidden></div>
  <div class="fr-target" hidden></div>
  <div class="fr-keys">
    <span><kbd>WASD</kbd> Move</span><span><kbd>Space</kbd> Jump</span>
    <span><kbd>F</kbd> Grapple</span><span><kbd>R</kbd> Reel in</span>
    <span><kbd>Drag</kbd> Orbit</span><span><kbd>M</kbd> Map</span>
  </div>
  <div class="fr-bar">
    <p class="fr-mob-cue" role="status" hidden></p>
    <p class="fr-message" role="status"></p><p class="fr-hint"></p>
    <span class="fr-guide" hidden><kbd>WASD</kbd><span>Left stick</span> Move <i></i> ${starPaper} 3 in a row <b>→</b> ${icon('shield')} Ink shield</span>
    <button class="fr-launch" data-action="jump" hidden><kbd>Space</kbd> Spring jump!</button>
    <div><button data-action="interact"><kbd>E</kbd><span></span></button>
    <button data-action="grapple" class="fr-hook"><kbd>F</kbd><span></span></button></div>
  </div>
  <div class="fr-touch">
   <div class="fr-pad" aria-label="Move Minty"><span></span></div>
   <div class="actions">
    <button data-action="jump">${icon('jump')}Jump</button>
    <button data-action="grapple">${icon('line')}Line</button>
    <button data-action="reel">${icon('reel')}Reel</button>
    <button data-action="interact">${icon('hand')}Inspect</button>
   </div>
  </div>
  <section class="fr-call" aria-label="Learn the creature’s call" hidden><h2></h2><p></p><div class="fr-beats"></div><button data-action="callTap">Answer beat <kbd>E</kbd></button> <button data-action="replay">Replay</button></section>
 </div>
 <div class="fr-photo" hidden>
   <span>${icon('camera')} Photo mode</span><small>Drag to orbit · Scroll or pinch to zoom · Tap for controls</small>
   <button data-action="photo-back">Return to Minty <kbd>P</kbd></button>
 </div>
 <section class="fr-sheet" aria-label="Field journal and options" hidden>
  <header><div><small class="fr-brand">${icon('crest')} The Sloplands</small><h2></h2></div><button data-action="close-panel">${icon('return')} Back to Minty</button></header>
  <div class="fr-tabs"><button data-action="map">${icon('map')}Map</button><button data-action="journal">${icon('journal')}Field notes</button><button data-action="menu">${icon('pause')}Options</button></div>
  <div class="fr-content"></div>
 </section>`;

function put(parent: HTMLElement, tag: string, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function replace(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
export function startExpedition(onExit: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'frontier-game';
  dialog.setAttribute('aria-label', 'The Sloplands');
  dialog.innerHTML = layout;
  const style = document.createElement('style');
  style.textContent = sheet;
  dialog.prepend(style);
  document.body.append(dialog);
  const previous = document.activeElement as HTMLElement | null;
  dialog.showModal();
  const named = <E extends HTMLElement = HTMLElement>(sel: string) => dialog.querySelector<E>(sel)!;
  const canvas = named<HTMLCanvasElement>('.frontier-world'),
    hud = named('.fr-hud'),
    photo = named('.fr-photo'),
    panel = named('.fr-sheet'),
    content = named('.fr-content');
  const world = new FrontierWorld();
  let view: FrontierView;
  try {
    view = new FrontierView(canvas, world);
  } catch (error) {
    dialog.remove();
    onExit();
    throw error;
  }
  const life = new AbortController(),
    signal = life.signal,
    held = new Set<string>(),
    edges: Partial<FrontierInput> = {};
  let frame = 0,
    last = performance.now(),
    open = '',
    waypoint = '',
    tone: AudioContext | undefined;
  let currentSound: ReturnType<typeof makeFloodSound> | undefined;
  // A muted Data Dash session must never start playing in the expedition.
  // Changes here stay local so returning to the classic menu preserves its mix.
  let muted = new GameStateManager().muted;
  let quality: 'auto' | 'high' | 'performance' = 'auto';
  let photoTimer = 0;
  let needsPhoto = false;
  try {
    muted = muted || localStorage.getItem('mint-frontier-muted') === '1';
    const saved = localStorage.getItem('mint-frontier-quality');
    if (saved === 'high' || saved === 'performance') quality = saved;
  } catch {}
  if (quality !== 'auto') view.setQuality(quality);
  let active = true,
    pointer: string | undefined,
    drag: { id: number; x: number; y: number; startX: number; startY: number } | null = null;
  let joy = { x: 0, z: 0 },
    lastNote = '',
    lastMode = '',
    lastBeat = -1;
  let sampleIndex = 0,
    lastRadar = -1,
    priorPhase = '',
    previousWarning = '',
    lastInkTone = -10;
  let previouslyProtected = false;
  const drawCompass = compass(named<HTMLCanvasElement>('.fr-nav canvas'));
  const facing = named('.fr-radar i');
  const radar = named<HTMLCanvasElement>('.fr-radar canvas').getContext('2d')!;
  radar.scale(2, 2);
  const meter = named<HTMLMeterElement>('.fr-ink meter');
  const floodDisplay = named('.fr-flood');
  const observer = new ResizeObserver(() => {
    view.resize();
    if (open) view.update(0, world.time);
  });
  observer.observe(canvas);
  // Projected labels must clear the instruments on every layout, including a
  // phone rotated mid-flight. Cache the rectangles outside the frame loop.
  const instruments = Array.from(
    hud.querySelectorAll<HTMLElement>(
      '.fr-title, .fr-flood, .fr-nav, .fr-tools, .fr-score, .fr-sighting, .fr-survey, .fr-bar, .fr-touch .actions, .fr-pad'
    )
  );
  let bounds: DOMRect[] = [];
  let viewport = canvas.getBoundingClientRect();
  const measure = new ResizeObserver(() => {
    viewport = canvas.getBoundingClientRect();
    bounds = instruments.map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
  });
  for (const element of [canvas, ...instruments]) measure.observe(element);
  function clearOfHud(x: number, y: number, halfWidth: number, halfHeight: number) {
    const u = (x * viewport.width) / 100,
      v = (y * viewport.height) / 100;
    return (
      u >= halfWidth &&
      u < viewport.width - halfWidth &&
      v >= halfHeight &&
      v < viewport.height - halfHeight &&
      !bounds.some(
        (r) =>
          u + halfWidth > r.left &&
          u - halfWidth < r.right &&
          v + halfHeight > r.top &&
          v - halfHeight < r.bottom
      )
    );
  }
  const pulse = (hz: number, duration = 0.13, delay = 0, timbre: OscillatorType = 'sine') => {
    if (muted || !tone || tone.state !== 'running') return;
    const now = tone.currentTime + delay,
      o = tone.createOscillator(),
      g = tone.createGain();
    o.type = timbre;
    o.frequency.setValueAtTime(hz, now);
    o.frequency.exponentialRampToValueAtTime(hz * 1.11, now + duration * 0.28);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.085, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    o.connect(g).connect(tone.destination);
    o.start(now);
    o.stop(now + duration + 0.02);
  };
  function wakeAudio() {
    if (muted) return;
    try {
      if (!tone) {
        tone = new AudioContext();
        currentSound = makeFloodSound(tone);
      }
      if (tone.state === 'suspended') void tone.resume().catch(() => {});
    } catch {}
  }
  const currentMark = () => {
    for (const key of ridgePoints) {
      if (waypoint === 'ridge-' + key)
        return {
          ...world.surge.highGround[key],
          id: waypoint,
          label: ridgeNamesFor(world.surge.highGround)[key],
        };
    }
    return world.waypoints.find((w) => w.id === waypoint) || notebookObjective(world);
  };
  const altitudes = named('.fr-levels').querySelectorAll('b');
  function renderMap() {
    const c = document.createElement('canvas');
    c.className = 'fr-map';
    const width = 560,
      height = 266;
    c.width = width * 2;
    c.height = height * 2;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Topographic map with Minty and nearby field sites');
    const survey = put(content, 'div', '');
    survey.className = 'fr-chart';
    survey.append(c);
    const ctx = c.getContext('2d')!,
      scale = Math.min(
        3.5,
        106 /
          Math.max(
            15,
            ...[
              world.surge.target,
              world.surge.source,
              ...ridgePoints.map((k) => world.surge.highGround[k]),
            ].map((v) => Math.hypot(v.x - world.player.x, v.z - world.player.z))
          )
      ),
      p = world.player;
    ctx.scale(2, 2);
    drawRelief(ctx, world, scale, false);
    plotSurge(ctx, world, scale, false, currentMark());
    addRidgeProfile(survey, world);
    const ridgeNames = ridgeNamesFor(world.surge.highGround);
    const ridgeList = put(survey, 'div', '');
    ridgeList.className = 'fr-ridge-bearings';
    for (const key of ridgePoints) {
      const spot = world.surge.highGround[key];
      const pin = put(ridgeList, 'button', ridgeNames[key]);
      pin.dataset.waypoint = 'ridge-' + key;
      pin.setAttribute('aria-pressed', String(waypoint === pin.dataset.waypoint));
      put(pin, 'small', spot.y.toFixed(1) + ' m');
    }
    const list = document.createElement('div');
    list.className = 'fr-map-list';
    content.append(list);
    put(list, 'h3', 'Set waypoint');
    const route = put(list, 'button', 'Track the flood route');
    route.dataset.waypoint = 'surge-live';
    route.setAttribute('aria-pressed', String(!waypoint || waypoint === 'surge-live'));
    for (const m of [...world.waypoints].sort(
      (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
    )) {
      const b = put(list, 'button', m.label) as HTMLButtonElement;
      put(b, 'small', Math.round(Math.hypot(m.x - p.x, m.z - p.z)) + ' m');
      b.dataset.waypoint = m.id;
      b.setAttribute('aria-pressed', String(currentMark()?.id === m.id));
    }
    put(
      survey,
      'p',
      world.visitedCount +
        ' map ' +
        (world.visitedCount === 1 ? 'sector' : 'sectors') +
        ' explored. Contours rise 2 m. Orange marks flooded ground.'
    );
  }
  function birdNotes() {
    const { seen, total } = world.birds;
    const birds = put(content, 'section', '');
    birds.className = 'fr-birds';
    birds.setAttribute('aria-label', 'Maryland birds');
    birds.innerHTML = `
      <div class="fr-bird-cover">
       <figure>${carolPortrait}<figcaption>Carol the Carolina Wren</figcaption></figure>
       <div><h3>Maryland birds</h3><strong>${seen.length} of ${total} spotted</strong>
        <div class="fr-flock" aria-hidden="true"></div>
       </div>
      </div>`;
    const flock = named('.fr-flock');
    for (let i = 0; i < total; i++) {
      const slot = put(flock, 'span', '');
      const bird = seen[i];
      if (bird) {
        const picture = document.createElement('img');
        picture.src = bird.sprite;
        picture.alt = '';
        slot.title = bird.name;
        slot.append(picture);
      } else {
        slot.innerHTML = mysteryBird + '<b>?</b>';
      }
    }
    const notes = put(birds, 'ol', '');
    notes.className = 'fr-sightings';
    for (const bird of seen) {
      const entry = put(notes, 'li', '');
      put(entry, 'strong', bird.name);
      put(entry, 'span', bird.note);
    }
  }
  function showPhotoControls() {
    clearTimeout(photoTimer);
    dialog.removeAttribute('data-framing');
    photoTimer = window.setTimeout(() => {
      if (document.activeElement === canvas) dialog.setAttribute('data-framing', '');
    }, 2400);
  }
  function showPanel(kind: string) {
    const camera = kind === 'photo';
    if (camera !== (open === 'photo')) {
      view.setPhotoMode(camera);
      clearTimeout(photoTimer);
      dialog.removeAttribute('data-framing');
      needsPhoto = camera;
    }
    open = kind;
    dialog.dataset.panel = kind;
    hud.hidden = !!kind;
    photo.hidden = !camera;
    panel.hidden = !kind || camera;
    canvas.inert = !panel.hidden;
    drag = pinch = null;
    pointer = undefined;
    if (kind) {
      currentSound?.mix(0);
      currentSound?.pause();
    }
    held.clear();
    joy = { x: 0, z: 0 };
    for (const key of Object.keys(edges)) delete edges[key as keyof FrontierInput];
    if (camera) showPhotoControls();
    if (!kind || camera) {
      canvas.focus({ preventScroll: true });
      return;
    }
    world.save();
    content.scrollTop = 0;
    content.replaceChildren();
    dialog
      .querySelectorAll<HTMLButtonElement>('.fr-tabs button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.action === kind)));
    replace(
      named('.fr-sheet h2'),
      kind === 'map'
        ? 'Flood map'
        : kind === 'journal'
          ? 'Field journal'
          : kind === 'sample'
            ? 'Manuscript from the current'
            : 'Expedition paused'
    );
    if (kind === 'map') renderMap();
    else if (kind === 'sample') showManuscript(content, sampleIndex);
    else if (kind === 'journal') {
      birdNotes();
      put(content, 'h3', 'The review desk');
      const survey = world.surge;
      if (survey.notebook.verified && !survey.awaitingDispatch) {
        put(content, 'p', survey.notebook.observation);
      }
      put(
        content,
        'p',
        'Follow the gold papers to the measuring stand. Record a reading, then jump from the turquoise pad. Give the owl your notebook and file the signed paper.'
      );
      put(
        content,
        'p',
        'Three papers in a row earn an ink shield. If the pass floods, catch the brass ring and reel in.'
      );
      if (world.surge.survivals)
        put(content, 'p', 'Crests weathered on high ground · ' + world.surge.survivals);
      const sample = put(content, 'button', 'Read a paper from the flood');
      sample.dataset.sample = String(view.nearestPaper);
      for (const note of world.journal) {
        put(content, 'h3', note.title);
        put(content, 'p', note.text);
      }
      printCredits(content);
      const refs = document.createElement('details');
      put(refs, 'summary', 'From the 2026 YinAI archive');
      content.append(refs);
      const list = document.createElement('ul');
      refs.append(list);
      for (const [title, slug] of sources) {
        const li = document.createElement('li'),
          a = document.createElement('a');
        a.href = '/newsletters/yinai/' + slug + '/';
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = title;
        li.append(a);
        list.append(li);
      }
    } else {
      content.innerHTML = `
        <section class="fr-options">
         <h3>Graphics quality</h3>
         <div class="fr-quality" role="group" aria-label="Graphics quality">
          <button data-quality="auto">Auto</button><button data-quality="high">High</button><button data-quality="performance">Performance</button>
         </div>
         <div class="fr-preferences">
          <button data-action="photo">${icon('camera')} Photo mode <kbd>P</kbd></button>
          <button data-action="sound"></button>
         </div>
         <h3>Controls</h3>
         <dl>
          <div><dt>Move</dt><dd>WASD / arrows</dd></div>
          <div><dt>Jump</dt><dd>Space</dd></div>
          <div><dt>Cast or release line</dt><dd>F</dd></div>
          <div><dt>Reel in / pay out</dt><dd>R / T</dd></div>
          <div><dt>Interact / answer</dt><dd>E</dd></div>
          <div><dt>Read a paper</dt><dd>V</dd></div>
          <div><dt>Orbit</dt><dd>Drag / Q / C</dd></div>
          <div><dt>Zoom</dt><dd>Pinch / scroll</dd></div>
          <div><dt>Map / journal</dt><dd>M / J</dd></div>
          <div><dt>Pause / back</dt><dd>Esc</dd></div>
         </dl>
         <p>Look for the gold diamond to find your waypoint. Tap a drifting paper to read it. Your expedition saves in this browser.</p>
         <button data-action="leave">Save and return to Data Dash</button>
        </section>`;
      named('[data-action="sound"]').textContent = muted ? 'Sound off' : 'Sound on';
      syncQuality();
    }
    named<HTMLButtonElement>('[data-action="close-panel"]').focus({ preventScroll: true });
  }
  function syncQuality() {
    content.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.quality === quality));
    });
  }
  function leave() {
    if (!active) return;
    active = false;
    world.save();
    cancelAnimationFrame(frame);
    clearTimeout(photoTimer);
    observer.disconnect();
    measure.disconnect();
    life.abort();
    currentSound?.close();
    void tone?.close().catch(() => {});
    view.dispose();
    dialog.close();
    dialog.remove();
    onExit();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  }
  function use(action: string) {
    wakeAudio();
    if (action === 'photo') {
      showPanel(open === 'photo' ? '' : 'photo');
      return;
    }
    if (action === 'sample') {
      sampleIndex = view.nearestPaper;
      showPanel('sample');
      return;
    }
    if (action === 'map' || action === 'journal' || action === 'menu') {
      showPanel(open === action ? '' : action);
      return;
    }
    if (action === 'leave') {
      leave();
      return;
    }
    if (action === 'close-panel' || action === 'photo-back') {
      showPanel('');
      return;
    }
    if (action === 'sound') {
      muted = !muted;
      try {
        localStorage.setItem('mint-frontier-muted', muted ? '1' : '0');
      } catch {}
      replace(named('[data-action="sound"]'), muted ? 'Sound off' : 'Sound on');
      if (!muted) {
        wakeAudio();
        pulse(420);
      } else {
        void tone?.suspend().catch(() => {});
      }
      return;
    }
    if (open) return;
    if (action === 'grapple') pulse(world.rope ? 290 : 610, 0.07);
    if (action === 'callTap' && world.call)
      pulse(world.call.pitches[Math.min(world.call.hits, world.call.pitches.length - 1)], 0.1);
    if (['jump', 'grapple', 'interact', 'callTap', 'replay'].includes(action))
      Object.assign(edges, { [action]: true });
  }
  dialog.addEventListener(
    'click',
    (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
      const chosen = btn?.dataset.quality;
      if (chosen === 'auto' || chosen === 'high' || chosen === 'performance') {
        quality = chosen;
        view.setQuality(quality);
        view.update(0, world.time);
        syncQuality();
        try {
          localStorage.setItem('mint-frontier-quality', quality);
        } catch {}
        return;
      }
      if (btn?.dataset.sample !== undefined) {
        sampleIndex = Number(btn.dataset.sample);
        showPanel('sample');
        return;
      }
      if (btn?.dataset.waypoint) {
        waypoint = btn.dataset.waypoint;
        lastRadar = -1;
        showPanel('');
        return;
      }
      if (btn?.dataset.action) use(btn.dataset.action);
    },
    { signal }
  );
  const bind: Record<string, string> = {
    KeyF: 'grapple',
    KeyE: 'interact',
    Space: 'jump',
    KeyJ: 'journal',
    KeyM: 'map',
    KeyV: 'sample',
    KeyP: 'photo',
    Escape: 'menu',
  };
  document.addEventListener(
    'keydown',
    (ev) => {
      if (!active || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      if (open === 'photo') {
        if (ev.code === 'Tab') showPhotoControls();
        if (ev.code === 'Equal' || ev.code === 'Minus') {
          ev.preventDefault();
          view.zoom(ev.code === 'Equal' ? -50 : 50);
          needsPhoto = true;
          return;
        }
      }
      if (open && ev.code === 'Tab') return;
      if (
        !bind[ev.code] &&
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'KeyR',
          'KeyT',
          'KeyQ',
          'KeyC',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
        ].includes(ev.code)
      )
        return;
      if (open && ev.code === 'Space' && ev.target instanceof HTMLButtonElement) return;
      if (!tone) wakeAudio();
      ev.preventDefault();
      ev.stopPropagation();
      held.add(ev.code);
      if (ev.repeat) return;
      if (ev.code === 'Escape') {
        if (open) showPanel('');
        else if (world.call) edges.cancel = true;
        else showPanel('menu');
        return;
      }
      if (open && !['KeyM', 'KeyJ', 'KeyP', 'KeyV'].includes(ev.code)) return;
      if (world.call && ['Space', 'KeyE'].includes(ev.code)) {
        use('callTap');
        return;
      }
      if (world.call && ev.code === 'KeyR') {
        use('replay');
        return;
      }
      if (bind[ev.code]) use(bind[ev.code]);
    },
    { capture: true, signal }
  );
  document.addEventListener(
    'keyup',
    (ev) => {
      held.delete(ev.code);
    },
    { signal }
  );
  window.addEventListener(
    'blur',
    () => {
      held.clear();
      joy = { x: 0, z: 0 };
      if (active && !open) showPanel('menu');
    },
    { signal }
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && active && !open) showPanel('menu');
    },
    { signal }
  );
  window.addEventListener('pagehide', () => world.save(), { signal });
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault();
      showPanel(open ? '' : 'menu');
    },
    { signal }
  );
  let pinch: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      wakeAudio();
      canvas.focus();
      canvas.setPointerCapture(e.pointerId);
      if (drag && drag.id !== e.pointerId) {
        if (!pinch) pinch = { id: e.pointerId, x: e.clientX, y: e.clientY };
        drag.startX = Infinity; // A pinch must never trigger a tap.
      } else {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
      }
    },
    { signal }
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (drag && pinch) {
        const point = drag.id === e.pointerId ? drag : pinch.id === e.pointerId ? pinch : null;
        if (!point) return;
        const before = Math.hypot(drag.x - pinch.x, drag.y - pinch.y);
        point.x = e.clientX;
        point.y = e.clientY;
        view.zoom((before - Math.hypot(drag.x - pinch.x, drag.y - pinch.y)) * 3);
        needsPhoto = true;
      } else if (drag && drag.id === e.pointerId) {
        view.orbit(e.clientX - drag.x, e.clientY - drag.y);
        needsPhoto = true;
        drag.x = e.clientX;
        drag.y = e.clientY;
      } else if (e.pointerType === 'mouse' && !open) pointer = view.pick(e.clientX, e.clientY);
    },
    { signal }
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (pinch?.id === e.pointerId) {
        pinch = null;
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      if (pinch) {
        drag = { ...pinch, startX: Infinity, startY: Infinity };
        pinch = null;
        return;
      }
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7) {
        if (open === 'photo') {
          showPhotoControls();
          drag = null;
          return;
        }
        pointer = view.pick(e.clientX, e.clientY);
        if (pointer?.startsWith('paper:')) {
          sampleIndex = Number(pointer.slice(6));
          showPanel('sample');
          drag = null;
          return;
        }
        if (pointer?.startsWith('mob:')) {
          edges.actionTargetId = pointer;
          use('interact');
        } else if (pointer?.startsWith('surge:')) use('interact');
        const entity = world.entities.find((s) => s.id === pointer);
        if (entity) use(entity.kind === 'anchor' || entity.kind === 'cargo' ? 'grapple' : 'interact');
      }
      drag = null;
    },
    { signal }
  );
  canvas.addEventListener(
    'pointercancel',
    () => {
      drag = pinch = null;
    },
    { signal }
  );
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom(e.deltaY);
      needsPhoto = true;
    },
    { passive: false, signal }
  );
  const pad = named('.fr-pad'),
    thumb = named('.fr-pad>span');
  function joystick(e: PointerEvent) {
    const b = pad.getBoundingClientRect(),
      x = (e.clientX - b.left - b.width / 2) / (b.width * 0.38),
      z = (e.clientY - b.top - b.height / 2) / (b.height * 0.38),
      l = Math.max(1, Math.hypot(x, z));
    joy = { x: x / l, z: z / l };
    thumb.style.transform = 'translate(' + joy.x * 23 + 'px,' + joy.z * 23 + 'px)';
  }
  pad.addEventListener(
    'pointerdown',
    (e) => {
      pad.setPointerCapture(e.pointerId);
      joystick(e);
      wakeAudio();
    },
    { signal }
  );
  pad.addEventListener(
    'pointermove',
    (e) => {
      if (pad.hasPointerCapture(e.pointerId)) joystick(e);
    },
    { signal }
  );
  pad.addEventListener(
    'lostpointercapture',
    () => {
      joy = { x: 0, z: 0 };
      thumb.style.transform = '';
    },
    { signal }
  );
  const reel = named('[data-action="reel"]');
  reel.addEventListener(
    'pointerdown',
    (e) => {
      held.add('KeyR');
      reel.setPointerCapture(e.pointerId);
    },
    { signal }
  );
  reel.addEventListener('lostpointercapture', () => held.delete('KeyR'), { signal });
  function drawCall() {
    const call = world.call,
      box = named('.fr-call');
    box.hidden = !call;
    hud.toggleAttribute('data-calling', !!call);
    if (!call) {
      lastMode = '';
      return;
    }
    const mode = call.mode,
      changed = lastMode !== mode;
    if (changed) {
      lastBeat = -1;
      lastMode = mode;
      replace(
        named('.fr-call h2'),
        mode === 'listen'
          ? 'Listen to the call'
          : mode === 'answer'
            ? 'Echo the rhythm'
            : mode === 'success'
              ? 'A new friend'
              : 'Listen and try again'
      );
      replace(named('.fr-call p'), world.hint);
      const beats = named('.fr-beats');
      beats.replaceChildren();
      call.beats.forEach(() => {
        const e = document.createElement('i');
        e.className = 'fr-beat';
        beats.append(e);
      });
    }
    const index = call.beats.findIndex((t) => call.elapsed >= t && call.elapsed < t + 0.2);
    named<HTMLElement>('.fr-beats')
      .querySelectorAll('i')
      .forEach((el, i) => {
        el.classList.toggle('on', i === index && (mode === 'listen' || mode === 'answer'));
        el.classList.toggle('hit', mode === 'success' || (mode === 'answer' && i < call.hits));
      });
    if (mode === 'listen' && index >= 0 && lastBeat !== index) {
      lastBeat = index;
      pulse(call.pitches[index], 0.17);
    }
  }
  const score = named('.fr-score strong'),
    combo = named('.fr-combo'),
    pickup = named('.fr-pop');
  const fox = named('.fr-fox'),
    shield = named('.fr-shield');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const chimes = [440, 554, 659, 740, 880, 988, 1109, 1319];
  let lastFlash = 0,
    lastScore = -1;
  function drawDash() {
    const dash = world.dash;
    if (lastScore !== dash.score) replace(score, String(dash.score).padStart(5, '0'));
    combo.hidden = dash.combo < 2;
    if (!combo.hidden) replace(combo, '×' + dash.combo);
    shield.hidden = dash.shield <= 0;
    if (!shield.hidden)
      replace(shield.querySelector('span')!, 'Ink shield · ' + Math.max(0.1, dash.shield).toFixed(1) + 's');
    pickup.hidden = dash.flash <= 0;
    if (dash.flash > lastFlash || (dash.flash > 0 && dash.score > lastScore)) {
      const note = chimes[Math.max(0, dash.combo - 1) % chimes.length];
      pulse(note, 0.11, 0, 'triangle');
      pulse(note * 1.5, 0.15, 0.05);
      if (dash.cue === 'Ink shield!' || dash.cue === 'Filed!') pulse(note * 2, 0.2, 0.11);
      replace(pickup.querySelector('strong')!, dash.points ? '+' + dash.points : '');
      replace(pickup.querySelector('span')!, dash.cue);
      if (!reducedMotion.matches) {
        // Each pickup can interrupt the last. Never queue animations through a fast arch.
        for (const el of [score, combo, pickup, fox]) el.getAnimations().forEach((a) => a.cancel());
        score.animate({ transform: ['scale(1)', 'scale(1.28)', 'scale(1)'] }, 220);
        combo.animate({ transform: ['rotate(-9deg) scale(1.34)', 'rotate(3deg)', 'rotate(-3deg)'] }, 275);
        pickup.animate(
          [
            { transform: 'translateY(6px) scale(.85)' },
            { transform: 'translateY(0) scale(1.12)', offset: 0.16 },
            { transform: 'translateY(0)', offset: 0.38 },
            { transform: 'translateY(-5px)', opacity: 0 },
          ],
          { duration: 800, fill: 'forwards' }
        );
        fox.animate({ transform: ['rotate(0)', 'rotate(-9deg) translateY(-4px)', 'rotate(0)'] }, 260);
      }
    }
    lastScore = dash.score;
    lastFlash = dash.flash;
  }
  const birdNotice = named('.fr-sighting'),
    portrait = named<HTMLImageElement>('.fr-sighting img');
  const announcedBirds = new Set(world.birds.seen.map((bird) => bird.id));
  let lastBird = '';
  function drawSighting() {
    const { greeting, seen, total } = world.birds;
    if (!greeting) {
      birdNotice.hidden = true;
      return;
    }
    if (greeting.id !== lastBird) {
      lastBird = greeting.id;
      portrait.src = greeting.sprite;
      replace(birdNotice.querySelector('span')!, greeting.name);
      replace(birdNotice.querySelector('small')!, seen.length + '/' + total);
      birdNotice.hidden = false;
      if (!reducedMotion.matches) {
        birdNotice.getAnimations().forEach((a) => a.cancel());
        birdNotice.animate(
          [
            { transform: 'translateX(12px)', opacity: 0 },
            { transform: 'translateX(-3px)', opacity: 1, offset: 0.6 },
            { transform: 'translateX(0)' },
          ],
          280
        );
      }
    }
    if (!announcedBirds.has(greeting.id) && !muted && !world.call && tone?.state === 'running') {
      announcedBirds.add(greeting.id);
      pulse(1175, 0.075);
      pulse(1568, 0.13, 0.085);
    }
  }
  function drawHud() {
    drawDash();
    drawSighting();
    const surge = world.surge;
    const relief = surge.highGround,
      feet = world.player;
    const ridgeNames = ridgeNamesFor(relief);
    const onHeight = (spot: typeof relief.knoll) =>
      Math.hypot(spot.x - feet.x, spot.z - feet.z) < 3.6 && feet.y > spot.y - 1.35;
    const onKnoll = onHeight(relief.knoll),
      onRidge = onHeight(relief.summit);
    const district = onKnoll
      ? ridgeNames.knoll
      : surge.near === 'desk'
        ? surge.target.name
        : surge.near === 'dispatch'
          ? surge.origin.name
          : onRidge
            ? ridgeNames.summit
            : world.regionName;
    replace(named('.fr-title h1'), district);
    const ebb = surge.phase === 'ebb';
    // Keep unrelated ambient prompts out of the first dispatch. Pointing at a
    // specific prop or choosing another waypoint still opts into a detour.
    const following = !waypoint || waypoint === 'surge-live';
    const departing = surge.wave === 1 && surge.phase === 'warning' && following && !world.rope;
    const opening =
      departing &&
      !surge.notebook.verified &&
      Math.hypot(feet.x - surge.origin.x, feet.z - surge.origin.z) < 5;
    const clock = Math.ceil(surge.remaining);
    const phaseLabel = world.call ? 'Taking a field call' : phaseName[surge.phase];
    replace(named('.fr-tide strong'), phaseLabel);
    replace(
      named('.fr-tide time'),
      ebb ? surge.archived + ' filed' : Math.floor(clock / 60) + ':' + String(clock % 60).padStart(2, '0')
    );
    const mark = currentMark();
    replace(named('.fr-order'), fieldGuide(world, following, mark));
    meter.value = surge.ink;
    replace(named('.fr-ink small'), Math.round(surge.ink * 100) + '%');
    if (floodDisplay.dataset.phase !== surge.phase) floodDisplay.dataset.phase = surge.phase;
    const danger = surge.ink > 0.15 ? 'soaked' : surge.phase === 'crest' ? 'crest' : surge.phase;
    if (dialog.dataset.water !== danger) dialog.dataset.water = danger;
    const protectedBySong = world.chorus > 0;
    const protection = named('.fr-protection');
    protection.hidden = !protectedBySong;
    if (protectedBySong) replace(protection, '♫ Chorus cover · ' + Math.ceil(world.chorus) + 's');
    if (protectedBySong && !previouslyProtected) {
      pulse(392, 0.14);
      pulse(494, 0.16, 0.13);
      pulse(587, 0.29, 0.3);
    }
    previouslyProtected = protectedBySong;
    if (world.time - lastRadar > 0.17 || lastRadar < 0) {
      const span = Math.min(
        96,
        Math.max(24, Math.ceil(Math.hypot(feet.x - relief.saddle.x, feet.z - relief.saddle.z) / 12) * 12 + 12)
      );
      plotSurge(radar, world, radar.canvas.width / (4 * span), true, mark);
      lastRadar = world.time;
      const inBasin =
        Math.hypot(world.player.x - surge.basin.x, world.player.z - surge.basin.z) < surge.basin.radius + 10;
      const local = surge.floodHeightAt(feet.x, feet.z);
      const live = inBasin && surge.strength > 0.02 && local > -22;
      replace(altitudes[0], feet.y.toFixed(1) + ' m');
      replace(altitudes[1], live ? local.toFixed(1) + ' m' : '—');
      replace(altitudes[2], surge.crestLevel.toFixed(1) + ' m');
      const level = live ? surge.strength * Math.min(1, Math.max(0.04, (local - feet.y + 5) / 6)) : 0;
      currentSound?.mix(muted || !!world.call ? 0 : level);
    }
    if (priorPhase !== surge.phase) {
      if (priorPhase && !world.call) {
        if (surge.phase === 'closing' || surge.phase === 'crest') {
          pulse(174, 0.31, 0, 'triangle');
          pulse(196, 0.33, 0.38, 'triangle');
        } else if (ebb) {
          pulse(330, 0.16);
          pulse(440, 0.29, 0.17);
        }
      }
      priorPhase = surge.phase;
    }
    if (!world.call && surge.ink > 0.6 && world.time - lastInkTone > 2.2) {
      pulse(125, 0.14, 0, 'triangle');
      lastInkTone = world.time;
    }
    const cue = named('.fr-mob-cue'),
      warning = world.call ? '' : world.mobs.warning;
    cue.hidden = !warning;
    if (warning) {
      replace(cue, warning);
      if (warning !== previousWarning) pulse(144, 0.22, 0, 'triangle');
    }
    previousWarning = warning;
    const p = world.player;
    const angle = Math.atan2(mark.x - p.x, -(mark.z - p.z)) + view.yaw;
    const range = Math.hypot(mark.x - p.x, mark.z - p.z);
    const pin = named('.fr-pin');
    pin.hidden = !!world.call || range < 2.6 || range > 90;
    if (!pin.hidden) {
      const ground = 'y' in mark ? mark.y : world.heightAt(mark.x, mark.z);
      const projected = view.project({ x: mark.x, y: ground, z: mark.z }, 2.25);
      pin.hidden = !projected.visible || !clearOfHud(projected.x, projected.y, 18, 18);
      pin.style.left = projected.x + '%';
      pin.style.top = projected.y + '%';
    }
    drawCompass(view.yaw, angle);
    facing.style.transform = 'rotate(' + -view.yaw + 'rad)';
    replace(named('.fr-dial'), Math.round(range) + ' m');
    replace(
      named('.fr-bearing'),
      mark.label === district && following
        ? surge.near === 'desk'
          ? 'Owl’s desk'
          : surge.near === 'dispatch'
            ? 'Field notebook'
            : mark.label
        : mark.label
    );
    const interact = named('.fr-bar [data-action="interact"]'),
      hook = named('.fr-hook');
    const launching = world.dash.onPad && !world.rope;
    const airborne = world.dash.flight > 0;
    named('.fr-launch').hidden = !launching || !!world.call;
    interact.hidden =
      !world.prompt ||
      !!world.call ||
      launching ||
      airborne ||
      (departing && !surge.action && !world.mobFocus && pointer !== world.focus?.id);
    if (!interact.hidden) replace(interact.querySelector('span')!, world.prompt);
    hook.hidden =
      (!world.target && !world.rope) ||
      !!world.call ||
      launching ||
      airborne ||
      (!world.rope &&
        (opening || !!surge.action || (departing && world.target?.kind === 'cargo')) &&
        pointer !== world.target?.id);
    named('.fr-guide').hidden =
      !opening || !interact.hidden || !hook.hidden || !!world.message || !!warning || world.dash.shield > 0;
    if (!hook.hidden)
      replace(
        hook.querySelector('span')!,
        world.rope ? 'Release line' : 'Hook ' + world.target!.label.toLowerCase()
      );
    const baseHint = world.hint;
    const idleTracking = baseHint === 'Examine the animal sign beside the path.';
    const showHint =
      !departing &&
      !launching &&
      !airborne &&
      !warning &&
      !world.call &&
      !world.message &&
      !surge.action &&
      (onKnoll ? world.rope || ebb : !idleTracking || ebb);
    replace(named('.fr-hint'), showHint ? baseHint : '');
    // Keep the observation in the journal. Once we've cleared the pad it no
    // longer belongs on top of the owl's hand-in prompt.
    const reading = world.message.startsWith(surge.notebook.observation);
    const stale = (reading && mark.id !== 'surge-pad') || (surge.near === 'desk' && surge.notebook.written);
    replace(
      named('.fr-message'),
      world.call || warning || launching || airborne || stale
        ? ''
        : reading
          ? surge.notebook.observation
          : world.message
    );
    const label = named('.fr-target');
    const fieldTarget =
      surge.near === 'source'
        ? surge.source
        : surge.near === 'desk'
          ? surge.target
          : surge.near === 'dispatch'
            ? surge.origin
            : undefined;
    const e = (!interact.hidden && (world.mobFocus || world.focus)) || (!hook.hidden ? world.target : null);
    const targetPos = fieldTarget || e?.pos;
    label.hidden = !targetPos || !!world.call || !!open || fieldTarget?.name === district;
    if (targetPos && !label.hidden) {
      const lift = fieldTarget ? 1.7 : e?.kind === 'anchor' ? 0.55 : e?.kind === 'landmark' ? 2.1 : 1.15;
      const pos = view.project(targetPos, lift);
      const minty = view.project(p, 1.8);
      const coversMinty = (Math.abs(pos.x - minty.x) * viewport.width) / 100 < 148 && pos.y > minty.y;
      label.hidden =
        !pos.visible || coversMinty || !clearOfHud(pos.x, pos.y - (30 * 100) / viewport.height, 102, 30);
      label.style.left = pos.x + '%';
      label.style.top = pos.y + '%';
      replace(label, fieldTarget?.name || e?.label || '');
    }
    const note = world.journal.map((e) => e.id).join('|');
    if (lastNote !== note) {
      if (lastNote) pulse(720, 0.18);
      lastNote = note;
    }
    drawCall();
  }
  function loop(now: number) {
    if (!active) return;
    const dt = Math.min(0.055, Math.max(0, (now - last) / 1000));
    last = now;
    if (!open) {
      const axis = (plus: string[], minus: string[]) =>
        Number(plus.some((k) => held.has(k))) - Number(minus.some((k) => held.has(k)));
      view.orbit(axis(['KeyQ'], ['KeyC']) * dt * 185);
      const move = view.movement(
        joy.x + axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']),
        joy.z + axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp'])
      );
      world.step(dt, { ...move, ...edges, reel: axis(['KeyR'], ['KeyT']), targetId: pointer });
      for (const key of Object.keys(edges)) delete edges[key as keyof FrontierInput];
      view.update(dt, world.time);
      drawHud();
      if (!muted && !document.hidden) currentSound?.play(world);
    } else if (open === 'photo') {
      const orbit =
        Number(held.has('KeyQ') || held.has('ArrowLeft')) -
        Number(held.has('KeyC') || held.has('ArrowRight'));
      const tilt = Number(held.has('ArrowDown')) - Number(held.has('ArrowUp'));
      if (orbit || tilt) view.orbit(orbit * dt * 185, tilt * dt * 185);
      // Keep the simulation, animation phase and flood clock frozen while framing.
      if (needsPhoto || orbit || tilt) view.update(0, world.time);
      needsPhoto = false;
    }
    frame = requestAnimationFrame(loop);
  }
  canvas.focus({ preventScroll: true });
  frame = requestAnimationFrame(loop);
  return { close: leave };
}
