import type { BodyArea, CheckIn } from '../types';
import { BODY_AREA_LABELS } from '../data/exercises';
import { addDays } from './dates';

export type Readiness = 'green' | 'amber' | 'red';

export interface ReadinessResult {
  level: Readiness;
  score: number; // 0 = fresh; higher = more tired
  title: string;
  advice: string;
}

export function readiness(c: CheckIn): ReadinessResult {
  let score = 0;
  if (c.sleepHours < 7) score += 2;
  else if (c.sleepHours < 8) score += 1;
  if (c.sleepQuality <= 2) score += 1;
  if (c.soreness >= 4) score += 2;
  else if (c.soreness === 3) score += 1;
  if (c.energy <= 2) score += 2;
  if (c.mood <= 2) score += 1;

  const sore = soreNote(c.soreAreas, c.soreness);
  if (score >= 4)
    return {
      level: 'red',
      score,
      title: 'Red: take it easy today',
      advice: `Rest, or do recovery and mobility only.${sore} Tell a parent or coach if you feel unwell.`,
    };
  if (score >= 2)
    return {
      level: 'amber',
      score,
      title: 'Amber: go a bit lighter',
      advice: `Swap sprints and jumps for mobility, or drop a set from each exercise.${sore}`,
    };
  return { level: 'green', score, title: 'Green: good to go', advice: `Train as planned.${sore}` };
}

function soreNote(areas: BodyArea[], soreness: number): string {
  if (soreness < 3 || !areas.length) return '';
  const names = areas.map((a) => BODY_AREA_LABELS[a].toLowerCase()).join(', ');
  return ` Go easy on exercises for your ${names}.`;
}

/** Nights under 8 hours among check-ins in the 7 days ending `today`. */
export function shortSleepNights(checkIns: CheckIn[], today: string): number {
  const from = addDays(today, -6);
  return checkIns.filter((c) => c.date >= from && c.date <= today && c.sleepHours < 8).length;
}
