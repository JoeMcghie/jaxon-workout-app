import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useNav } from '../../nav';
import { NavBar, Row, Section } from '../../components/ui';
import { formatDay, formatMonth } from '../../lib/dates';

export default function HistoryScreen() {
  const nav = useNav();
  const sessions = (useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), []) ?? []).filter((s) => s.endedAt);
  const months = new Map<string, typeof sessions>();
  for (const s of sessions) months.set(s.date.slice(0, 7), [...(months.get(s.date.slice(0, 7)) ?? []), s]);
  return (
    <>
      <NavBar back={nav.pop} backLabel="Progress" title="History" />
      <div className="scroll">
        {[...months.entries()].map(([m, list]) => (
          <Section key={m} title={`${formatMonth(m + '-01')} · ${list.length}`}>
            {list.map((s) => (
              <Row key={s.id} title={s.workoutName} subtitle={`${formatDay(s.date)} · ${Math.round((s.endedAt! - s.startedAt) / 60000)} min${s.load ? ` · load ${s.load}` : ''}`}
                onClick={() => nav.push({ name: 'sessionDetail', id: s.id })} chevron />
            ))}
          </Section>
        ))}
      </div>
    </>
  );
}
