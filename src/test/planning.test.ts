import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from '../types';
import { expandEvents, occursOn } from '../lib/recurrence';
import { dayLoad, matchLabel, matchOffset, scheduleWarnings } from '../lib/planning';
import { addDays, startOfWeek, weekday } from '../lib/dates';

const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({
  id: Math.random().toString(36),
  type: 'club',
  title: 'x',
  date: '2027-01-04',
  time: '17:30',
  duration: 60,
  repeat: { kind: 'none' },
  createdAt: 0,
  ...p,
});

// 2027-01-04 is a Monday; 2027-01-09 is a Saturday.
const match = ev({ id: 'm', type: 'match', title: 'League game', date: '2027-01-09', time: '09:00', repeat: { kind: 'weekly', days: [6] } });
const training = ev({ id: 't', type: 'club', title: 'Training', date: '2027-01-05', repeat: { kind: 'weekly', days: [2, 4] } });

describe('dates', () => {
  it('starts weeks on Monday', () => {
    expect(startOfWeek('2027-01-10')).toBe('2027-01-04'); // Sunday → previous Monday
    expect(startOfWeek('2027-01-04')).toBe('2027-01-04');
    expect(weekday('2027-01-09')).toBe(6);
  });
});

describe('recurrence', () => {
  it('expands weekly events on chosen days', () => {
    const occ = expandEvents([training], '2027-01-04', '2027-01-17');
    expect(occ.map((o) => o.date)).toEqual(['2027-01-05', '2027-01-07', '2027-01-12', '2027-01-14']);
  });
  it('respects until and the start date', () => {
    const e = ev({ date: '2027-01-05', repeat: { kind: 'weekly', days: [2], until: '2027-01-12' } });
    expect(occursOn(e, '2026-12-29')).toBe(false);
    expect(occursOn(e, '2027-01-12')).toBe(true);
    expect(occursOn(e, '2027-01-19')).toBe(false);
  });
  it('applies skipped and moved overrides', () => {
    const e = { ...training, overrides: { '2027-01-05': { status: 'skipped' as const }, '2027-01-07': { status: 'moved' as const } } };
    const occ = expandEvents([e], '2027-01-04', '2027-01-10');
    expect(occ).toHaveLength(1);
    expect(occ[0].status).toBe('skipped');
  });
});

describe('match-aware planning', () => {
  it('labels days around a match', () => {
    expect(matchOffset([match], '2027-01-09')).toBe(0);
    expect(matchOffset([match], '2027-01-08')).toBe(-1);
    expect(matchOffset([match], '2027-01-11')).toBe(2);
    expect(matchOffset([match], '2027-01-06')).toBeUndefined();
    expect(matchLabel(-1)).toBe('Match −1');
    expect(matchLabel(0)).toBe('Match day');
  });
  it('warns about moderate or hard sessions next to a match', () => {
    expect(scheduleWarnings([match], { date: '2027-01-08', type: 'strength' })).toHaveLength(1);
    expect(scheduleWarnings([match], { date: '2027-01-10', type: 'speed' })).toHaveLength(1);
    expect(scheduleWarnings([match], { date: '2027-01-11', type: 'speed', intensity: 'hard' })).toHaveLength(1);
    expect(scheduleWarnings([match], { date: '2027-01-11', type: 'strength', intensity: 'moderate' })).toHaveLength(0);
  });
  it('never warns about easy recovery work', () => {
    expect(scheduleWarnings([match], { date: '2027-01-10', type: 'mobility' })).toEqual([]);
  });
  it('warns about back-to-back strength days', () => {
    const s = ev({ id: 's', type: 'strength', date: '2027-01-04' });
    expect(scheduleWarnings([s], { date: '2027-01-05', type: 'strength' }).join(' ')).toMatch(/48 to 72/);
    expect(scheduleWarnings([s], { date: '2027-01-06', type: 'strength' })).toEqual([]);
    // Moving the same event doesn't warn about itself
    expect(scheduleWarnings([s], { date: '2027-01-05', type: 'strength', excludeId: 's' })).toEqual([]);
  });
  it('warns when the day already has a hard session', () => {
    const hardClub = ev({ type: 'club', intensity: 'hard', date: '2027-01-05' });
    expect(scheduleWarnings([hardClub], { date: '2027-01-05', type: 'strength' }).join(' ')).toMatch(/already a hard/);
  });
  it('adds up day load', () => {
    const occ = expandEvents([match, training], '2027-01-09', addDays('2027-01-09', 0));
    expect(dayLoad(occ)).toBe(3);
  });
});
