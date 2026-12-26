import { useState } from 'react';
import { db } from '../../db';
import type { Category, Exercise, Tracking } from '../../types';
import { CATEGORY_LABELS, TRACKING_LABELS } from '../../data/exercises';
import { uid } from '../../lib/id';
import { Row, Section, Sheet, Stepper, Toggle } from '../../components/ui';

export default function CustomExerciseSheet({ onClose, existing }: { onClose: () => void; existing?: Exercise }) {
  const [e, setE] = useState<Exercise>(
    existing ?? {
      id: uid('x'), name: '', category: 'lower', bodyAreas: [], equipment: ['none'], tracking: 'reps', perSide: false,
      difficulty: 1, cues: [], mistakes: [], defaultRest: 60, defaultReps: 10, isCustom: true,
    },
  );
  const set = (p: Partial<Exercise>) => setE((x) => ({ ...x, ...p }));
  const save = async () => {
    if (!e.name.trim()) return;
    await db.exercises.put({ ...e, name: e.name.trim(), cues: e.cues.filter(Boolean) });
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={existing ? 'Edit exercise' : 'New exercise'} tall right={<button className="navbtn bold" disabled={!e.name.trim()} onClick={save}>Save</button>}>
      <Section>
        <div className="field"><label htmlFor="cx-name">Name</label><input id="cx-name" value={e.name} placeholder="e.g. Hill sprints" onChange={(x) => set({ name: x.target.value })} /></div>
        <div className="field"><label htmlFor="cx-cat">Category</label>
          <select id="cx-cat" value={e.category} onChange={(x) => set({ category: x.target.value as Category })}>
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="cx-track">Track</label>
          <select id="cx-track" value={e.tracking} onChange={(x) => set({ tracking: x.target.value as Tracking })}>
            {(Object.keys(TRACKING_LABELS) as Tracking[]).map((t) => <option key={t} value={t}>{TRACKING_LABELS[t]}</option>)}
          </select>
        </div>
        <Row title="Left and right separately" right={<Toggle checked={e.perSide} onChange={(v) => set({ perSide: v })} />} />
        <Row title="Default rest" right={<Stepper value={e.defaultRest} onChange={(v) => set({ defaultRest: v })} step={15} min={0} max={300} format={(v) => `${v} s`} />} />
        {(e.tracking === 'reps' || e.tracking === 'reps_weight' || e.tracking === 'reps_time') && (
          <Row title="Default reps" right={<Stepper value={e.defaultReps ?? 10} onChange={(v) => set({ defaultReps: v })} min={1} max={100} />} />
        )}
        {(e.tracking === 'time' || e.tracking === 'reps_time') && (
          <Row title="Default time" right={<Stepper value={e.defaultSeconds ?? 30} onChange={(v) => set({ defaultSeconds: v })} step={5} min={5} max={600} format={(v) => `${v} s`} />} />
        )}
        {e.tracking === 'distance_time' && (
          <Row title="Distance" right={<Stepper value={e.defaultDistance ?? 20} onChange={(v) => set({ defaultDistance: v })} step={5} min={5} max={2000} format={(v) => `${v} m`} />} />
        )}
      </Section>
      <Section title="Coaching cues">
        {[0, 1, 2].map((i) => (
          <div className="field" key={i}>
            <input style={{ textAlign: 'left' }} placeholder={`Cue ${i + 1}`} value={e.cues[i] ?? ''}
              onChange={(x) => { const cues = [...e.cues]; cues[i] = x.target.value; set({ cues }); }} />
          </div>
        ))}
      </Section>
      <Section title="Video link" footer="Paste a YouTube or other link to a demo.">
        <div className="field"><input style={{ textAlign: 'left' }} type="url" placeholder="https://" value={e.mediaUrl ?? ''} onChange={(x) => set({ mediaUrl: x.target.value || undefined })} /></div>
      </Section>
      <Section title="Notes">
        <div className="field stack"><textarea value={e.notes ?? ''} onChange={(x) => set({ notes: x.target.value || undefined })} /></div>
      </Section>
    </Sheet>
  );
}
