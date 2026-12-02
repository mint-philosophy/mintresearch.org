/* MINT bird sounds (2 Dec 2026). Real calls where a recording is available (from iNaturalist, credited
   in sounds/credits.json and on /aviary/), plus small made-up noises: a puff of feathers, an
   eggshell crack, a pop. Everything plays through one Web Audio context, which browsers only allow to
   start after a tap, click or key press, so the first such gesture on the page unlocks it.
   Whether sound is on is one choice for the whole site, kept in localStorage ("mint-bird-sound"):
   off by default on ordinary pages, on by default in the Aviary. Loaded by mint-wrens.js
   when the birds arrive, and by the simulator page. Calls are fetched the first time they are needed. */
(function () {
  'use strict';
  if (window.MintBirdSounds) return;
  var script = document.currentScript;
  var ROOT = new URL('sounds/', (script && script.src) || (location.origin + '/assets/birds/bird-sounds.js')).href;
  var KEY = 'mint-bird-sound';
  var ctx = null, bufs = {}, loading = {}, listeners = [], noise = null, recordings = null;

  function pref() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function isOn(byDefault) { var p = pref(); return p ? p === 'on' : !!byDefault; }
  function unlock() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (e) { return null; } }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }
  function set(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* private mode: this page only */ }
    if (on) unlock();
    listeners.forEach(function (f) { f(on); });
  }
  function ready() { return !!ctx && ctx.state === 'running' && isOn(window.MintBirdSounds && window.MintBirdSounds.defaultOn); }
  function load(sp) {
    if (bufs[sp]) return Promise.resolve(bufs[sp]);
    if (loading[sp]) return loading[sp];
    if (!unlock()) return Promise.resolve(null);
    if (!recordings) recordings = fetch(ROOT + 'credits.json').then(function (r) {
      if (!r.ok) throw new Error('Bird recording credits unavailable');
      return r.json();
    }).catch(function (error) { recordings = null; throw error; });
    loading[sp] = recordings.then(function (available) {
      if (!Object.hasOwn(available, sp)) return null;
      return fetch(ROOT + sp + '.m4a').then(function (r) {
        if (!r.ok) throw new Error('Bird recording unavailable');
        return r.arrayBuffer();
      }).then(function (a) { return new Promise(function (ok, no) { ctx.decodeAudioData(a, ok, no); }); });
    })
      .then(function (b) { bufs[sp] = b; return b; }, function () { loading[sp] = null; return null; });
    return loading[sp];
  }
  /* a gain (and, where the browser has one, a left-right pan) on the way out */
  function out(o) {
    var g = ctx.createGain(); g.gain.value = o.vol == null ? 0.6 : o.vol;
    if (o.pan != null && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); p.connect(ctx.destination); }
    else g.connect(ctx.destination);
    return g;
  }
  /* a species' real call; rate speeds it up and raises it (a chickadee getting alarmed) */
  function call(sp, o) {
    o = o || {};
    if (!ready()) return;
    load(sp).then(function (b) {
      if (!b || !ready()) return;
      var s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = o.rate || 1;
      s.connect(out(o)); s.start();
      if (o.max) s.stop(ctx.currentTime + o.max);
    });
  }
  function whiteNoise() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  /* feathers fluffing up: a short breathy rush that rises in pitch the plumper the bird gets */
  function puff(o) {
    o = o || {};
    if (!ready()) return;
    var t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = out({ vol: 0, pan: o.pan });
    n.buffer = whiteNoise(); f.type = 'bandpass'; f.Q.value = 1.4;
    var base = 500 + 90 * (o.level || 1);
    f.frequency.setValueAtTime(base, t); f.frequency.exponentialRampToValueAtTime(base * 2.6, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((o.vol || 0.35), t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    n.connect(f); f.connect(g); n.start(t); n.stop(t + 0.25);
  }
  /* an eggshell, a seed husk or a gumnut cracking: a few sharp clicks */
  function crack(o) {
    o = o || {};
    if (!ready()) return;
    var t = ctx.currentTime, k = o.clicks || 3;
    for (var i = 0; i < k; i++) {
      var n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = out({ vol: 0, pan: o.pan }), at = t + i * (0.05 + Math.random() * 0.05);
      n.buffer = whiteNoise(); f.type = 'highpass'; f.frequency.value = 1800 + Math.random() * 1500;
      g.gain.setValueAtTime(o.vol || 0.5, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
      n.connect(f); f.connect(g); n.start(at, Math.random() * 0.4); n.stop(at + 0.04);
    }
  }
  /* a small bright pop, for chicks and buttons */
  function pop(o) {
    o = o || {};
    if (!ready()) return;
    var t = ctx.currentTime, s = ctx.createOscillator(), g = out({ vol: 0, pan: o.pan }), f0 = o.freq || 520;
    s.type = 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f0 * 2.2, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    s.connect(g); s.start(t); s.stop(t + 0.13);
  }
  /* once sound is on, the first tap or key press on any later page lets it start */
  function wake() { if (isOn(window.MintBirdSounds.defaultOn)) unlock(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, wake, { capture: true, passive: true }); });

  window.MintBirdSounds = { isOn: isOn, set: set, unlock: unlock, ready: ready, load: load, call: call, puff: puff, crack: crack, pop: pop,
    onChange: function (f) { listeners.push(f); }, credits: ROOT + 'credits.json', defaultOn: false };
})();
