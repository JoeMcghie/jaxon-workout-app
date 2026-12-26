import { beforeEach, describe, expect, it } from 'vitest';
import { TrainingDB, ensureSeeded, getSettings, saveSettings } from '../db';
import { exportBackup, parseBackup, restoreBackup } from '../lib/backup';
import { finishSession, logSet, startSession } from '../lib/sessions';
import { STARTER_EXERCISES } from '../data/exercises';

let db: TrainingDB;
beforeEach(async () => {
  db = new TrainingDB('test-' + Math.random());
  await ensureSeeded(db);
});

describe('database', () => {
  it('seeds the library, templates and settings once', async () => {
    expect(await db.exercises.count()).toBe(STARTER_EXERCISES.length);
    expect((await db.workouts.toArray()).every((w) => w.isTemplate)).toBe(true);
    expect((await getSettings(db)).onboarded).toBe(false);
    await db.exercises.add({ ...STARTER_EXERCISES[0], id: 'custom-1', isCustom: true });
    await ensureSeeded(db);
    expect(await db.exercises.count()).toBe(STARTER_EXERCISES.length + 1);
  });

  it('runs a session end to end and records a PB', async () => {
    const tpl = (await db.workouts.get('tpl-lower-a'))!;
    const block = tpl.blocks[1];
    const item = block.items[0];
    const sessionId = await startSession(tpl, {}, db);
    expect((await db.active.get('current'))?.sessionId).toBe(sessionId);
    await logSet({ sessionId, exerciseId: item.exerciseId, itemId: item.id, blockId: block.id, setNumber: 1, reps: 10, weight: 12 }, db);
    const { session, newPBs } = await finishSession(sessionId, 6, 'felt good', db);
    expect(session.endedAt).toBeDefined();
    expect(session.load).toBeGreaterThan(0);
    expect(newPBs[0]).toMatchObject({ exerciseId: 'goblet-squat', value: 12 });
    expect(await db.active.get('current')).toBeUndefined();
  });

  it('round-trips a backup', async () => {
    await saveSettings({ athleteName: 'Jax', onboarded: true }, db);
    await db.checkIns.put({ date: '2027-01-04', sleepHours: 8, sleepQuality: 4, soreness: 2, soreAreas: [], energy: 4, mood: 4, at: 1 });
    const backup = await exportBackup(db);
    const text = JSON.stringify(backup);

    const other = new TrainingDB('test-restore-' + Math.random());
    await ensureSeeded(other);
    await restoreBackup(parseBackup(text), other);
    expect((await getSettings(other)).athleteName).toBe('Jax');
    expect(await other.checkIns.count()).toBe(1);
    expect(await other.exercises.count()).toBe(STARTER_EXERCISES.length);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('not json')).toThrow(/not a backup/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/not a backup/);
  });
});
