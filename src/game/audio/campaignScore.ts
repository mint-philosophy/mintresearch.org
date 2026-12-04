import type { TrackData } from './synth';
import { scoreTune, type CourseSection, type Tune } from './arrangement';
import { courseTunes, runTunes } from './courseTunes';

const cache = new Map<string,TrackData>();

function score(key: string, tune: Tune, section: CourseSection): TrackData {
  const existing = cache.get(key);
  if (existing) return existing;
  const track = scoreTune(tune, section);
  cache.set(key, track);
  return track;
}

export function getCourseScore(level: number, section: CourseSection = 'field'): TrackData {
  return score(level + '-' + section, courseTunes[level] ?? courseTunes[1], section);
}

export function getRunScore(section: keyof typeof runTunes | 'finish'): TrackData {
  return section === 'finish'
    ? score('run-finish',runTunes.crest,'finish')
    : score('run-' + section,runTunes[section],'field');
}
