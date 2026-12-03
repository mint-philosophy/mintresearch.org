import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chickGait } from '../public/assets/birds/chick-motion.js';

const birds = new URL('../public/assets/birds/', import.meta.url);
const read = async file => JSON.parse(await readFile(new URL(file, birds), 'utf8'));
const [original, regional, voices, outlines] = await Promise.all(
  ['manifest.json', 'regional.json', 'voices.json', 'outlines.json'].map(read)
);
const ordinary = [...Object.keys(original), ...regional.map(row => row.id)];

test('chicks have repeatable, distinct footfalls and settle flat at the end of a walk', () => {
  const signatures = new Set();
  for (const id of ordinary) {
    const gait = chickGait(id);
    const steps = Array.from({ length: 61 }, (_, i) => gait(i / 60, 4200));
    assert.deepEqual(steps[0], { travel: 0, tilt: 0, lift: 0 }, id);
    assert.deepEqual(steps.at(-1), { travel: 1, tilt: 0, lift: 0 }, id);
    assert.deepEqual(steps[30], chickGait(id)(0.5, 4200), id);
    assert.ok(steps.some(step => step.lift > 0.005), id);
    assert.ok(steps.every((step, i) => !i || step.travel >= steps[i - 1].travel), id);
    signatures.add(JSON.stringify(steps));
  }
  assert.equal(signatures.size, ordinary.length);
});

test('every bird and its rainbow variant has distinct lines for the playable situations', () => {
  assert.deepEqual(Object.keys(voices).sort(), [...ordinary, 'rainbow'].sort());
  const fields = ['hello', 'plump', 'trust', 'food', 'egg', 'trick', 'aside', 'cross', 'retort', 'boast'].sort();
  const seen = new Set();
  for (const [id, record] of Object.entries(voices)) {
    assert.deepEqual(Object.keys(record).sort(), fields, id);
    for (const value of Object.values(record)) {
      const line = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      assert.ok(line && !seen.has(line), id + ' repeats a line: ' + value);
      seen.add(line);
    }
  }
});

test('the outline sheet has one anonymous contour for every ordinary bird', () => {
  const tokens = ordinary.map(id => Array.from(id).reduce((h, c) =>
    Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0);
  const shapes = outlines.flat();
  assert.deepEqual(shapes.map(row => row.key).sort(), tokens.sort());
  for (const row of shapes) {
    assert.match(row.outline, /^\d+,\d+( \d+,\d+){3,}$/);
    assert.equal(row.name, undefined);
    assert.equal(row.id, undefined);
  }
});
