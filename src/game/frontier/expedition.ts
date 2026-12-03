import { FrontierWorld, WATER_LEVEL } from './world';
import type { FrontierInput } from './types';
import { FrontierView } from './view';
import { notebookObjective, phaseName, plotSurge, printCredits, showManuscript } from './surge-hud';
import { makeFloodSound } from './flood-sound';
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
 <div class="fr-shade"></div><header class="fr-title"><small>Data Dash · The Sloplands</small><h1></h1></header>
 <div class="fr-nav"><span class="fr-dial"></span><span class="fr-bearing"></span></div>
 <nav class="fr-tools" aria-label="Expedition"><button data-action="map">Map</button><button data-action="journal">Journal</button><button data-action="menu" aria-label="Pause and options">☰</button></nav>
 <aside class="fr-flood" aria-label="Flood and dispatch">
   <div class="fr-tide"><strong></strong><time></time></div><div class="fr-order"></div>
   <div class="fr-ink"><span>Ink</span><meter min="0" max="1" value="0" aria-label="Ink saturation"></meter><small></small></div>
   <div class="fr-protection" hidden></div>
 </aside>
 <button class="fr-radar" data-action="map" aria-label="Open the flood map"><canvas width="128" height="128"></canvas></button>
 <div class="fr-target" hidden></div>
 <div class="fr-keys"><kbd>WASD</kbd> move · <kbd>Space</kbd> jump<br><kbd>F</kbd> grapple · <kbd>R</kbd> reel in<br>Drag to orbit · <kbd>M</kbd> map</div>
 <div class="fr-bar"><p class="fr-mob-cue" role="status" hidden></p><button data-action="interact"></button> <button data-action="grapple" class="fr-hook"></button><p class="fr-hint"></p><p class="fr-message" role="status"></p></div>
 <div class="fr-touch"><div class="fr-pad" aria-label="Move Minty"><span></span></div><div class="actions"><button data-action="jump">Jump</button><button data-action="grapple">Line</button><button data-action="reel">Reel in</button><button data-action="interact">Inspect</button></div></div>
 <section class="fr-call" aria-label="Learn the creature’s call" hidden><h2></h2><div class="fr-beats"></div><button data-action="callTap">Answer beat · E</button> <button data-action="replay">Replay</button></section>
 <section class="fr-sheet" aria-label="Field journal and options" hidden><header><h2></h2><button data-action="close-panel">Back to Minty</button></header><div class="fr-tabs"><button data-action="map">Map</button><button data-action="journal">Field notes</button><button data-action="menu">Options</button></div><div class="fr-content"></div></section>`;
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
  let muted = false;
  try {
    muted = localStorage.getItem('mint-frontier-muted') === '1';
  } catch {}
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
  const radar = named<HTMLCanvasElement>('.fr-radar canvas').getContext('2d')!;
  const meter = named<HTMLMeterElement>('.fr-ink meter');
  const floodDisplay = named('.fr-flood');
  const observer = new ResizeObserver(() => view.resize());
  observer.observe(canvas);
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
    try {
      if (!tone) {
        tone = new AudioContext();
        currentSound = makeFloodSound(tone);
      }
      if (tone.state === 'suspended') void tone.resume().catch(() => {});
    } catch {}
  }
  const currentMark = () => world.waypoints.find((w) => w.id === waypoint) || notebookObjective(world);
  function renderMap() {
    const c = document.createElement('canvas');
    c.className = 'fr-map';
    c.width = 560;
    c.height = 235;
    c.setAttribute('aria-label', 'Topographic map with Minty and nearby field sites');
    content.append(c);
    const ctx = c.getContext('2d')!,
      scale = Math.min(
        3.5,
        92 /
          Math.max(
            15,
            Math.hypot(world.surge.target.x - world.player.x, world.surge.target.z - world.player.z)
          )
      ),
      p = world.player;
    const hues: Record<string, number[]> = {
      delta: [137, 161, 130],
      canopy: [149, 170, 126],
      uplands: [185, 170, 122],
      compute: [153, 164, 151],
      exchange: [191, 167, 124],
      station: [199, 181, 137],
    };
    for (let v = 0; v < c.height; v += 3)
      for (let u = 0; u < c.width; u += 3) {
        const x = p.x + (u - c.width / 2) / scale,
          z = p.z + (v - c.height / 2) / scale,
          h = world.heightAt(x, z);
        const col = h < WATER_LEVEL ? [85, 144, 151] : hues[world.biomeAt(x, z)],
          shade = h >= WATER_LEVEL && Math.abs(h % 1) < 0.12 ? -21 : 0;
        ctx.fillStyle = 'rgb(' + col.map((n) => Math.round(n + shade)).join(',') + ')';
        ctx.fillRect(u, v, 3, 3);
      }
    ctx.strokeStyle = '#f9f0d0';
    ctx.lineWidth = 1;
    ctx.font = 'bold 12px sans-serif';
    ctx.textBaseline = 'middle';
    for (const m of world.waypoints) {
      const u = c.width / 2 + (m.x - p.x) * scale,
        v = c.height / 2 + (m.z - p.z) * scale;
      if (u < 4 || u > c.width - 4 || v < 5 || v > c.height - 5) continue;
      ctx.fillStyle = m.repaired ? '#327968' : '#7e4b35';
      ctx.beginPath();
      ctx.moveTo(u, v - 6);
      ctx.lineTo(u + 5, v);
      ctx.lineTo(u, v + 6);
      ctx.lineTo(u - 5, v);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (m.id === currentMark()?.id) {
        ctx.strokeStyle = '#57361f';
        ctx.strokeText(m.label, u + 8, v);
        ctx.fillStyle = '#fff4cf';
        ctx.fillText(m.label, u + 8, v);
        ctx.strokeStyle = '#f9f0d0';
      }
    }
    plotSurge(ctx, world, scale, false);
    ctx.fillStyle = '#fff1b1';
    ctx.strokeStyle = '#303e37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.width / 2, c.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#314737';
    ctx.fillText('N ↑', 11, 13);
    const list = document.createElement('div');
    list.className = 'fr-map-list';
    content.append(list);
    const route = put(list, 'button', 'Track the flood route');
    route.dataset.waypoint = 'surge-live';
    route.setAttribute('aria-pressed', String(!waypoint || waypoint === 'surge-live'));
    for (const m of [...world.waypoints].sort(
      (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)
    )) {
      const b = put(list, 'button', m.label) as HTMLButtonElement;
      b.dataset.waypoint = m.id;
      b.setAttribute('aria-pressed', String(currentMark()?.id === m.id));
    }
    put(
      content,
      'p',
      world.visitedCount +
        ' map ' +
        (world.visitedCount === 1 ? 'sector' : 'sectors') +
        ' explored. Select a landmark to set your bearing.'
    );
  }
  function showPanel(kind: string) {
    open = kind;
    if (kind) currentSound?.mix(0);
    held.clear();
    joy = { x: 0, z: 0 };
    for (const key of Object.keys(edges)) delete edges[key as keyof FrontierInput];
    panel.hidden = !kind;
    if (!kind) {
      canvas.focus({ preventScroll: true });
      return;
    }
    world.save();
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
      put(content, 'h3', 'The review desk');
      if (!world.surge.archived)
        put(
          content,
          'p',
          'Follow Detector Fox to a field observation. Get the notebook back to its author and file the signed paper before the desk floods.'
        );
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
      put(
        content,
        'p',
        'WASD or arrows move. Space jumps. F casts or releases the line. Hold R to reel in and T to pay out. E investigates, works machinery or answers a creature. Drag to turn the camera, or use Q and C. Scroll to zoom.'
      );
      put(
        content,
        'p',
        'The amber ring is the flood front. The dashed green circle marks the next dry reading room. Your notebook and dispatch progress save in this browser.'
      );
      const sound = put(content, 'button', muted ? 'Sound off' : 'Sound on');
      sound.dataset.action = 'sound';
      const leave = put(content, 'button', 'Save and return to Data Dash');
      leave.dataset.action = 'leave';
      leave.style.marginLeft = '8px';
    }
    named<HTMLButtonElement>('[data-action="close-panel"]').focus({ preventScroll: true });
  }
  function leave() {
    if (!active) return;
    active = false;
    world.save();
    cancelAnimationFrame(frame);
    observer.disconnect();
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
    if (action === 'close-panel') {
      showPanel('');
      return;
    }
    if (action === 'sound') {
      muted = !muted;
      try {
        localStorage.setItem('mint-frontier-muted', muted ? '1' : '0');
      } catch {}
      showPanel('menu');
      if (!muted) pulse(420);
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
      if (btn?.dataset.sample !== undefined) {
        sampleIndex = Number(btn.dataset.sample);
        showPanel('sample');
        return;
      }
      if (btn?.dataset.waypoint) {
        waypoint = btn.dataset.waypoint;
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
    Escape: 'menu',
  };
  document.addEventListener(
    'keydown',
    (ev) => {
      if (!active || ev.altKey || ev.ctrlKey || ev.metaKey) return;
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
  window.addEventListener('pagehide', () => world.save(), { signal });
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault();
      showPanel(open ? '' : 'menu');
    },
    { signal }
  );
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      wakeAudio();
      canvas.focus();
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
    },
    { signal }
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (drag && drag.id === e.pointerId) {
        view.orbit(e.clientX - drag.x, e.clientY - drag.y);
        drag.x = e.clientX;
        drag.y = e.clientY;
      } else if (e.pointerType === 'mouse') pointer = view.pick(e.clientX, e.clientY);
    },
    { signal }
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (drag && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 7) {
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
      drag = null;
    },
    { signal }
  );
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom(e.deltaY);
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
  function drawHud() {
    const surge = world.surge;
    const district =
      surge.near === 'desk'
        ? surge.target.name
        : surge.near === 'dispatch'
          ? surge.origin.name
          : world.regionName;
    replace(named('.fr-title h1'), district);
    const ebb = surge.phase === 'ebb';
    const clock = Math.ceil(surge.remaining);
    const phaseLabel = world.call ? 'Taking a field call' : phaseName[surge.phase];
    replace(named('.fr-tide strong'), phaseLabel);
    replace(
      named('.fr-tide time'),
      ebb ? surge.archived + ' filed' : Math.floor(clock / 60) + ':' + String(clock % 60).padStart(2, '0')
    );
    const assignment = surge.awaitingDispatch
      ? surge.state.outcome === 'spilled'
        ? 'Notebook washed ashore. Retry at ' + surge.origin.name + '.'
        : surge.state.outcome === 'filed'
          ? 'Paper filed. The desk has another dispatch.'
          : 'The survey window closed. Retry at ' + surge.origin.name + '.'
      : !surge.notebook.verified
        ? 'Follow Detector Fox to the ' + surge.source.name.toLowerCase() + '.'
        : surge.notebook.written
          ? 'File the signed paper at the desk.'
          : surge.notebook.writing > 0
            ? 'The author is writing up the observation.'
            : 'Get the notebook to ' + surge.target.name + '.';
    replace(named('.fr-order'), assignment);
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
      const span = Math.max(
        21,
        Math.min(
          95,
          surge.circle.radius * 0.82 +
            Math.hypot(surge.circle.x - world.player.x, surge.circle.z - world.player.z)
        )
      );
      plotSurge(radar, world, radar.canvas.width / (2 * span), true);
      lastRadar = world.time;
      const front =
        Math.hypot(world.player.x - surge.circle.x, world.player.z - surge.circle.z) - surge.circle.radius;
      const inBasin =
        Math.hypot(world.player.x - surge.basin.x, world.player.z - surge.basin.z) < surge.basin.radius + 10;
      const level = inBasin ? surge.strength * Math.min(1, Math.max(0.035, (front + 10) / 12)) : 0;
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
    const mark = currentMark(),
      p = world.player;
    const angle = mark ? Math.atan2(mark.x - p.x, -(mark.z - p.z)) + view.yaw : 0;
    const directions = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    replace(
      named('.fr-dial'),
      mark
        ? directions[(Math.round(angle / (Math.PI / 4)) + 8) % 8] +
            '  ' +
            Math.round(Math.hypot(mark.x - p.x, mark.z - p.z)) +
            ' m'
        : 'N'
    );
    replace(named('.fr-bearing'), mark?.label || '');
    const interact = named('.fr-bar [data-action="interact"]'),
      hook = named('.fr-hook');
    interact.hidden = !world.prompt || !!world.call;
    if (!interact.hidden) replace(interact, 'E · ' + world.prompt);
    hook.hidden = (!world.target && !world.rope) || !!world.call;
    if (!hook.hidden)
      replace(hook, world.rope ? 'F · Release line' : 'F · Hook ' + world.target!.label.toLowerCase());
    const idleTracking = world.hint === 'Examine the animal sign beside the path.';
    const hint =
      !ebb && idleTracking ? 'The green circle stays dry. Tap a drifting page to read it.' : world.hint;
    replace(named('.fr-hint'), world.call || !surge.action ? hint : '');
    replace(named('.fr-message'), world.message);
    const label = named('.fr-target');
    const fieldTarget =
      surge.near === 'source'
        ? surge.source
        : surge.near === 'desk'
          ? surge.target
          : surge.near === 'dispatch'
            ? surge.origin
            : undefined;
    const e = world.mobFocus || world.focus || world.target;
    const targetPos = fieldTarget || e?.pos;
    label.hidden = !targetPos || !!world.call || !!open;
    if (targetPos && !label.hidden) {
      const lift = fieldTarget ? 1.7 : e?.kind === 'anchor' ? 0.55 : e?.kind === 'landmark' ? 2.1 : 1.15;
      const pos = view.project(targetPos, lift);
      label.hidden = !pos.visible;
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
    }
    frame = requestAnimationFrame(loop);
  }
  canvas.focus({ preventScroll: true });
  frame = requestAnimationFrame(loop);
  return { close: leave };
}
