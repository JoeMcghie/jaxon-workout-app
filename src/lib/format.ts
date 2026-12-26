import type { Settings } from '../types';

const KG_PER_LB = 0.45359237;

export function toDisplayWeight(kg: number, units: Settings['units']): number {
  const v = units === 'kg' ? kg : kg / KG_PER_LB;
  return Math.round(v * 10) / 10;
}

export function fromDisplayWeight(value: number, units: Settings['units']): number {
  return units === 'kg' ? value : value * KG_PER_LB;
}

export function formatWeight(kg: number | undefined, units: Settings['units']): string {
  if (kg == null) return '';
  return `${toDisplayWeight(kg, units)} ${units}`;
}

/** 75 → "1:15", 30 → "0:30" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** 90 → "90 s", 120 → "2 min", 150 → "2 min 30 s" */
export function formatDuration(seconds: number): string {
  if (seconds < 90 && seconds % 60 !== 0) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

export function plural(n: number, word: string, many = word + 's'): string {
  return `${n} ${n === 1 ? word : many}`;
}
