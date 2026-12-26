import { db as defaultDb, SEED_VERSION, type TrainingDB } from '../db';

export const BACKUP_APP = 'jaxon-training';
export const BACKUP_FORMAT = 1;

const TABLES = ['exercises', 'workouts', 'events', 'sessions', 'setLogs', 'checkIns', 'pbs', 'settings'] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: typeof BACKUP_APP;
  format: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}

export async function exportBackup(database: TrainingDB = defaultDb): Promise<Backup> {
  const data = {} as Record<TableName, unknown[]>;
  await database.transaction('r', TABLES.map((t) => database.table(t)), async () => {
    for (const t of TABLES) data[t] = await database.table(t).toArray();
  });
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), data };
}

export function parseBackup(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not a backup from this app (it is not valid JSON).');
  }
  const b = parsed as Partial<Backup>;
  if (!b || b.app !== BACKUP_APP || typeof b.format !== 'number' || typeof b.data !== 'object' || !b.data)
    throw new Error('That file is not a backup from this app.');
  if (b.format > BACKUP_FORMAT) throw new Error('This backup comes from a newer version of the app. Update the app first.');
  for (const t of TABLES) if (b.data[t] !== undefined && !Array.isArray(b.data[t])) throw new Error(`The backup's ${t} section is damaged.`);
  return b as Backup;
}

/** Replaces everything on this phone with the backup's contents. */
export async function restoreBackup(backup: Backup, database: TrainingDB = defaultDb): Promise<void> {
  await database.transaction('rw', [...TABLES.map((t) => database.table(t)), database.active, database.meta], async () => {
    for (const t of TABLES) {
      await database.table(t).clear();
      const rows = backup.data[t] ?? [];
      if (rows.length) await database.table(t).bulkPut(rows);
    }
    await database.active.clear();
    await database.meta.put({ key: 'seedVersion', value: SEED_VERSION });
  });
}

/** Save the backup file: the iPhone share sheet (Save to Files) when available, otherwise a download. */
export async function saveBackupFile(backup: Backup): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = `training-backup-${backup.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Training backup' });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
