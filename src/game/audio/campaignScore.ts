import type { TrackData } from './synth';
import { arrangeClassic, scoreTune, type CourseSection, type GrooveName } from './arrangement';
import { parkAndCityTunes, runTunes } from './courseTunes';
import { level1Track } from './tracks/level1';
import { level2Track } from './tracks/level2';
import { level3Track } from './tracks/level3';
import { level4Track } from './tracks/level4';
import { level5Track } from './tracks/level5';
import { level6Track } from './tracks/level6';
import { level7Track } from './tracks/level7';
import { level8Track } from './tracks/level8';
import { level9Track } from './tracks/level9';
import { level10Track } from './tracks/level10';
import {
  level11Track, level12Track, level13Track, level14Track, level15Track, level16Track,
  level17Track, level18Track, level19Track, level20Track, level21Track,
} from './tracks/lateCampaign';
import { bossTrack } from './tracks/boss';

const classics = [
  level1Track, level2Track, level3Track, level4Track, level5Track, level6Track, level7Track,
  level8Track, level9Track, level10Track, level11Track, level12Track, level13Track, level14Track,
  level15Track, level16Track, level17Track, level18Track, level19Track, level20Track, level21Track,
];
const grooves: GrooveName[] = [
  'backbeat', 'stride', 'crooked', 'undertow', 'water', 'drive', 'backbeat',
  'water', 'swing', 'machine', 'machine', 'drive', 'stride', 'crooked',
  'undertow', 'backbeat', 'water', 'drive', 'swing', 'machine', 'crooked',
];
const cache = new Map<string, TrackData>();

export function getCourseScore(level: number, section: CourseSection = 'field'): TrackData {
  const key = level + '-' + section;
  const existing = cache.get(key);
  if (existing) return existing;
  const tune = parkAndCityTunes[level];
  const score = tune ? scoreTune(tune, section) :
    arrangeClassic(section === 'boss' ? bossTrack : (classics[level - 1] ?? level1Track), grooves[level - 1] ?? 'drive', section);
  cache.set(key, score);
  return score;
}

export function getRunScore(section: keyof typeof runTunes | 'finish'): TrackData {
  const key = 'run-' + section;
  const existing = cache.get(key);
  if (existing) return existing;
  const score = section === 'finish' ? scoreTune(runTunes.crest, 'finish') : scoreTune(runTunes[section], 'field');
  cache.set(key, score);
  return score;
}
