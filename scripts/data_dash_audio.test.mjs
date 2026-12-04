import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  stdin: {
    contents: "export * from './campaignScore'; export * from './synth'; export { menuTrack } from './tracks/menu'; export { closingTrack } from './tracks/credits'; export { AudioEngine } from '../systems/AudioEngine';",
    resolveDir: fileURLToPath(new URL('../src/game/audio/', import.meta.url)),
  },
  bundle: true, write: false, format: 'esm', target: 'es2022',
});
const { getCourseScore, getRunScore, compileScore, menuTrack, closingTrack, AudioEngine } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

function hook(part) {
  const base = part.find(note => note.freq > 0).freq;
  let beat = 0;
  const phrase = [];
  for (const note of part) {
    if (beat >= 16 - 1e-6) break;
    phrase.push([note.freq > 0 ? Math.round(12 * Math.log2(note.freq / base)) : 'rest',
      Math.round(note.duration * 1000)]);
    beat += note.duration;
  }
  return JSON.stringify(phrase);
}

test('opening, closing and course hooks have distinct melodies and rhythms', () => {
  const fields = Array.from({length:33}, (_, i) => getCourseScore(i+1));
  fields.push(...['chase','parkour','crest'].map(getRunScore));
  assert.equal(new Set(fields.map(track => hook(track.notes[0]))).size, fields.length);
  const bosses = Array.from({length:33}, (_, i) => getCourseScore(i+1,'boss'));
  assert.equal(new Set(bosses.map(track => hook(track.notes[0]))).size, bosses.length);
  assert.notEqual(hook(menuTrack.notes[0]), hook(closingTrack.notes[0]));
  assert.ok([menuTrack, closingTrack].every(track => compileScore(track).length >= 25));
});

test('all campaign arrangements share one downbeat across every voice and have a finite cadence', () => {
  const sections = ['field', 'boss', 'finish'];
  const scores = Array.from({ length: 33 }, (_, i) => sections.map(section => getCourseScore(i + 1, section))).flat();
  scores.push(...['chase', 'parkour', 'crest', 'finish'].map(getRunScore));
  scores.push(menuTrack, closingTrack);
  for (const score of scores) {
    const lengths = score.notes.map(part => part.reduce((total, n) => total + n.duration, 0));
    assert.ok(lengths.every(beats => Math.abs(beats - lengths[0]) < .00001));
    const parts = score.notes.map(part => part.filter(n => n.freq > 0));
    assert.ok(parts.length >= 5 && parts.every(part => part.length));
    const { events, length } = compileScore(score);
    assert.ok(events.every(e => e.length > 0 && e.time < length && Number.isFinite(e.note.freq)));
    assert.ok(score.loop !== false ? lengths[0] >= 12 : length > 0 && length < 2);
  }
});

test('a rest advances the clock, zero-volume notes are silent and the longest voice sets the loop', () => {
  const { events, length } = compileScore({ bpm: 120, notes: [
    [{ freq: 220, duration: 1, gate: .5 }, { freq: 0, duration: 1 }],
    [{ freq: 330, duration: 3, volume: 0 }, { freq: 440, duration: 1 }],
  ] });
  assert.equal(length, 2);
  assert.deepEqual(events.map(e => [e.channel, e.time, e.note.freq]), [[0, 0, 220], [1, 1.5, 440]]);
  assert.equal(events[0].length, .25);
});

test('the transport loops both voices together, pauses at its beat and cancels its one timer at shutdown', t => {
  const starts = [];
  const timers = new Map();
  let timerId = 0;
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = () => ({ gain: param(), connect() {}, disconnect() {} });
  let ctx;
  class Context {
    constructor() { ctx = this; }
    currentTime = 0; state = 'running'; sampleRate = 22050; destination = node();
    addEventListener() {}
    createGain() { return node(); }
    createPeriodicWave() { return {}; }
    createBuffer(_channels, length, rate) {
      return { duration: length / rate, getChannelData: () => new Float32Array(length) };
    }
    createOscillator() {
      return { ...node(), frequency: param(), setPeriodicWave() {}, stop() {},
        start(when) { starts.push([this.frequency.value, when]); } };
    }
  }
  const originals = Object.fromEntries(['window','document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    AudioContext: Context, setInterval(fn) { timers.set(++timerId, fn); return timerId; }, clearInterval(id) { timers.delete(id); },
  } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false, addEventListener() {} } });
  t.after(() => {
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const stepTo = end => {
    while (ctx.currentTime < end - .0001) {
      ctx.currentTime = Math.min(end, ctx.currentTime + .031);
      for (const fn of timers.values()) fn();
    }
  };
  const engine = new AudioEngine();
  engine.playTrack({ bpm: 120, notes: [
    [{ freq: 220, duration: 1 }], [{ freq: 0, duration: 3 }, { freq: 440, duration: 1 }],
  ] });
  assert.equal(timers.size, 1);
  stepTo(2.1);
  assert.deepEqual(starts.map(([freq, time]) => [freq, Math.round(time * 1000)]), [[220, 18], [440, 1518], [220, 2018]]);
  engine.pauseTrack();
  assert.equal(timers.size, 0);
  stepTo(4.1);
  engine.resumeTrack();
  stepTo(5.7);
  assert.equal(starts.at(-1)[0], 440);
  assert.ok(Math.abs(starts.at(-1)[1] - 5.536) < .002);
  engine.stopAll();
  assert.equal(timers.size, 0);

  // A delayed browser frame can cross the end of a fanfare before the next pump.
  const closing = { bpm: 120, notes: [[{ freq: 660, duration: 4 }]] };
  engine.playTrack({ bpm: 120, loop:false, notes: [[{ freq: 330, duration: 1 }]] }, { followWith: closing });
  ctx.currentTime += .65;
  for (const fn of timers.values()) fn();
  assert.deepEqual(starts.at(-1), [660, ctx.currentTime]);
  assert.equal(timers.size, 1);
  engine.stopAll();
  assert.equal(timers.size, 0);
});
