import type { EnemySpawn } from '../constants';

export type FieldMachine = 'labeler' | 'scraper' | 'thermal' | 'crawler' | 'proxy' | 'skimmer' | 'echo' | 'relay';
export type Patrol = { kind: FieldMachine; x: number; feet: number; span: number };

// Feet sit on the floor (484) or on the top edge of a particular trail shelf.
// Span is how far the machine can move to either side without leaving that surface.
const site = (kind: FieldMachine, x: number, feet: number, span: number): Patrol => ({ kind, x, feet, span });
export const parkPatrols: Record<number, readonly Patrol[]> = {
  22: [
    site('labeler',300,484,20), site('scraper',821,484,93),
    site('labeler',1100,416,18), site('scraper',1468,484,90),
    site('scraper',1674,335,64), site('labeler',2180,333,18),
    site('scraper',2306,484,71), site('labeler',2748,484,20),
    site('scraper',3044,300,58), site('labeler',3454,484,15),
  ],
  23: [
    site('thermal',320,484,13), site('crawler',835,484,45),
    site('thermal',1098,308,14), site('crawler',1474,484,43),
    site('thermal',1874,363,13), site('crawler',2336,484,38),
    site('thermal',2502,302,12), site('crawler',2944,484,43),
    site('thermal',3270,384,12), site('crawler',3786,484,40),
  ],
  24: [
    site('proxy',332,484,12), site('skimmer',846,368,43),
    site('proxy',1144,484,13), site('skimmer',1566,413,45),
    site('proxy',1818,484,12), site('skimmer',2120,338,27),
    site('proxy',2312,484,14), site('skimmer',2828,484,54),
    site('proxy',3140,391,13), site('skimmer',3452,484,48),
  ],
  25: [
    site('echo',321,484,28), site('relay',588,314,13),
    site('echo',986,484,25), site('relay',1476,415,15),
    site('echo',1758,371,28), site('relay',1958,484,13),
    site('echo',2404,301,25), site('relay',2768,484,13),
    site('echo',3030,484,25), site('relay',3414,268,12),
  ],
};

// LevelScene makes the same combat bodies used by papers, stomps and Carol.
// parksMobs supplies the art, movement and attack; the two teaching encounters take one hit.
export function fieldEnemySpawns(level: number): EnemySpawn[] {
  return (parkPatrols[level] ?? []).map(({ x, feet, span }, i) => ({
    type: 'critic', x, y: feet - 19, patrolRange: span, tier: i < 2 || i % 3 === 0 ? 'peach' : 'red',
  }));
}
