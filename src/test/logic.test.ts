import { describe, expect, it } from 'vitest';
import type { CheckIn, Exercise, SetLog, WorkoutItem } from '../types';
import { readiness, shortSleepNights } from '../lib/readiness';
import { suggestNext } from '../lib/progression';
import { findNewPBs } from '../lib/pb';
import { estimateMinutes } from '../lib/duration';
import { STARTER_EXERCISES } from '../data/exercises';
import { TEMPLATES } from '../data/templates';

const exMap = new Map(STARTER_EXERCISES.map((e) => [e.id, e]));
const goblet = exMap.get('goblet-squat') as Exercise;
const plank = exMap.get('plank') as Exercise;
const item: WorkoutItem = { id: 'i', exerciseId: 'goblet-squat', sets: 3, targetReps: 10, restSeconds: 90, perSide: false };
const DAY = 86_400_000;

function sessionLogs(sessionId: string, at: number, weight: number, reps: number[], extra: Partial<SetLog> = {}): SetLog[] {
  return reps.map((r, i) => ({
    id: `${sessionId}-${i}`, sessionId, exerciseId: 'goblet-squat', itemId: 'i', blockId: 'b', setNumber: i + 1,
    reps: r, weight, at: at + i, ...extra,
  }));
}

const check = (p: Partial<CheckIn>): CheckIn => ({ date: '2027-01-04', sleepHours: 9, sleepQuality: 4, soreness: 1, soreAreas: [], energy: 4, mood: 4, at: 0, ...p });

describe('readiness', () => {
  it('is green when rested', () => expect(readiness(check({})).level).toBe('green'));
  it('is amber with short sleep', () => expect(readiness(check({ sleepHours: 6.5 })).level).toBe('amber'));
  it('is red when tired and sore', () => {
    const r = readiness(check({ sleepHours: 6, soreness: 4, soreAreas: ['hamstrings'] }));
    expect(r.level).toBe('red');
    expect(r.advice).toMatch(/hamstrings/);
  });
  it('counts short-sleep nights in the last week', () => {
    const list = ['2027-01-01', '2027-01-02', '2027-01-03', '2026-12-20'].map((d) => check({ date: d, sleepHours: 7 }));
    expect(shortSleepNights(list, '2027-01-04')).toBe(3);
  });
});

describe('smart pre-fill', () => {
  const settings = { weightStep: 1, growthPhase: false };
  const now = 100 * DAY;
  it('suggests a small increase after two full sessions at the same weight', () => {
    const h = [...sessionLogs('a', now - 10 * DAY, 16, [10, 10, 10]), ...sessionLogs('b', now - 6 * DAY, 16, [10, 10, 10])];
    const s = suggestNext(goblet, item, h, settings, now);
    expect(s.kind).toBe('increase');
    expect(s.weight).toBe(17); // 5% of 16 = 0.8 → smallest step 1 kg
  });
  it('never jumps more than 5%', () => {
    const h = [...sessionLogs('a', now - 10 * DAY, 60, [10, 10, 10]), ...sessionLogs('b', now - 6 * DAY, 60, [10, 10, 10])];
    expect(suggestNext(goblet, item, h, settings, now).weight).toBe(63);
  });
  it('holds after missed reps', () => {
    const h = [...sessionLogs('a', now - 10 * DAY, 16, [10, 10, 10]), ...sessionLogs('b', now - 6 * DAY, 16, [10, 9, 8])];
    expect(suggestNext(goblet, item, h, settings, now)).toMatchObject({ kind: 'hold', weight: 16 });
  });
  it('drops back after pain', () => {
    const h = [...sessionLogs('a', now - 10 * DAY, 20, [10, 10, 10]), ...sessionLogs('b', now - 6 * DAY, 20, [10], { pain: 'knee' })];
    expect(suggestNext(goblet, item, h, settings, now)).toMatchObject({ kind: 'dropback', weight: 18 });
  });
  it('allows only one increase per week', () => {
    const h = [
      ...sessionLogs('a', now - 9 * DAY, 15, [10, 10, 10]),
      ...sessionLogs('b', now - 5 * DAY, 16, [10, 10, 10]),
      ...sessionLogs('c', now - 2 * DAY, 16, [10, 10, 10]),
    ];
    expect(suggestNext(goblet, item, h, settings, now).kind).toBe('hold');
  });
  it('holds steady in growth phase', () => {
    const h = [...sessionLogs('a', now - 10 * DAY, 16, [10, 10, 10]), ...sessionLogs('b', now - 6 * DAY, 16, [10, 10, 10])];
    expect(suggestNext(goblet, item, h, { weightStep: 1, growthPhase: true }, now).kind).toBe('hold');
  });
});

describe('personal bests', () => {
  it('finds new weight and hold PBs and ignores warm-up sets', () => {
    const logs: SetLog[] = [
      ...sessionLogs('s', 0, 18, [10, 8]),
      { id: 'w', sessionId: 's', exerciseId: 'goblet-squat', itemId: 'i', blockId: 'b', setNumber: 0, reps: 5, weight: 30, isWarmup: true, at: 0 },
      { id: 'p', sessionId: 's', exerciseId: 'plank', itemId: 'j', blockId: 'b', setNumber: 1, seconds: 45, at: 0 },
    ];
    const existing = new Map([[`goblet-squat:max_weight`, { id: 'goblet-squat:max_weight', exerciseId: 'goblet-squat', measure: 'max_weight' as const, value: 16, date: 'x', setLogId: 'x', sessionId: 'x' }]]);
    const pbs = findNewPBs(logs, exMap, existing, '2027-01-04');
    expect(pbs.map((p) => [p.id, p.value]).sort()).toEqual([['goblet-squat:max_weight', 18], ['plank:longest_hold', 45]]);
    expect(plank.tracking).toBe('time');
  });
  it('treats lower as better for sprint times', () => {
    const mk = (id: string, seconds: number): SetLog => ({ id, sessionId: 's', exerciseId: 'sprint-30', itemId: 'i', blockId: 'b', setNumber: 1, seconds, distance: 30, at: 0 });
    const pbs = findNewPBs([mk('a', 4.8), mk('b', 4.6)], exMap, new Map(), 'd');
    expect(pbs).toHaveLength(1);
    expect(pbs[0].value).toBe(4.6);
  });
});

describe('estimated duration', () => {
  it('gives sensible minutes for every template', () => {
    for (const t of TEMPLATES) {
      const m = estimateMinutes(t, exMap);
      expect(m, t.name).toBeGreaterThan(5);
      expect(m, t.name).toBeLessThan(75);
    }
  });
});
