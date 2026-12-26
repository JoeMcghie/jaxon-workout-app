import { useRef, useState } from 'react';
import { db, saveSettings } from '../../db';
import type { AlarmSound, CountdownBeeps, Settings } from '../../types';
import { useNav } from '../../nav';
import { useSettings } from '../../hooks';
import { NavBar, Row, Section, Segmented, StepperRow, ToggleRow } from '../../components/ui';
import { ALARM_LABELS, playAlarm, unlockAudio } from '../../lib/audio';
import { exportBackup, parseBackup, restoreBackup, saveBackupFile } from '../../lib/backup';
import { wakeLockSupported } from '../../lib/wakelock';
import { formatDay, toKey } from '../../lib/dates';
import { DISCLAIMER } from './Onboarding';
import { ask } from '../../lib/ask';

export default function SettingsScreen() {
  const nav = useNav();
  const s = useSettings();
  const set = (p: Partial<Settings>) => saveSettings(p);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string>();

  const doExport = async () => {
    const b = await exportBackup();
    const r = await saveBackupFile(b);
    if (r !== 'cancelled') {
      await set({ lastBackupAt: Date.now() });
      setMsg(r === 'shared' ? 'Backup saved.' : 'Backup downloaded.');
    }
  };
  const doImport = async (file: File) => {
    try {
      const b = parseBackup(await file.text());
      if (!ask(`Replace everything on this phone with the backup from ${b.exportedAt.slice(0, 10)}?`)) return;
      await restoreBackup(b);
      setMsg('Backup restored.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <>
      <NavBar back={nav.pop} backLabel="Today" title="Settings" />
      <div className="scroll">
        <Section title="Profile">
          <div className="field"><label htmlFor="st-name">Name</label><input id="st-name" value={s.athleteName} onChange={(e) => set({ athleteName: e.target.value })} /></div>
          <div className="field"><label htmlFor="st-year">Birth year</label><input id="st-year" inputMode="numeric" value={s.birthYear ?? ''} onChange={(e) => set({ birthYear: Number(e.target.value.replace(/\D/g, '')) || undefined })} /></div>
          <div className="field"><label htmlFor="st-pos">Position</label><input id="st-pos" value={s.position ?? ''} onChange={(e) => set({ position: e.target.value || undefined })} /></div>
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <span>Gym experience</span>
            <div style={{ margin: '0 -16px' }}><Segmented options={[{ value: 'beginner', label: 'New to it' }, { value: 'intermediate', label: '6+ months' }]} value={s.level} onChange={(v) => set({ level: v })} /></div>
          </div>
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <span>Units</span>
            <div style={{ margin: '0 -16px' }}><Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={s.units} onChange={(v) => set({ units: v })} /></div>
          </div>
        </Section>

        <Section title="Weekly goals">
          <StepperRow title="Strength sessions" value={s.weeklyStrengthGoal} onChange={(v) => set({ weeklyStrengthGoal: v })} min={0} max={4} />
          <StepperRow title="Injury prevention warm-ups" value={s.weeklyWarmupGoal} onChange={(v) => set({ weeklyWarmupGoal: v })} min={0} max={5} />
        </Section>

        <Section title="Rest timer">
          <div className="field">
            <label htmlFor="st-alarm">Alarm sound</label>
            <select id="st-alarm" value={s.alarmSound} onChange={(e) => { unlockAudio(); set({ alarmSound: e.target.value as AlarmSound }); playAlarm(e.target.value as AlarmSound); }}>
              {(Object.keys(ALARM_LABELS) as AlarmSound[]).map((a) => <option key={a} value={a}>{ALARM_LABELS[a]}</option>)}
            </select>
          </div>
          <Row title="Test the alarm" accent onClick={() => { unlockAudio(); playAlarm(s.alarmSound); }} />
          <div className="field">
            <label htmlFor="st-beeps">Countdown beeps</label>
            <select id="st-beeps" value={s.countdownBeeps} onChange={(e) => set({ countdownBeeps: e.target.value as CountdownBeeps })}>
              <option value="off">Off</option><option value="last3">Last 3 s</option><option value="last10and3">10 s and last 3 s</option>
            </select>
          </div>
          <ToggleRow title="Voice cues" subtitle={'Says "Rest over" and the next set'} checked={s.voiceCues} onChange={(v) => set({ voiceCues: v })} />
          <ToggleRow title="Start rest automatically" checked={s.autoStartRest} onChange={(v) => set({ autoStartRest: v })} />
          <ToggleRow title="Keep screen awake in sessions" subtitle={wakeLockSupported() ? 'Needed for the alarm to sound between sets' : 'Not supported in this browser'} checked={s.keepAwake} onChange={(v) => set({ keepAwake: v })} />
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <span>When the phone is on silent</span>
            <div style={{ margin: '0 -16px' }}><Segmented options={[{ value: 'mix', label: 'Mix with music' }, { value: 'override', label: 'Play anyway' }]} value={s.soundMode} onChange={(v) => set({ soundMode: v })} /></div>
            <span className="tiny muted">"Mix with music" lets beeps play over music, but the silent switch mutes them. "Play anyway" plays on silent, but may pause music. The screen flash works either way.</span>
          </div>
          <ToggleRow title="Ask how many more reps I had" subtitle="After each set, 0 to 4" checked={s.askEffort} onChange={(v) => set({ askEffort: v })} />
        </Section>

        <Section title="Safety (for a parent)" footer="General guidance only. It is not a substitute for a coach, physio or doctor.">
          <ToggleRow title="Allow supervised barbell lifts" subtitle="Squat, deadlift, bench: only with a qualified adult" checked={s.supervisedLifts} onChange={(v) => set({ supervisedLifts: v })} />
          <ToggleRow title="Growth phase" subtitle="Fewer jumps and no weight increases during a growth spurt" checked={s.growthPhase} onChange={(v) => set({ growthPhase: v })} />
          <ToggleRow title="Technique first" subtitle="Hide weights until an exercise has 2 sessions logged" checked={s.techniqueFirst} onChange={(v) => set({ techniqueFirst: v })} />
          <div className="field">
            <label htmlFor="st-step">Smallest weight jump</label>
            <select id="st-step" value={s.weightStep} onChange={(e) => set({ weightStep: Number(e.target.value) })}>
              {[0.5, 1, 2, 2.5].map((v) => <option key={v} value={v}>{v} kg</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="st-sup">Supervisor</label><input id="st-sup" value={s.supervisor ?? ''} onChange={(e) => set({ supervisor: e.target.value || undefined })} /></div>
        </Section>

        <Section title="Backup" footer={`Data lives only on this phone. iPhone can clear website data in rare cases, so save a backup now and then.${s.lastBackupAt ? ` Last backup: ${formatDay(toKey(new Date(s.lastBackupAt)))}.` : ''}`}>
          <Row title="Save a backup" subtitle="Saves a file you can keep in Files or send to a parent" onClick={doExport} accent />
          <Row title="Restore from a backup" onClick={() => fileRef.current?.click()} accent />
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        </Section>
        {msg && <div className="pad mt-s"><div className="info">{msg}</div></div>}

        <Section title="About">
          <Row title="Version" value={__APP_VERSION__} />
          <Row title={DISCLAIMER} wrap />
        </Section>
        <Section>
          <Row title="Erase all data" danger onClick={async () => {
            if (!ask('Erase everything on this phone? Save a backup first if you want to keep it.')) return;
            await db.delete();
            location.reload();
          }} />
        </Section>
      </div>
    </>
  );
}
