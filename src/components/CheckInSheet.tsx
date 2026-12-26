import { useState } from 'react';
import { db } from '../db';
import type { BodyArea, CheckIn } from '../types';
import { BODY_AREA_LABELS } from '../data/exercises';
import { readiness } from '../lib/readiness';
import { Chips, Scale, Section, Sheet } from './ui';

const SORE_AREAS: BodyArea[] = ['quads', 'hamstrings', 'groin', 'calves', 'glutes', 'hips', 'back', 'ankles', 'shoulders'];

export default function CheckInSheet({ open, onClose, date, existing }: { open: boolean; onClose: () => void; date: string; existing?: CheckIn }) {
  const [c, setC] = useState<CheckIn>(
    existing ?? { date, sleepHours: 8.5, sleepQuality: 3, soreness: 2, soreAreas: [], energy: 3, mood: 3, at: Date.now() },
  );
  const set = (p: Partial<CheckIn>) => setC((x) => ({ ...x, ...p }));
  const r = readiness(c);

  const save = async () => {
    await db.checkIns.put({ ...c, date, at: Date.now() });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Morning check-in" tall right={<button className="navbtn bold" onClick={save}>Save</button>}>
      <Section title="Sleep last night" footer="Teens need 8 to 10 hours.">
        <div className="card">
          <div className="bold num" style={{ fontSize: 28 }}>{c.sleepHours} h</div>
          <input type="range" min={4} max={12} step={0.5} value={c.sleepHours} onChange={(e) => set({ sleepHours: Number(e.target.value) })} aria-label="Hours of sleep" />
          <div className="mt-s small muted">How well did you sleep?</div>
          <div className="mt-s"><Scale value={c.sleepQuality} onChange={(v) => set({ sleepQuality: v })} low="Badly" high="Great" /></div>
        </div>
      </Section>
      <Section title="Soreness">
        <div className="card">
          <Scale value={c.soreness} onChange={(v) => set({ soreness: v, soreAreas: v < 3 ? [] : c.soreAreas })} low="None" high="Very sore" />
        </div>
      </Section>
      {c.soreness >= 3 && (
        <>
          <div className="section-title" style={{ margin: '12px 16px 0' }}>Where?</div>
          <Chips
            wrap
            options={SORE_AREAS.map((a) => ({ value: a, label: BODY_AREA_LABELS[a] }))}
            value={c.soreAreas}
            onToggle={(a) => set({ soreAreas: c.soreAreas.includes(a) ? c.soreAreas.filter((x) => x !== a) : [...c.soreAreas, a] })}
          />
        </>
      )}
      <Section title="Energy">
        <div className="card"><Scale value={c.energy} onChange={(v) => set({ energy: v })} low="Flat" high="Buzzing" /></div>
      </Section>
      <Section title="Mood">
        <div className="card"><Scale value={c.mood} onChange={(v) => set({ mood: v })} low="Low" high="Great" /></div>
      </Section>
      <div className="section">
        <div className={`readiness ${r.level}`}>
          <div className="bold">{r.title}</div>
          <div className="small mt-s">{r.advice}</div>
        </div>
      </div>
      <div className="pad mt"><button className="btn block" onClick={save}>Save check-in</button></div>
    </Sheet>
  );
}
