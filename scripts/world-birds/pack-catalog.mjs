// Pack authored entries into the existing site catalogues. Omit arguments to rebuild all three.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { worldBirds } from './catalog.mjs';

const root = new URL('../../public/assets/birds/', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name + '.json', root), 'utf8'));
const names = ['regional', 'field-notes', 'voices'];
const selected = process.argv.length > 2 ? process.argv.slice(2) : names;
for (const name of selected) assert.ok(names.includes(name), 'Unknown catalogue ' + name);
const ids = new Set(worldBirds.map(bird => bird.id));
assert.equal(ids.size, worldBirds.length, 'Duplicate new bird ID');
const namesOld = await read('regional');
const legacy = namesOld.filter(b => !ids.has(b.id));
const oldSpecies = new Set(legacy.map(b => b.scientific));
const packs = {};
for (const b of worldBirds) {
  assert.ok(!oldSpecies.has(b.scientific), b.scientific + ' already has a visitor');
  assert.ok(!namesOld.some(old => old.id === b.id && old.region !== 'World'), b.id + ' would replace a regional bird');
  assert.ok(b.name && b.scientific && b.nativeRegion && b.habitat && b.place && b.song && b.snack, 'Incomplete entry ' + b.id);
  assert.ok(b.poses.length >= 3 && new Set(b.poses.map(p => p.id)).size === b.poses.length, 'Incomplete poses ' + b.id);
}
if (selected.includes('regional')) {
  packs.regional = [...legacy, ...worldBirds.map(b => ({
    id:b.id, name:b.name, scientific:b.scientific, region:b.region, nativeRegion:b.nativeRegion,
    weight:b.weight, height:b.height, ...(b.movement ? {movement:b.movement} : {}),
    fact:b.facts[1].text, song:b.song, snack:b.snack, poses:b.poses.map(({id,label})=>({id,label})),
  }))];
}
if (selected.includes('field-notes')) {
  const notes = await read('field-notes');
  const plateCredits = new Map(Object.values(notes).filter(x => x.artCredit).map(x => [x.habitat,x.artCredit]));
  for (const b of worldBirds) {
    assert.ok(b.facts.length === 3 && b.facts.every(f => f.text && f.motif), 'Missing facts for ' + b.id);
    const artCredit = plateCredits.get(b.habitat) || {
      label:'Original habitat illustration for the MINT Aviary.',
      url:'https://mintresearch.org/assets/birds/habitats/' + b.habitat + '.webp',
    };
    notes[b.id] = {habitat:b.habitat,place:b.place,facts:b.facts,source:b.source,...(b.sources.length?{sources:b.sources}:{}),artCredit};
  }
  packs['field-notes'] = notes;
}
if (selected.includes('voices')) {
  const voices = await read('voices');
  const scenes = ['hello','plump','trust','food','egg','trick','aside','cross','retort','boast'];
  const seen = new Set(Object.entries(voices).filter(([id])=>!ids.has(id)).flatMap(([,lines])=>Object.values(lines)));
  for (const b of worldBirds) {
    assert.deepEqual(Object.keys(b.voices), scenes, 'Missing dialogue for ' + b.id);
    for (const line of Object.values(b.voices)) {
      assert.ok(line.length > 2 && !seen.has(line), b.id + ' repeats a line: ' + line);
      seen.add(line);
    }
    voices[b.id] = b.voices;
  }
  packs.voices = voices;
}
for (const [name,value] of Object.entries(packs)) {
  await writeFile(new URL(name + '.json', root), JSON.stringify(value, null, name === 'regional' ? 1 : 2) + '\n');
}
console.log('Packed ' + worldBirds.length + ' world birds into ' + selected.join(', ') + '.');
