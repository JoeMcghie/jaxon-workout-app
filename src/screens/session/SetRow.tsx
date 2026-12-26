import { useMemo, useState } from 'react';
import type { Exercise, SetLog, Settings, WorkoutBlock } from '../../types';
import type { Suggestion } from '../../lib/progression';
import { lastTime } from '../../lib/progression';
import { deleteSet, logSet, updateSet } from '../../lib/sessions';
import { formatWeight, fromDisplayWeight, toDisplayWeight } from '../../lib/format';
import { NumInput } from '../../components/ui';
import { IconCheck, IconPlay } from '../../components/icons';
import type { PlannedSet } from './SessionScreen';

export const rowKey = (p: PlannedSet) => `${p.item.id}-${p.setNumber}-${p.side ?? ''}`;

function describe(l: SetLog, units: Settings['units']): string {
  const parts: string[] = [];
  if (l.reps != null) parts.push(`${l.reps}`);
  if (l.weight) parts.push(formatWeight(l.weight, units));
  if (l.seconds != null) parts.push(`${l.seconds} s`);
  return parts.join(' × ');
}

export default function SetRow({
  planned, block, ex, log, history, sessionId, settings, suggestion, showWeight, onStartHold, onLogged,
}: {
  planned: PlannedSet;
  block: WorkoutBlock;
  ex: Exercise | undefined;
  log: SetLog | undefined;
  history: SetLog[];
  sessionId: string;
  settings: Settings;
  suggestion?: Suggestion;
  showWeight: boolean;
  onStartHold: () => void;
  onLogged: (fresh: SetLog[]) => void;
}) {
  const { item, setNumber, side } = planned;
  const t = ex?.tracking ?? 'reps';
  const last = useMemo(() => lastTime(item.exerciseId, history), [item.exerciseId, history]);
  const lastSet = last.find((l) => l.setNumber === setNumber && (l.side ?? undefined) === side) ?? last[last.length - 1];
  const prefillWeight = suggestion?.weight ?? item.targetWeight ?? (lastSet?.weight || undefined);

  const [draft, setDraft] = useState<Partial<SetLog>>({
    reps: t === 'reps' || t === 'reps_weight' ? item.targetReps : undefined,
    weight: showWeight ? prefillWeight : undefined,
    seconds: t === 'time' ? suggestion?.seconds ?? item.targetSeconds : undefined,
  });
  const [warm, setWarm] = useState(false);
  const values = log ?? draft;

  const set = (patch: Partial<SetLog>) => {
    if (log) void updateSet(log.id, patch);
    else setDraft((d) => ({ ...d, ...patch }));
  };

  const tick = async () => {
    if (log) return deleteSet(log.id);
    const fresh = await logSet({
      sessionId, exerciseId: item.exerciseId, itemId: item.id, blockId: block.id, setNumber, side,
      reps: values.reps ?? (t === 'reps_time' ? item.targetReps : undefined),
      weight: showWeight ? values.weight : undefined,
      seconds: values.seconds,
      distance: t === 'distance_time' ? item.targetDistance ?? ex?.defaultDistance : undefined,
      isWarmup: warm || undefined,
    });
    onLogged([fresh]);
  };

  const target = (() => {
    if (t === 'distance_time') return `${item.targetDistance ?? ex?.defaultDistance ?? ''} m`;
    if (t === 'reps_time') return `${item.targetReps ?? ''} in ${item.targetSeconds ?? 30} s`;
    if (t === 'time') return `${item.targetSeconds ?? 30} s`;
    return `${item.targetReps ?? ''} reps`;
  })();
  const isWarm = log ? log.isWarmup : warm;

  return (
    <>
      <div className={`set-row${log ? ' done' : ''}`}>
        <button className={`set-num${isWarm ? ' warm' : ''}`} aria-label="Toggle warm-up set"
          onClick={() => (log ? void updateSet(log.id, { isWarmup: !log.isWarmup || undefined }) : setWarm(!warm))}>
          {isWarm ? 'W' : setNumber}{side && <div className="tiny">{side}</div>}
        </button>
        <div style={{ minWidth: 0 }}>
          <div className="small bold">{target}</div>
          <div className="set-meta">{lastSet ? `Last: ${describe(lastSet, settings.units)}` : 'First time'}</div>
        </div>
        <div className="set-inputs">
          {(t === 'reps' || t === 'reps_weight' || t === 'reps_time') && (
            <><NumInput ariaLabel="Reps" value={values.reps} onChange={(v) => set({ reps: v })} placeholder={String(item.targetReps ?? '')} /><span className="unit">reps</span></>
          )}
          {t === 'reps_weight' && showWeight && (
            <NumInput ariaLabel={`Weight in ${settings.units}`} decimal className="wide"
              value={values.weight != null ? toDisplayWeight(values.weight, settings.units) : undefined}
              onChange={(v) => set({ weight: v == null ? undefined : fromDisplayWeight(v, settings.units) })}
              placeholder={settings.units} />
          )}
          {t === 'time' && (
            <>
              {!log && <button className="tick" style={{ width: 40, background: 'var(--accent-soft)', color: 'var(--accent)' }} onClick={onStartHold} aria-label="Start timer"><IconPlay width={18} height={18} /></button>}
              <NumInput ariaLabel="Seconds" value={values.seconds} onChange={(v) => set({ seconds: v })} placeholder="s" /><span className="unit">s</span>
            </>
          )}
          {t === 'distance_time' && (
            <><NumInput ariaLabel="Seconds" decimal value={values.seconds} onChange={(v) => set({ seconds: v })} placeholder="time" /><span className="unit">s</span></>
          )}
        </div>
        <button className={`tick${log ? ' on' : ''}`} onClick={tick} aria-label={log ? 'Undo set' : 'Done'}><IconCheck /></button>
      </div>
      {log && settings.askEffort && (t === 'reps' || t === 'reps_weight') && (
        <div className="chips" style={{ paddingTop: 0 }}>
          <span className="small muted" style={{ alignSelf: 'center' }}>Could have done</span>
          {[0, 1, 2, 3, 4].map((n) => (
            <button key={n} className={`chip${log.rir === n ? ' on' : ''}`} onClick={() => updateSet(log.id, { rir: n })}>{n === 4 ? '4+' : n} more</button>
          ))}
        </div>
      )}
    </>
  );
}
