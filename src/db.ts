import Dexie, { type EntityTable } from 'dexie';
import type {
  ActiveSession,
  CalendarEvent,
  CheckIn,
  Exercise,
  PersonalBest,
  Session,
  SetLog,
  Settings,
  Workout,
} from './types';
import { STARTER_EXERCISES } from './data/exercises';
import { TEMPLATES } from './data/templates';

/** Bump when data/exercises.ts or data/templates.ts change, so phones pick up new built-ins. */
export const SEED_VERSION = 1;

export class TrainingDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  events!: EntityTable<CalendarEvent, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  setLogs!: EntityTable<SetLog, 'id'>;
  checkIns!: EntityTable<CheckIn, 'date'>;
  pbs!: EntityTable<PersonalBest, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  active!: EntityTable<ActiveSession, 'id'>;
  meta!: EntityTable<{ key: string; value: unknown }, 'key'>;

  constructor(name = 'jaxon-training') {
    // The preview build can swap in an in-memory IndexedDB where the browser blocks storage.
    super(name, (globalThis as { __IDB_DEPS__?: ConstructorParameters<typeof Dexie>[1] }).__IDB_DEPS__);
    this.version(1).stores({
      exercises: 'id, category',
      workouts: 'id, updatedAt',
      events: 'id, date',
      sessions: 'id, date, workoutId, eventId, startedAt',
      setLogs: 'id, sessionId, exerciseId, at',
      checkIns: 'date',
      pbs: 'id, exerciseId',
      settings: 'id',
      active: 'id',
      meta: 'key',
    });
  }
}

export const db = new TrainingDB();

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  onboarded: false,
  athleteName: 'Jaxon',
  units: 'kg',
  level: 'beginner',
  supervisedLifts: false,
  growthPhase: false,
  techniqueFirst: true,
  weightStep: 1,
  alarmSound: 'whistle',
  countdownBeeps: 'last10and3',
  voiceCues: false,
  keepAwake: true,
  autoStartRest: true,
  askEffort: false,
  soundMode: 'mix',
  weeklyStrengthGoal: 2,
  weeklyWarmupGoal: 2,
  favourites: [],
};

/** Adds the starter library and templates on first run, and new built-ins after an update. */
export async function ensureSeeded(database: TrainingDB = db): Promise<void> {
  await database.transaction('rw', [database.exercises, database.workouts, database.settings, database.meta], async () => {
    const seeded = (await database.meta.get('seedVersion'))?.value as number | undefined;
    if (seeded === SEED_VERSION) return;
    // Built-ins are replaced; anything Jaxon made (custom exercises, his own workouts) is kept.
    await database.exercises.bulkPut(STARTER_EXERCISES);
    const now = Date.now();
    await database.workouts.bulkPut(TEMPLATES.map((t) => ({ ...t, createdAt: now, updatedAt: now })));
    if (!(await database.settings.get('app'))) await database.settings.put(DEFAULT_SETTINGS);
    await database.meta.put({ key: 'seedVersion', value: SEED_VERSION });
  });
}

export async function getSettings(database: TrainingDB = db): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await database.settings.get('app')) ?? {}) };
}

export async function saveSettings(patch: Partial<Settings>, database: TrainingDB = db): Promise<void> {
  const current = await getSettings(database);
  await database.settings.put({ ...current, ...patch, id: 'app' });
}
