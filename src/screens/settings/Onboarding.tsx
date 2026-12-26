import { useState } from 'react';
import { db, getSettings, saveSettings } from '../../db';
import type { Settings } from '../../types';
import { Row, Section, Segmented, Toggle } from '../../components/ui';
import { todayKey, weekday, addDays, WEEKDAYS_SHORT } from '../../lib/dates';
import { uid } from '../../lib/id';

export const DISCLAIMER =
  'Exercise guidance in this app is general. It is not a substitute for a coach, physio or doctor. Strength training should be supervised by a qualified adult, especially at first. Pain means stop.';

function nextDate(day: number): string {
  const t = todayKey();
  return addDays(t, (day - weekday(t) + 7) % 7);
}

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [agree, setAgree] = useState(false);
  const [s, setS] = useState<Partial<Settings>>({ athleteName: 'Jaxon', units: 'kg', level: 'beginner', supervisedLifts: false });
  const [trainDays, setTrainDays] = useState<number[]>([2, 4]);
  const [trainTime, setTrainTime] = useState('17:30');
  const [matchDay, setMatchDay] = useState<number | null>(6);
  const [matchTime, setMatchTime] = useState('09:00');
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));

  const finish = async (withWeek: boolean) => {
    if (withWeek) {
      const now = Date.now();
      if (trainDays.length)
        await db.events.add({ id: uid('e'), type: 'club', title: 'Club training', date: nextDate(trainDays[0]), time: trainTime, duration: 90, repeat: { kind: 'weekly', days: trainDays }, createdAt: now });
      if (matchDay !== null)
        await db.events.add({ id: uid('e'), type: 'match', title: 'Match', date: nextDate(matchDay), time: matchTime, duration: 90, repeat: { kind: 'weekly', days: [matchDay] }, createdAt: now });
    }
    await saveSettings({ ...(await getSettings()), ...s, onboarded: true });
  };

  const next = <button className="btn block" onClick={() => setStep(step + 1)}>Next</button>;

  return (
    <div className="scroll" style={{ height: '100%', paddingBottom: 0 }}>
      <div className="onboard">
        {step === 0 && (
          <>
            <h1>Train smarter for soccer</h1>
            <p>Plan gym, speed and recovery sessions around training and match days, follow each session set by set, and watch your progress.</p>
            <div className="section"><div className="card small">{DISCLAIMER}</div></div>
            <Section><Row title="I understand" right={<Toggle checked={agree} onChange={setAgree} label="I understand" />} /></Section>
            <div className="pad mt"><button className="btn block" disabled={!agree} onClick={() => setStep(1)}>Get started</button></div>
          </>
        )}
        {step === 1 && (
          <>
            <h1>About you</h1>
            <Section>
              <div className="field"><label htmlFor="ob-name">Name</label><input id="ob-name" value={s.athleteName ?? ''} onChange={(e) => set({ athleteName: e.target.value })} /></div>
              <div className="field"><label htmlFor="ob-year">Birth year</label><input id="ob-year" inputMode="numeric" placeholder="e.g. 2011" value={s.birthYear ?? ''} onChange={(e) => set({ birthYear: Number(e.target.value.replace(/\D/g, '')) || undefined })} /></div>
              <div className="field"><label htmlFor="ob-pos">Position</label><input id="ob-pos" placeholder="e.g. Winger" value={s.position ?? ''} onChange={(e) => set({ position: e.target.value || undefined })} /></div>
              <div className="field"><label htmlFor="ob-foot">Strong foot</label>
                <select id="ob-foot" value={s.dominantFoot ?? ''} onChange={(e) => set({ dominantFoot: (e.target.value || undefined) as Settings['dominantFoot'] })}>
                  <option value="">Choose</option><option value="right">Right</option><option value="left">Left</option><option value="both">Both</option>
                </select>
              </div>
            </Section>
            <Section title="Weights in">
              <div className="row"><div style={{ flex: 1, margin: '0 -16px' }}><Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={s.units ?? 'kg'} onChange={(v) => set({ units: v })} /></div></div>
            </Section>
            <Section title="Gym experience" footer={s.level === 'beginner' ? 'Starts with 1 to 2 sets of 10 to 15 reps and light weights.' : 'Starts with 2 to 3 sets of 8 to 12 reps.'}>
              <div className="row"><div style={{ flex: 1, margin: '0 -16px' }}><Segmented options={[{ value: 'beginner', label: 'New to it' }, { value: 'intermediate', label: '6+ months' }]} value={s.level ?? 'beginner'} onChange={(v) => set({ level: v })} /></div></div>
            </Section>
            <div className="pad mt">{next}</div>
          </>
        )}
        {step === 2 && (
          <>
            <h1>Staying safe</h1>
            <p>Strength training is safe and helpful for teens when an adult supervises, technique comes first and load goes up slowly.</p>
            <Section>
              <div className="field"><label htmlFor="ob-sup">Who supervises?</label><input id="ob-sup" placeholder="e.g. Dad, gym coach" value={s.supervisor ?? ''} onChange={(e) => set({ supervisor: e.target.value || undefined })} /></div>
            </Section>
            <Section title="For a parent" footer="Heavy barbell lifts (squat, deadlift, bench) stay locked until this is on. You can change it later in Settings.">
              <Row title="Allow supervised barbell lifts" wrap right={<Toggle checked={!!s.supervisedLifts} onChange={(v) => set({ supervisedLifts: v })} />} />
            </Section>
            <div className="pad mt">{next}</div>
          </>
        )}
        {step === 3 && (
          <>
            <h1>Your soccer week</h1>
            <p>Add club training and match day once. The app plans around them and keeps hard work off the days next to a match.</p>
            <Section title="Club training days">
              <div className="row">
                <div className="days-pick" style={{ flex: 1 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <button key={d} className={trainDays.includes(d) ? 'on' : ''} onClick={() => setTrainDays(trainDays.includes(d) ? trainDays.filter((x) => x !== d) : [...trainDays, d])}>{WEEKDAYS_SHORT[d].slice(0, 2)}</button>
                  ))}
                </div>
              </div>
              <div className="field"><label htmlFor="ob-tt">Time</label><input id="ob-tt" type="time" value={trainTime} onChange={(e) => setTrainTime(e.target.value)} /></div>
            </Section>
            <Section title="Match day">
              <div className="row">
                <div className="days-pick" style={{ flex: 1 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <button key={d} className={matchDay === d ? 'on' : ''} onClick={() => setMatchDay(matchDay === d ? null : d)}>{WEEKDAYS_SHORT[d].slice(0, 2)}</button>
                  ))}
                </div>
              </div>
              <div className="field"><label htmlFor="ob-mt">Kick-off</label><input id="ob-mt" type="time" value={matchTime} onChange={(e) => setMatchTime(e.target.value)} /></div>
            </Section>
            <div className="pad mt">
              <button className="btn block" onClick={() => finish(true)}>Finish</button>
              <button className="btn grey block mt-s" onClick={() => finish(false)}>Skip for now</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
