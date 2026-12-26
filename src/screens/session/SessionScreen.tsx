import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import type { ActiveSession, Exercise, PainArea, Rest, Session, SetLog, Settings, WorkoutBlock, WorkoutItem } from '../../types';
import { useExerciseMap, useNow, useSettings } from '../../hooks';
import { Scale, Section, Sheet } from '../../components/ui';
import { HoldTimer, IntervalRunner, RestOverlay } from '../../components/Timers';
import SetRow, { rowKey } from './SetRow';
import { BLOCK_LABELS, PAIN_LABELS } from '../../lib/labels';
import { formatClock } from '../../lib/format';
import { keepAwake } from '../../lib/wakelock';
import { discardSession, finishSession, logSet } from '../../lib/sessions';
import { sessionCount, suggestNext, type Suggestion } from '../../lib/progression';
import { findNewPBs, PB_LABELS } from '../../lib/pb';
import { formatPB } from '../progress/format';
import { ask } from '../../lib/ask';

export interface PlannedSet { item: WorkoutItem; setNumber: number; side?: 'L' | 'R' }

/** The set rows each item gets in a block. Grouped blocks use rounds; others use the item's sets. */
export function plannedSets(block: WorkoutBlock, item: WorkoutItem): PlannedSet[] {
  const count = block.type === 'straight' || block.type === 'hold' ? item.sets : block.rounds;
  const out: PlannedSet[] = [];
  for (let n = 1; n <= count; n++) {
    // Timed holds log both sides from one timer run, so only split reps-style per-side work here.
    if (item.perSide && block.type !== 'hold' && block.type !== 'interval') {
      out.push({ item, setNumber: n, side: 'L' }, { item, setNumber: n, side: 'R' });
    } else out.push({ item, setNumber: n });
  }
  return out;
}

export default function SessionScreen({ active }: { active: ActiveSession }) {
  const settings = useSettings();
  const exMap = useExerciseMap();
  const session = useLiveQuery(() => db.sessions.get(active.sessionId), [active.sessionId]);
  const logs = useLiveQuery(() => db.setLogs.where('sessionId').equals(active.sessionId).toArray(), [active.sessionId]) ?? [];
  const exerciseIds = useMemo(() => [...new Set(session?.workoutSnapshot.blocks.flatMap((b) => b.items.map((i) => i.exerciseId)) ?? [])], [session]);
  const history = useLiveQuery(
    async () => (exerciseIds.length ? (await db.setLogs.where('exerciseId').anyOf(exerciseIds).toArray()).filter((l) => l.sessionId !== active.sessionId) : []),
    [exerciseIds.join(','), active.sessionId],
  ) ?? [];

  const [hold, setHold] = useState<{ block: WorkoutBlock; item: WorkoutItem; setNumber: number } | null>(null);
  const [intervals, setIntervals] = useState<{ block: WorkoutBlock; item: WorkoutItem; start: number } | null>(null);
  const [pain, setPain] = useState<{ block: WorkoutBlock; item: WorkoutItem } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!settings.keepAwake) return;
    keepAwake(true);
    return () => keepAwake(false);
  }, [settings.keepAwake]);

  const suggestions = useMemo(() => {
    const m = new Map<string, Suggestion>();
    for (const b of session?.workoutSnapshot.blocks ?? [])
      for (const i of b.items) {
        const ex = exMap.get(i.exerciseId);
        if (ex) m.set(i.id, suggestNext(ex, i, history, settings));
      }
    return m;
  }, [session, exMap, history, settings]);

  if (!session) return null;
  const blocks = session.workoutSnapshot.blocks;
  const bi = Math.min(active.blockIndex, blocks.length - 1);
  const block = blocks[bi];
  const totalSets = blocks.reduce((s, b) => s + b.items.reduce((t, i) => t + plannedSets(b, i).length, 0), 0);
  const doneSets = logs.filter((l) => !l.pain).length;

  const setActive = (patch: Partial<ActiveSession>) => db.active.put({ ...active, ...patch });
  const startRest = (seconds: number, label: string) => {
    if (!settings.autoStartRest || seconds <= 0) return;
    const now = Date.now();
    void setActive({ rest: { startedAt: now, endsAt: now + seconds * 1000, total: seconds, label } });
  };

  const findLog = (p: PlannedSet) => logs.find((l) => l.itemId === p.item.id && l.setNumber === p.setNumber && (l.side ?? undefined) === p.side && !l.pain);

  /** After a set is ticked, start the right rest: per set, or after a full round in supersets and circuits. */
  const afterLogged = (b: WorkoutBlock, p: PlannedSet, fresh: SetLog[]) => {
    const all = [...logs, ...fresh];
    const has = (q: PlannedSet) => all.some((l) => l.itemId === q.item.id && l.setNumber === q.setNumber && (l.side ?? undefined) === q.side && !l.pain);
    if (b.type === 'superset' || b.type === 'circuit') {
      const roundDone = b.items.every((i) => active.stoppedItems.includes(i.id) || plannedSets(b, i).filter((q) => q.setNumber === p.setNumber).every(has));
      if (roundDone && p.setNumber < b.rounds) startRest(b.restAfterRound, `Rest after round ${p.setNumber}`);
      return;
    }
    if (p.item.perSide && p.side === 'L') return; // rest after both sides
    const rows = plannedSets(b, p.item);
    if (rows.every(has)) {
      // Last set of this exercise: rest before the next exercise if there is one.
      const next = b.items[b.items.indexOf(p.item) + 1] ?? blocks[bi + 1]?.items[0];
      if (next) startRest(p.item.restSeconds, 'Rest');
      return;
    }
    startRest(p.item.restSeconds, `Rest before set ${p.setNumber + 1}`);
  };

  const nextLabel = (() => {
    for (const b of blocks.slice(bi)) for (const i of b.items) for (const p of plannedSets(b, i)) if (!findLog(p) && !active.stoppedItems.includes(i.id)) {
      return `${exMap.get(i.exerciseId)?.name ?? ''}, set ${p.setNumber}${p.side ? ` ${p.side === 'L' ? 'left' : 'right'}` : ''}`;
    }
    return undefined;
  })();

  const blockDone = block.items.every((i) => active.stoppedItems.includes(i.id) || plannedSets(block, i).every((p) => findLog(p)));

  return (
    <div className="session">
      <div className="session-top">
        <div className="row-1">
          <button className="navbtn" style={{ paddingLeft: 0 }} onClick={() => setMenu(true)}>End</button>
          <div className="bold" style={{ flex: 1, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.workoutName}</div>
          <Elapsed since={session.startedAt} />
        </div>
        <div className="progress mt-s"><div style={{ width: `${(doneSets / Math.max(1, totalSets)) * 100}%` }} /></div>
      </div>

      <div className="scroll" style={{ paddingBottom: 24 }}>
        <div className="block-head">
          <div>
            <div className="tiny muted">Part {bi + 1} of {blocks.length} · {block.section === 'warmup' ? 'Warm-up' : block.section === 'cooldown' ? 'Cool-down' : 'Main'}</div>
            <div className="bold">{BLOCK_LABELS[block.type]}{block.type !== 'straight' && block.type !== 'hold' ? ` · ${block.rounds} round${block.rounds > 1 ? 's' : ''}` : ''}{(block.type === 'superset' || block.type === 'circuit') && block.restAfterRound ? ` · ${block.restAfterRound} s rest after each` : ''}</div>
          </div>
        </div>

        {block.items.map((item) => {
          const ex = exMap.get(item.exerciseId);
          const stopped = active.stoppedItems.includes(item.id);
          const sug = suggestions.get(item.id);
          const showWeight = ex?.tracking === 'reps_weight' && (!settings.techniqueFirst || Boolean(item.targetWeight) || sessionCount(item.exerciseId, history) >= 2);
          return (
            <div className="ex-card" key={item.id}>
              <div className="ex-card-head">
                <div style={{ flex: 1 }}>
                  <h3>{ex?.name ?? 'Exercise'}</h3>
                  <div className="small muted">{ex?.cues[0]}</div>
                  {sug?.message && !stopped && <div className="small mt-s" style={{ color: 'var(--accent)' }}>{sug.message}</div>}
                  {ex?.tracking === 'reps_weight' && !showWeight && <div className="small mt-s muted">Technique first: weight unlocks after 2 sessions with good form.</div>}
                  {item.notes && <div className="small mt-s">{item.notes}</div>}
                </div>
              </div>
              {stopped ? (
                <div className="pad small" style={{ paddingBottom: 14, color: 'var(--danger)' }}>Stopped because something hurt. Rest it, and tell a parent or coach.</div>
              ) : (
                <>
                  {block.type === 'interval' && (
                    <div className="pad" style={{ paddingBottom: 8 }}>
                      <button className="btn block" onClick={() => setIntervals({ block, item, start: plannedSets(block, item).findIndex((p) => !findLog(p)) })}>
                        Start intervals ({block.rounds} × {item.targetSeconds ? `${item.targetSeconds} s` : `${item.targetDistance ?? ex?.defaultDistance ?? ''} m`}, {item.restSeconds} s rest)
                      </button>
                    </div>
                  )}
                  {plannedSets(block, item).map((p) => (
                    <SetRow
                      key={rowKey(p)}
                      planned={p}
                      block={block}
                      ex={ex}
                      log={findLog(p)}
                      history={history}
                      sessionId={session.id}
                      settings={settings}
                      suggestion={sug}
                      showWeight={showWeight}
                      onStartHold={() => setHold({ block, item, setNumber: p.setNumber })}
                      onLogged={(fresh) => afterLogged(block, p, fresh)}
                    />
                  ))}
                  <div style={{ padding: '4px 16px 12px' }}>
                    <button className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => setPain({ block, item })}>Something hurts</button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="session-bottom">
        <div className="btn-row">
          <button className="btn grey" disabled={bi === 0} onClick={() => setActive({ blockIndex: bi - 1 })}>Back</button>
          {bi < blocks.length - 1 ? (
            <button className={`btn${blockDone ? '' : ' secondary'}`} onClick={() => setActive({ blockIndex: bi + 1 })}>Next part</button>
          ) : (
            <button className={`btn${blockDone ? '' : ' secondary'}`} onClick={() => setFinishing(true)}>Finish</button>
          )}
        </div>
      </div>

      {active.rest && (
        <RestOverlay rest={active.rest} settings={settings} nextLabel={nextLabel}
          onChange={(r: Rest) => setActive({ rest: r })} onEnd={() => setActive({ rest: undefined })} />
      )}
      {hold && (
        <HoldTimer
          seconds={hold.item.targetSeconds ?? exMap.get(hold.item.exerciseId)?.defaultSeconds ?? 30}
          perSide={hold.item.perSide}
          label={exMap.get(hold.item.exerciseId)?.name ?? ''}
          settings={settings}
          onCancel={() => setHold(null)}
          onComplete={async (results) => {
            const h = hold;
            setHold(null);
            const fresh: SetLog[] = [];
            for (const r of results) {
              const existing = logs.find((l) => l.itemId === h.item.id && l.setNumber === h.setNumber && l.side === r.side);
              if (existing) await db.setLogs.delete(existing.id);
              fresh.push(await logSet({ sessionId: session.id, exerciseId: h.item.exerciseId, itemId: h.item.id, blockId: h.block.id, setNumber: h.setNumber, side: r.side, seconds: r.seconds }));
            }
            afterLogged(h.block, { item: h.item, setNumber: h.setNumber }, fresh);
          }}
        />
      )}
      {intervals && (
        <IntervalRunner
          rounds={intervals.block.rounds}
          startRound={Math.max(0, intervals.start)}
          workSeconds={intervals.item.targetSeconds}
          restSeconds={intervals.item.restSeconds}
          label={exMap.get(intervals.item.exerciseId)?.name ?? ''}
          settings={settings}
          onRound={(index, r) => {
            const iv = intervals;
            void logSet({
              sessionId: session.id, exerciseId: iv.item.exerciseId, itemId: iv.item.id, blockId: iv.block.id, setNumber: index + 1,
              seconds: r.seconds, distance: iv.item.targetSeconds ? undefined : iv.item.targetDistance,
            });
          }}
          onComplete={() => setIntervals(null)}
          onCancel={() => setIntervals(null)}
        />
      )}
      {pain && <PainSheet session={session} block={pain.block} item={pain.item} ex={exMap.get(pain.item.exerciseId)} history={history}
        onClose={() => setPain(null)}
        onStopped={() => setActive({ stoppedItems: [...active.stoppedItems, pain.item.id] })} />}
      {menu && (
        <Sheet open onClose={() => setMenu(false)} title="End session">
          <Section>
            <button className="row accent" onClick={() => { setMenu(false); setFinishing(true); }}><div className="row-main row-title">Finish and save</div></button>
            <button className="row danger" onClick={async () => { if (ask('Throw away this session? Nothing from it will be saved.')) await discardSession(session.id); }}>
              <div className="row-main row-title">Discard session</div>
            </button>
          </Section>
        </Sheet>
      )}
      {finishing && <FinishSheet session={session} logs={logs} exMap={exMap} settings={settings} onClose={() => setFinishing(false)} />}
    </div>
  );
}

function Elapsed({ since }: { since: number }) {
  const now = useNow(1000);
  return <div className="elapsed">{formatClock((now - since) / 1000)}</div>;
}

function PainSheet({ session, block, item, ex, history, onClose, onStopped }: {
  session: Session; block: WorkoutBlock; item: WorkoutItem; ex?: Exercise; history: SetLog[]; onClose: () => void; onStopped: () => void;
}) {
  const [area, setArea] = useState<PainArea>();
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<{ repeat: boolean } | null>(null);
  const save = async () => {
    if (!area) return;
    await logSet({ sessionId: session.id, exerciseId: item.exerciseId, itemId: item.id, blockId: block.id, setNumber: 0, pain: area, note: note || undefined });
    const twoWeeks = Date.now() - 14 * 86_400_000;
    const allPain = await db.setLogs.filter((l) => !!l.pain && l.pain === area && l.at > twoWeeks && l.sessionId !== session.id).count();
    onStopped();
    setSaved({ repeat: allPain > 0 || history.some((l) => l.pain === area && l.at > twoWeeks) });
  };
  return (
    <Sheet open onClose={onClose} title="Something hurts" right={!saved && <button className="navbtn bold" disabled={!area} onClick={save}>Stop exercise</button>}>
      {saved ? (
        <div className="section">
          <div className="card">
            <div className="bold">{ex?.name} stopped</div>
            <p className="small">Pain is a signal to stop, never something to push through. Rest it today, and tell a parent or coach.</p>
            {saved.repeat && <div className="warning"><span>⚠︎</span><span>This area has hurt before in the last two weeks. It's worth seeing a physio before training it again.</span></div>}
            <button className="btn block mt" onClick={onClose}>OK</button>
          </div>
        </div>
      ) : (
        <>
          <div className="section-title" style={{ margin: '16px 16px 0' }}>Where does it hurt?</div>
          <div className="chips wrap">
            {(Object.keys(PAIN_LABELS) as PainArea[]).map((a) => (
              <button key={a} className={`chip${area === a ? ' on' : ''}`} onClick={() => setArea(a)}>{PAIN_LABELS[a]}</button>
            ))}
          </div>
          <Section title="Anything else?">
            <div className="field stack"><textarea placeholder="e.g. sharp pain on the outside of the knee" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          </Section>
          <div className="section-footer pad mt-s">This ends {ex?.name ?? 'this exercise'} for today. You can carry on with the rest if it doesn't hurt.</div>
        </>
      )}
    </Sheet>
  );
}

function FinishSheet({ session, logs, exMap, settings, onClose }: { session: Session; logs: SetLog[]; exMap: Map<string, Exercise>; settings: Settings; onClose: () => void }) {
  const [rpe, setRpe] = useState(5);
  const [note, setNote] = useState('');
  const existingPBs = useLiveQuery(async () => new Map((await db.pbs.toArray()).map((p) => [p.id, p])), []);
  const work = logs.filter((l) => !l.pain);
  const volume = work.filter((l) => !l.isWarmup).reduce((s, l) => s + (l.reps ?? 0) * (l.weight ?? 0), 0);
  const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
  const newPBs = existingPBs ? findNewPBs(logs, exMap, existingPBs, session.date) : [];
  const RPE_LABELS = ['', 'Very easy', 'Easy', 'Easy', 'Moderate', 'Moderate', 'Hard', 'Hard', 'Very hard', 'Very hard', 'All out'];

  return (
    <Sheet open onClose={onClose} title="Session done" tall left={<button className="navbtn" onClick={onClose}>Back</button>}>
      <div className="section">
        <div className="card center">
          <div className="btn-row">
            <div><div className="bold num" style={{ fontSize: 28 }}>{minutes}</div><div className="small muted">minutes</div></div>
            <div><div className="bold num" style={{ fontSize: 28 }}>{work.length}</div><div className="small muted">sets</div></div>
            <div><div className="bold num" style={{ fontSize: 28 }}>{Math.round(volume)}</div><div className="small muted">kg lifted</div></div>
          </div>
        </div>
      </div>
      {newPBs.length > 0 && (
        <Section title="New personal bests">
          {newPBs.map((p) => (
            <div className="row" key={p.id}>
              <span className="pb-badge">PB</span>
              <div className="row-main"><div className="row-title">{exMap.get(p.exerciseId)?.name}</div><div className="row-sub">{PB_LABELS[p.measure]}</div></div>
              <div className="row-value bold">{formatPB(p, settings.units)}</div>
            </div>
          ))}
        </Section>
      )}
      <Section title="How hard was it overall?" footer={`${rpe}/10 · ${RPE_LABELS[rpe]}. This times the minutes gives the session's training load.`}>
        <div className="card"><Scale count={10} value={rpe} onChange={setRpe} low="Very easy" high="All out" /></div>
      </Section>
      <Section title="Note">
        <div className="field stack"><textarea placeholder="How did it feel?" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </Section>
      <div className="pad mt">
        <button className="btn block huge" onClick={() => finishSession(session.id, rpe, note)}>Save session</button>
      </div>
    </Sheet>
  );
}
