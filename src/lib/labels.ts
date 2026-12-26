import type { BlockType, EventType, Intensity, PainArea, WorkoutType } from '../types';

export const EVENT_LABELS: Record<EventType, string> = {
  match: 'Match',
  club: 'Club training',
  strength: 'Strength',
  speed: 'Speed and agility',
  mobility: 'Mobility and recovery',
  rest: 'Rest',
};

export const EVENT_COLOR: Record<EventType, string> = {
  match: 'var(--c-match)',
  club: 'var(--c-club)',
  strength: 'var(--c-strength)',
  speed: 'var(--c-speed)',
  mobility: 'var(--c-mobility)',
  rest: 'var(--c-rest)',
};

export const INTENSITY_LABELS: Record<Intensity, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' };

export const WORKOUT_TYPE_LABELS: Record<WorkoutType, string> = {
  strength: 'Strength',
  speed: 'Speed and power',
  conditioning: 'Conditioning',
  mobility: 'Mobility',
  injury_prevention: 'Injury prevention',
  mixed: 'Mixed',
};

/** Which calendar colour a workout gets when scheduled. */
export const WORKOUT_TO_EVENT: Record<WorkoutType, EventType> = {
  strength: 'strength',
  speed: 'speed',
  conditioning: 'speed',
  mobility: 'mobility',
  injury_prevention: 'mobility',
  mixed: 'strength',
};

export const BLOCK_LABELS: Record<BlockType, string> = {
  straight: 'Straight sets',
  superset: 'Superset',
  circuit: 'Circuit',
  interval: 'Intervals',
  hold: 'Timed holds',
};

export const PAIN_LABELS: Record<PainArea, string> = {
  knee: 'Knee',
  ankle: 'Ankle',
  hamstring: 'Hamstring',
  groin: 'Groin',
  hip: 'Hip',
  back: 'Back',
  shoulder: 'Shoulder',
  calf: 'Calf',
  foot: 'Foot or heel',
  other: 'Somewhere else',
};
