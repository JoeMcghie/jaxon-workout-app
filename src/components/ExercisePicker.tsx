import { useMemo, useState } from 'react';
import type { Category, Exercise } from '../types';
import { useExerciseMap, useSettings } from '../hooks';
import { CATEGORY_SHORT } from '../data/exercises';
import { Chips, Row, Section, Sheet } from './ui';
import { IconCheck } from './icons';

/** Search and tick several exercises, then Add. Supervised-only lifts are locked unless allowed. */
export default function ExercisePicker({ open, onClose, onAdd, single }: { open: boolean; onClose: () => void; onAdd: (ex: Exercise[]) => void; single?: boolean }) {
  const exMap = useExerciseMap();
  const settings = useSettings();
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<Category[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...exMap.values()]
      .filter((e) => (!cats.length || cats.includes(e.category)) && (!s || e.name.toLowerCase().includes(s)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exMap, q, cats]);

  const close = () => {
    setPicked([]);
    setQ('');
    onClose();
  };
  const add = () => {
    onAdd(picked.map((id) => exMap.get(id)!).filter(Boolean));
    close();
  };

  return (
    <Sheet open={open} onClose={close} title={single ? 'Swap exercise' : 'Add exercises'} tall
      right={!single && <button className="navbtn bold" disabled={!picked.length} onClick={add}>Add{picked.length ? ` (${picked.length})` : ''}</button>}>
      <div className="search mt-s"><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Chips
        options={(Object.keys(CATEGORY_SHORT) as Category[]).map((c) => ({ value: c, label: CATEGORY_SHORT[c] }))}
        value={cats}
        onToggle={(c) => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}
      />
      <Section>
        {list.map((e) => {
          const locked = e.needsSupervision && !settings.supervisedLifts;
          const on = picked.includes(e.id);
          return (
            <Row
              key={e.id}
              title={e.name}
              subtitle={locked ? 'Locked: needs supervision (a parent can allow it in Settings)' : `${CATEGORY_SHORT[e.category]} · level ${e.difficulty}`}
              onClick={locked ? undefined : () => (single ? (onAdd([e]), close()) : setPicked(on ? picked.filter((x) => x !== e.id) : [...picked, e.id]))}
              right={!single && <span className={`tick${on ? ' on' : ''}`} style={{ width: 32, height: 32, borderRadius: 16 }}>{on && <IconCheck width={18} height={18} />}</span>}
            />
          );
        })}
      </Section>
    </Sheet>
  );
}
