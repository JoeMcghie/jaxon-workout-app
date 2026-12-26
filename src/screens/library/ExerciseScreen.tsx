import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, saveSettings } from '../../db';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings } from '../../hooks';
import { BODY_AREA_LABELS, CATEGORY_LABELS, EQUIPMENT_LABELS, TRACKING_LABELS } from '../../data/exercises';
import { NavBar, Row, Section } from '../../components/ui';
import { IconStar } from '../../components/icons';
import { PB_LABELS } from '../../lib/pb';
import { formatPB } from '../progress/format';
import CustomExerciseSheet from './CustomExerciseSheet';
import { ask } from '../../lib/ask';

export default function ExerciseScreen({ id }: { id: string }) {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const ex = exMap.get(id);
  const pbs = useLiveQuery(() => db.pbs.where('exerciseId').equals(id).toArray(), [id]) ?? [];
  const sessionsDone = useLiveQuery(async () => new Set((await db.setLogs.where('exerciseId').equals(id).toArray()).map((l) => l.sessionId)).size, [id]) ?? 0;
  const [editing, setEditing] = useState(false);
  if (!ex) return <NavBar back={nav.pop} />;
  const fav = settings.favourites.includes(id);
  const easier = ex.easierId ? exMap.get(ex.easierId) : undefined;
  const harder = ex.harderId ? exMap.get(ex.harderId) : undefined;
  const videoUrl = ex.mediaUrl ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name + ' exercise technique')}`;

  return (
    <>
      <NavBar back={nav.pop} backLabel="Back"
        right={
          <>
            {ex.isCustom && <button className="navbtn" onClick={() => setEditing(true)}>Edit</button>}
            <button className="navbtn" aria-label={fav ? 'Remove favourite' : 'Add favourite'}
              onClick={() => saveSettings({ favourites: fav ? settings.favourites.filter((x) => x !== id) : [...settings.favourites, id] })}>
              <IconStar filled={fav} style={{ color: fav ? '#f5b400' : undefined }} />
            </button>
          </>
        } />
      <div className="scroll">
        <div className="large-title" style={{ fontSize: 28 }}>{ex.name}</div>
        <div className="subtitle">{CATEGORY_LABELS[ex.category]} · level {ex.difficulty} of 3</div>
        {ex.needsSupervision && (
          <div className="pad"><div className="warning"><span>⚠︎</span><span>Heavy lift: only with a qualified adult supervising. {settings.supervisedLifts ? 'Supervised lifts are turned on.' : 'A parent can unlock it in Settings.'}</span></div></div>
        )}
        <Section title="How to do it">
          {ex.cues.map((c, i) => <Row key={i} left={<span className="pill accent">{i + 1}</span>} title={c} wrap />)}
          <Row title="Watch a demo" subtitle={ex.mediaUrl ? 'Opens your saved link' : 'Searches YouTube for a technique video'} onClick={() => window.open(videoUrl, '_blank', 'noopener')} chevron accent />
        </Section>
        {ex.mistakes.length > 0 && (
          <Section title="Common mistakes">{ex.mistakes.map((m) => <Row key={m} title={m} wrap />)}</Section>
        )}
        {ex.safetyNote && <div className="section"><div className="info">{ex.safetyNote}</div></div>}
        {(easier || harder) && (
          <Section title="Versions">
            {easier && <Row title={easier.name} subtitle="Easier" onClick={() => nav.push({ name: 'exercise', id: easier.id })} chevron />}
            {harder && <Row title={harder.name} subtitle="Harder" onClick={() => nav.push({ name: 'exercise', id: harder.id })} chevron />}
          </Section>
        )}
        <Section title="Details">
          <Row title="Muscles" value={ex.bodyAreas.map((a) => BODY_AREA_LABELS[a]).join(', ')} />
          <Row title="Equipment" value={ex.equipment.map((e) => EQUIPMENT_LABELS[e]).join(', ')} />
          <Row title="Tracked as" value={`${TRACKING_LABELS[ex.tracking]}${ex.perSide ? ', each side' : ''}`} />
          <Row title="Default rest" value={`${ex.defaultRest} s`} />
        </Section>
        <Section title="Your history">
          <Row title="Sessions done" value={sessionsDone} />
          {pbs.map((p) => <Row key={p.id} title={PB_LABELS[p.measure]} value={formatPB(p, settings.units)} />)}
          {sessionsDone > 0 && <Row title="Progress chart" onClick={() => nav.go('progress', { name: 'exerciseProgress', id })} chevron accent />}
        </Section>
        {ex.notes && <Section title="Notes"><Row title={ex.notes} wrap /></Section>}
        {ex.isCustom && (
          <Section>
            <Row title="Delete exercise" danger onClick={async () => { if (ask('Delete this exercise? Past logs stay.')) { await db.exercises.delete(id); nav.pop(); } }} />
          </Section>
        )}
      </div>
      {editing && <CustomExerciseSheet existing={ex} onClose={() => setEditing(false)} />}
    </>
  );
}
