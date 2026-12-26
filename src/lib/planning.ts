import type { CalendarEvent, EventType, Intensity, Occurrence } from '../types';
import { addDays, daysBetween } from './dates';
import { DEFAULT_INTENSITY, expandEvents } from './recurrence';

export const INTENSITY_POINTS: Record<Intensity, number> = { easy: 1, moderate: 2, hard: 3 };

/** App sessions (not soccer commitments). */
export const APP_TYPES: EventType[] = ['strength', 'speed', 'mobility'];

/**
 * Where a day sits relative to the nearest match within 2 days:
 * 0 = match day, -1 = the day before, +1 = the day after, and so on.
 * Returns undefined when no match is within 2 days.
 */
export function matchOffset(events: CalendarEvent[], date: string): number | undefined {
  const matches = expandEvents(events, addDays(date, -2), addDays(date, 2)).filter(
    (o) => o.event.type === 'match' && o.status !== 'skipped',
  );
  if (!matches.length) return undefined;
  let best: number | undefined;
  for (const m of matches) {
    const off = daysBetween(m.date, date); // date − match
    if (best === undefined || Math.abs(off) < Math.abs(best) || (Math.abs(off) === Math.abs(best) && off < 0)) best = off;
  }
  return best;
}

export function matchLabel(offset: number | undefined): string | undefined {
  if (offset === undefined) return undefined;
  if (offset === 0) return 'Match day';
  return offset < 0 ? `Match −${-offset}` : `Match +${offset}`;
}

/** Hardness score of a day (sum of intensity points of its non-skipped events). */
export function dayLoad(occurrences: Occurrence[]): number {
  return occurrences
    .filter((o) => o.status !== 'skipped' && o.event.type !== 'rest')
    .reduce((sum, o) => sum + INTENSITY_POINTS[o.intensity], 0);
}

export interface Proposed {
  date: string;
  type: EventType;
  intensity?: Intensity;
  /** Ignore this event id (when moving or editing an existing event). */
  excludeId?: string;
}

/**
 * Safety warnings for putting a session on a day, from the design doc:
 * no hard work at match −1, +1, +2; nothing but easy work on match day;
 * no strength on back-to-back days; don't stack onto a day that's already hard.
 */
export function scheduleWarnings(events: CalendarEvent[], p: Proposed): string[] {
  if (!APP_TYPES.includes(p.type)) return [];
  const intensity = p.intensity ?? DEFAULT_INTENSITY[p.type];
  if (intensity === 'easy') return [];
  const others = events.filter((e) => e.id !== p.excludeId);
  const warnings: string[] = [];

  const off = matchOffset(others, p.date);
  if (off === 0) warnings.push('This is match day. Keep it to an easy warm-up or recovery.');
  else if (off === -1) warnings.push('This is the day before a match. Keep it light so legs are fresh.');
  else if (off === 1) warnings.push('This is the day after a match. Recovery and mobility fit better.');
  else if (off === 2 && intensity === 'hard') warnings.push('This is two days after a match. Hard work fits better from match +3.');

  const sameDay = expandEvents(others, p.date, p.date).filter((o) => o.status !== 'skipped');
  if (off !== 0 && sameDay.some((o) => o.intensity === 'hard'))
    warnings.push('There is already a hard session on this day.');

  if (p.type === 'strength') {
    const near = expandEvents(others, addDays(p.date, -1), addDays(p.date, 1)).filter(
      (o) => o.event.type === 'strength' && o.date !== p.date && o.status !== 'skipped',
    );
    if (near.length) warnings.push('Strength sessions work best 48 to 72 hours apart, and there is one on the next or previous day.');
  }
  return warnings;
}
