// Core records. Weights are always stored in kg; the UI converts for lb users.
// Dates use local "YYYY-MM-DD" keys (see lib/dates.ts) so a session done at 11 pm
// stays on the right day.

export type Category =
  | 'warmup'
  | 'lower'
  | 'upper'
  | 'core'
  | 'plyo'
  | 'speed'
  | 'conditioning'
  | 'mobility'
  | 'ball';

export type Equipment = 'none' | 'bands' | 'dumbbells' | 'barbell' | 'box' | 'cones' | 'ball' | 'bench' | 'bar';

export type Tracking = 'reps' | 'reps_weight' | 'time' | 'distance_time' | 'reps_time';

export type BodyArea =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'groin'
  | 'calves'
  | 'hips'
  | 'core'
  | 'back'
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'ankles'
  | 'full';

export interface Exercise {
  id: string;
  name: string;
  category: Category;
  bodyAreas: BodyArea[];
  equipment: Equipment[];
  tracking: Tracking;
  perSide: boolean;
  difficulty: 1 | 2 | 3;
  easierId?: string;
  harderId?: string;
  cues: string[];
  mistakes: string[];
  mediaUrl?: string;
  defaultRest: number; // seconds
  defaultReps?: number;
  defaultSeconds?: number;
  defaultDistance?: number; // metres
  safetyNote?: string;
  /** Heavy barbell lifts: locked until a parent turns on "Supervised lifts" in Settings. */
  needsSupervision?: boolean;
  isCustom?: boolean;
  notes?: string;
}

export type BlockType = 'straight' | 'superset' | 'circuit' | 'interval' | 'hold';
export type BlockSection = 'warmup' | 'main' | 'cooldown';

export interface WorkoutItem {
  id: string;
  exerciseId: string;
  sets: number;
  targetReps?: number;
  targetSeconds?: number;
  targetWeight?: number; // kg
  targetDistance?: number; // m
  restSeconds: number;
  perSide: boolean;
  notes?: string;
}

export interface WorkoutBlock {
  id: string;
  type: BlockType;
  section: BlockSection;
  /** Superset / circuit / interval: how many times through. Straight and hold blocks use item.sets. */
  rounds: number;
  /** Superset / circuit: rest after each round (seconds). */
  restAfterRound: number;
  items: WorkoutItem[];
}

export type WorkoutType = 'strength' | 'speed' | 'conditioning' | 'mobility' | 'injury_prevention' | 'mixed';
export type Intensity = 'easy' | 'moderate' | 'hard';

export interface Workout {
  id: string;
  name: string;
  type: WorkoutType;
  intensity: Intensity;
  blocks: WorkoutBlock[];
  notes?: string;
  isTemplate: boolean;
  createdBy: 'athlete' | 'parent' | 'coach' | 'app';
  createdAt: number;
  updatedAt: number;
  lastDoneAt?: number;
}

export type EventType = 'match' | 'club' | 'strength' | 'speed' | 'mobility' | 'rest';

export interface Repeat {
  kind: 'none' | 'weekly';
  /** 0 = Sunday … 6 = Saturday (same as Date.getDay()). */
  days?: number[];
  until?: string;
}

export type OccurrenceStatus = 'planned' | 'done' | 'skipped' | 'moved';

export interface CalendarEvent {
  id: string;
  type: EventType;
  title: string;
  date: string; // first (or only) occurrence
  time: string; // "HH:MM"
  duration: number; // minutes
  repeat: Repeat;
  workoutId?: string;
  intensity?: Intensity; // overrides the type's default
  location?: string;
  notes?: string;
  /** Per-date status for this event's occurrences. Missing date = planned. */
  overrides?: Record<string, { status: OccurrenceStatus; sessionId?: string; movedTo?: string }>;
  createdAt: number;
}

/** One concrete occurrence of an event on one day. */
export interface Occurrence {
  event: CalendarEvent;
  date: string;
  status: OccurrenceStatus;
  sessionId?: string;
  intensity: Intensity;
}

export interface Session {
  id: string;
  workoutId?: string;
  workoutName: string;
  workoutSnapshot: Workout;
  eventId?: string;
  occurrenceDate?: string;
  date: string;
  startedAt: number;
  endedAt?: number;
  rpe?: number; // 1–10
  load?: number; // rpe × minutes
  note?: string;
}

export type PainArea = 'knee' | 'ankle' | 'hamstring' | 'groin' | 'hip' | 'back' | 'shoulder' | 'calf' | 'foot' | 'other';

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  itemId: string;
  blockId: string;
  setNumber: number;
  side?: 'L' | 'R';
  reps?: number;
  weight?: number; // kg
  seconds?: number;
  distance?: number; // m
  rir?: number; // reps in reserve 0–4
  isWarmup?: boolean;
  pain?: PainArea;
  note?: string;
  at: number;
}

export interface CheckIn {
  date: string; // primary key, one per day
  sleepHours: number;
  sleepQuality: number; // 1–5
  soreness: number; // 1 (none) – 5 (very sore)
  soreAreas: BodyArea[];
  energy: number; // 1–5
  mood: number; // 1–5
  at: number;
}

export type PBMeasure = 'max_weight' | 'max_reps' | 'longest_hold' | 'best_time' | 'max_reps_in_time';

export interface PersonalBest {
  id: string; // `${exerciseId}:${measure}`
  exerciseId: string;
  measure: PBMeasure;
  value: number;
  date: string;
  setLogId: string;
  sessionId: string;
}

export type AlarmSound = 'whistle' | 'beep' | 'bell' | 'buzzer' | 'chime';
export type CountdownBeeps = 'off' | 'last3' | 'last10and3';

export interface Settings {
  id: 'app';
  onboarded: boolean;
  athleteName: string;
  birthYear?: number;
  position?: string;
  dominantFoot?: 'left' | 'right' | 'both';
  units: 'kg' | 'lb';
  level: 'beginner' | 'intermediate';
  supervisor?: string;
  supervisedLifts: boolean;
  growthPhase: boolean;
  techniqueFirst: boolean;
  weightStep: number; // kg
  alarmSound: AlarmSound;
  countdownBeeps: CountdownBeeps;
  voiceCues: boolean;
  keepAwake: boolean;
  autoStartRest: boolean;
  askEffort: boolean;
  /** iPhone: 'mix' plays with music but the silent switch mutes it; 'override' plays on silent but may pause music. */
  soundMode: 'mix' | 'override';
  weeklyStrengthGoal: number;
  weeklyWarmupGoal: number;
  favourites: string[];
  lastBackupAt?: number;
}

export interface Rest {
  startedAt: number;
  endsAt: number;
  total: number;
  label: string;
}

/** The session in progress. Saved after every tap so a reload or a locked phone loses nothing. */
export interface ActiveSession {
  id: 'current';
  sessionId: string;
  blockIndex: number;
  rest?: Rest;
  /** Items ended early with the pain button. */
  stoppedItems: string[];
}
