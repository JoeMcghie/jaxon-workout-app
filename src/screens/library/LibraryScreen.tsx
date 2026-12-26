import { useMemo, useState } from 'react';
import type { Category, Equipment } from '../../types';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings } from '../../hooks';
import { CATEGORY_LABELS, CATEGORY_SHORT, EQUIPMENT_LABELS } from '../../data/exercises';
import { Chips, Empty, NavBar, Row, Section, Segmented } from '../../components/ui';
import { IconPlus, IconStar } from '../../components/icons';
import CustomExerciseSheet from './CustomExerciseSheet';

const EQUIP: Equipment[] = ['none', 'bands', 'dumbbells', 'box', 'cones', 'ball', 'bench', 'bar', 'barbell'];

export default function LibraryScreen() {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'favourites'>('all');
  const [cats, setCats] = useState<Category[]>([]);
  const [equip, setEquip] = useState<Equipment[]>([]);
  const [diff, setDiff] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...exMap.values()]
      .filter((e) => tab === 'all' || settings.favourites.includes(e.id))
      .filter((e) => !cats.length || cats.includes(e.category))
      .filter((e) => !equip.length || e.equipment.some((x) => equip.includes(x)))
      .filter((e) => !diff.length || diff.includes(String(e.difficulty)))
      .filter((e) => !s || e.name.toLowerCase().includes(s) || e.bodyAreas.some((a) => a.includes(s)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exMap, q, cats, equip, diff, tab, settings.favourites]);

  const grouped = (Object.keys(CATEGORY_LABELS) as Category[])
    .map((c) => ({ c, items: list.filter((e) => e.category === c) }))
    .filter((g) => g.items.length);

  return (
    <>
      <NavBar right={<button className="navbtn" onClick={() => setAdding(true)} aria-label="Add custom exercise"><IconPlus /></button>} />
      <div className="scroll">
        <div className="large-title">Library</div>
        <div className="search"><input placeholder={`Search ${exMap.size} exercises`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Segmented options={[{ value: 'all', label: 'All' }, { value: 'favourites', label: 'Favourites' }]} value={tab} onChange={setTab} />
        <div className="mt-s" />
        <Chips options={(Object.keys(CATEGORY_SHORT) as Category[]).map((c) => ({ value: c, label: CATEGORY_SHORT[c] }))} value={cats}
          onToggle={(c) => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])} />
        <Chips options={EQUIP.map((x) => ({ value: x, label: EQUIPMENT_LABELS[x] }))} value={equip}
          onToggle={(x) => setEquip(equip.includes(x) ? equip.filter((y) => y !== x) : [...equip, x])} />
        <Chips options={[{ value: '1', label: 'Beginner' }, { value: '2', label: 'Intermediate' }, { value: '3', label: 'Advanced' }]} value={diff}
          onToggle={(x) => setDiff(diff.includes(x) ? diff.filter((y) => y !== x) : [...diff, x])} />
        {grouped.length === 0 && <Empty>{tab === 'favourites' ? 'Tap the star on an exercise to add it here.' : 'No exercises match.'}</Empty>}
        {grouped.map(({ c, items }) => (
          <Section key={c} title={CATEGORY_LABELS[c]}>
            {items.map((e) => (
              <Row
                key={e.id}
                title={e.name}
                subtitle={`Level ${e.difficulty}${e.equipment[0] !== 'none' ? ' · ' + e.equipment.map((x) => EQUIPMENT_LABELS[x]).join(', ') : ''}${e.needsSupervision ? ' · supervised' : ''}${e.isCustom ? ' · custom' : ''}`}
                right={settings.favourites.includes(e.id) ? <IconStar filled width={16} height={16} style={{ color: '#f5b400' }} /> : undefined}
                onClick={() => nav.push({ name: 'exercise', id: e.id })}
                chevron
              />
            ))}
          </Section>
        ))}
      </div>
      {adding && <CustomExerciseSheet onClose={() => setAdding(false)} />}
    </>
  );
}
