import type { CalendarEvent, EventType, Intensity, Occurrence } from '../types';
import { addDays, daysBetween, weekday } from './dates';

export const DEFAULT_INTENSITY: Record<EventType, Intensity> = {
  match: 'hard',
  club: 'moderate',
  strength: 'moderate',
  speed: 'hard',
  mobility: 'easy',
  rest: 'easy',
};

/** Does `event` happen on `date` (ignoring overrides)? */
export function occursOn(event: CalendarEvent, date: string): boolean {
  if (date < event.date) return false;
  if (event.repeat.kind === 'none') return date === event.date;
  if (event.repeat.until && date > event.repeat.until) return false;
  const days = event.repeat.days?.length ? event.repeat.days : [weekday(event.date)];
  return days.includes(weekday(date));
}

/** All occurrences from `start` to `end` inclusive, sorted by date then time. Moved-away dates are left out. */
export function expandEvents(events: CalendarEvent[], start: string, end: string): Occurrence[] {
  const out: Occurrence[] = [];
  const span = daysBetween(start, end);
  for (const event of events) {
    for (let i = 0; i <= span; i++) {
      const date = addDays(start, i);
      if (!occursOn(event, date)) continue;
      const ov = event.overrides?.[date];
      if (ov?.status === 'moved') continue;
      out.push({
        event,
        date,
        status: ov?.status ?? 'planned',
        sessionId: ov?.sessionId,
        intensity: event.intensity ?? DEFAULT_INTENSITY[event.type],
      });
    }
  }
  return out.sort((a, b) => (a.date === b.date ? a.event.time.localeCompare(b.event.time) : a.date.localeCompare(b.date)));
}

export function occurrencesOn(events: CalendarEvent[], date: string): Occurrence[] {
  return expandEvents(events, date, date);
}
