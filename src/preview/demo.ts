// Sample data for the preview build, so every screen has something to show.
import { db, ensureSeeded, getSettings, saveSettings } from '../db';
import type { SetLog } from '../types';
import { addDays, startOfWeek, todayKey, fromKey } from '../lib/dates';
import { uid } from '../lib/id';
import { rebuildPBs } from '../lib/sessions';

export async function seedDemo(): Promise<void> {
  await ensureSeeded();
  if ((await getSettings()).onboarded) return;
  const today = todayKey();
  const mon = startOfWeek(today);
  const now = Date.now();
  await saveSettings({ onboarded: true, athleteName: 'Jaxon', birthYear: 2011, position: 'Winger', level: 'beginner', supervisor: 'Dad', techniqueFirst: false });

  await db.events.bulkAdd([
    { id: 'demo-club', type: 'club', title: 'Club training', date: addDays(mon, -14 + 1), time: '17:30', duration: 90, repeat: { kind: 'weekly', days: [2, 4] }, createdAt: now },
    { id: 'demo-match', type: 'match', title: 'League game', date: addDays(mon, -14 + 5), time: '09:00', duration: 90, repeat: { kind: 'weekly', days: [6] }, createdAt: now },
    { id: 'demo-lower', type: 'strength', title: 'Lower body strength A', date: addDays(mon, -14), time: '16:00', duration: 45, repeat: { kind: 'weekly', days: [1] }, workoutId: 'tpl-lower-a', intensity: 'moderate', createdAt: now },
    { id: 'demo-warmup', type: 'mobility', title: 'Injury prevention warm-up', date: addDays(mon, -14 + 2), time: '17:10', duration: 15, repeat: { kind: 'weekly', days: [3] }, workoutId: 'tpl-injury-prevention', intensity: 'easy', createdAt: now },
    { id: 'demo-recovery', type: 'mobility', title: 'Recovery and mobility', date: addDays(mon, -14 + 6), time: '10:00', duration: 20, repeat: { kind: 'weekly', days: [0] }, workoutId: 'tpl-recovery', intensity: 'easy', createdAt: now },
  ]);

  // Three past lower-body sessions with steady progress.
  const tpl = (await db.workouts.get('tpl-lower-a'))!;
  const plan: [number, number, number][] = [[-15, 10, 10], [-8, 12, 10], [-1, 12, 12]]; // [day offset from Monday, goblet kg, rdl kg]
  for (const [off, goblet, rdl] of plan) {
    const date = addDays(mon, off);
    if (date >= today) continue;
    const start = fromKey(date).getTime() + 16 * 3600_000;
    const sid = uid('s');
    await db.sessions.add({ id: sid, workoutName: tpl.name, workoutSnapshot: tpl, eventId: 'demo-lower', occurrenceDate: date, date, startedAt: start, endedAt: start + 42 * 60_000, rpe: 6, load: 252 });
    const logs: SetLog[] = [];
    const add = (exerciseId: string, n: number, p: Partial<SetLog>) =>
      logs.push({ id: uid('l'), sessionId: sid, exerciseId, itemId: 'x', blockId: 'x', setNumber: n, at: start + logs.length * 60_000, ...p });
    for (let n = 1; n <= 3; n++) add('goblet-squat', n, { reps: 10, weight: goblet });
    for (let n = 1; n <= 3; n++) add('db-rdl', n, { reps: 10, weight: rdl });
    for (let n = 1; n <= 3; n++) add('plank', n, { seconds: 25 + plan.indexOf(plan.find((x) => x[0] === off)!) * 5 });
    for (let n = 1; n <= 2; n++) add('nordic', n, { reps: 3 + (off > -5 ? 1 : 0) });
    await db.setLogs.bulkAdd(logs);
    const ev = await db.events.get('demo-lower');
    await db.events.update('demo-lower', { overrides: { ...(ev?.overrides ?? {}), [date]: { status: 'done', sessionId: sid } } });
  }
  await rebuildPBs();
  await db.checkIns.bulkPut([
    { date: addDays(today, -2), sleepHours: 7.5, sleepQuality: 3, soreness: 2, soreAreas: [], energy: 3, mood: 4, at: now },
    { date: addDays(today, -1), sleepHours: 7, sleepQuality: 3, soreness: 3, soreAreas: ['hamstrings'], energy: 3, mood: 4, at: now },
  ]);
}
