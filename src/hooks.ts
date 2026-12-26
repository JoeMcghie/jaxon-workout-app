import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, DEFAULT_SETTINGS } from './db';
import type { Exercise, Settings } from './types';
import { todayKey } from './lib/dates';

export function useSettings(): Settings {
  return useLiveQuery(async () => ({ ...DEFAULT_SETTINGS, ...((await db.settings.get('app')) ?? {}) }), [], DEFAULT_SETTINGS);
}

export function useExerciseMap(): Map<string, Exercise> {
  return useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), [], new Map()) ?? new Map();
}

/** Re-renders when the date changes (e.g. the app is left open overnight). */
export function useToday(): string {
  const [today, setToday] = useState(todayKey());
  useEffect(() => {
    const check = () => setToday(todayKey());
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** Ticks every `ms` while mounted; returns Date.now(). */
export function useNow(ms = 250): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
