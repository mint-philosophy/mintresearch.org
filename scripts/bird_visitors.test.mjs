import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const birds = new URL('../public/assets/birds/', import.meta.url);
const read = async file => JSON.parse(await readFile(new URL(file, birds), 'utf8'));
const [original, regional, voices, outlines] = await Promise.all(
  ['manifest.json', 'regional.json', 'voices.json', 'outlines.json'].map(read)
);
const ordinary = [...Object.keys(original), ...regional.map(row => row.id)];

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
