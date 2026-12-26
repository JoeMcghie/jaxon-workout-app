import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import type { BlockSection, BlockType, Exercise, Intensity, Workout, WorkoutBlock, WorkoutItem, WorkoutType } from '../../types';
import { useNav } from '../../nav';
import { useExerciseMap, useSettings } from '../../hooks';
import { NavBar, Row, Section, Segmented, Sheet, Stepper, Toggle } from '../../components/ui';
import { IconCheck, IconDown, IconPlay, IconTrash, IconUp } from '../../components/icons';
import ExercisePicker from '../../components/ExercisePicker';
import EventSheet from '../../components/EventSheet';
import { estimateMinutes } from '../../lib/duration';
import { BLOCK_LABELS, INTENSITY_LABELS, WORKOUT_TYPE_LABELS } from '../../lib/labels';
import { cloneWorkout, makeBlock, makeItem, moveInArray } from '../../lib/builder';
import { formatDuration, formatWeight, fromDisplayWeight, toDisplayWeight } from '../../lib/format';
import { uid } from '../../lib/id';
import { startSession } from '../../lib/sessions';
import { unlockAudio } from '../../lib/audio';
import { todayKey } from '../../lib/dates';
import { ask } from '../../lib/ask';

const SECTION_LABELS: Record<BlockSection, string> = { warmup: 'Warm-up', main: 'Main', cooldown: 'Cool-down' };

export function targetSummary(item: WorkoutItem, ex: Exercise | undefined, units: 'kg' | 'lb', block?: WorkoutBlock): string {
  const side = item.perSide ? ' each side' : '';
  const sets = block && block.type !== 'straight' && block.type !== 'hold' ? '' : `${item.sets} × `;
  let what = '';
  if (ex?.tracking === 'distance_time') what = `${item.targetDistance ?? ex.defaultDistance ?? 20} m`;
  else if (ex?.tracking === 'reps_time') what = `${item.targetReps ?? ''} in ${item.targetSeconds ?? 30} s`;
  else if (item.targetSeconds) what = `${item.targetSeconds} s`;
  else what = `${item.targetReps ?? 10}`;
  const weight = item.targetWeight ? ` @ ${formatWeight(item.targetWeight, units)}` : '';
  const rest = block && (block.type === 'superset' || block.type === 'circuit') ? '' : item.restSeconds ? ` · rest ${formatDuration(item.restSeconds)}` : '';
  return `${sets}${what}${side}${weight}${rest}`;
}

export default function WorkoutScreen({ id }: { id: string }) {
  const nav = useNav();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const workout = useLiveQuery(() => db.workouts.get(id), [id]);
  const [picker, setPicker] = useState<{ blockId?: string } | null>(null);
  const [swap, setSwap] = useState<{ blockId: string; itemId: string } | null>(null);
  const [editItem, setEditItem] = useState<{ blockId: string; itemId: string } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]); // item ids
  const [scheduling, setScheduling] = useState(false);

  if (!workout) return <NavBar back={nav.pop} />;
  const w = workout;
  const readOnly = w.isTemplate;
  const minutes = estimateMinutes(w, exMap);

  const save = (patch: Partial<Workout>) => db.workouts.put({ ...w, ...patch, updatedAt: Date.now() });
  const setBlocks = (blocks: WorkoutBlock[]) => save({ blocks: blocks.filter((b) => b.items.length) });
  const updateBlock = (blockId: string, fn: (b: WorkoutBlock) => WorkoutBlock) => setBlocks(w.blocks.map((b) => (b.id === blockId ? fn(b) : b)));
  const updateItem = (blockId: string, itemId: string, patch: Partial<WorkoutItem>) =>
    updateBlock(blockId, (b) => ({ ...b, items: b.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));

  const addExercises = (list: Exercise[], blockId?: string) => {
    if (blockId) updateBlock(blockId, (b) => ({ ...b, items: [...b.items, ...list.map((e) => makeItem(e, settings))] }));
    else {
      // New main blocks go before the cool-down.
      const cool = w.blocks.findIndex((b) => b.section === 'cooldown');
      const add = list.map((e) => makeBlock(e, settings));
      const blocks = cool === -1 ? [...w.blocks, ...add] : [...w.blocks.slice(0, cool), ...add, ...w.blocks.slice(cool)];
      void setBlocks(blocks);
    }
  };

  const group = (type: BlockType) => {
    const items: WorkoutItem[] = [];
    let firstIndex = -1;
    w.blocks.forEach((b, bi) => b.items.forEach((i) => { if (selected.includes(i.id)) { items.push(i); if (firstIndex < 0) firstIndex = bi; } }));
    if (items.length < 2) return;
    const rest = w.blocks.map((b) => ({ ...b, items: b.items.filter((i) => !selected.includes(i.id)) }));
    const rounds = Math.max(...items.map((i) => i.sets));
    const block: WorkoutBlock = { id: uid('b'), type, section: w.blocks[firstIndex].section, rounds, restAfterRound: type === 'circuit' ? 120 : 60, items: items.map((i) => ({ ...i, sets: 1 })) };
    rest.splice(firstIndex, 0, block);
    void setBlocks(rest);
    setSelecting(false);
    setSelected([]);
  };

  const ungroup = (b: WorkoutBlock) => {
    const i = w.blocks.findIndex((x) => x.id === b.id);
    const singles: WorkoutBlock[] = b.items.map((item) => ({ id: uid('b'), type: 'straight', section: b.section, rounds: 1, restAfterRound: 60, items: [{ ...item, sets: b.rounds }] }));
    void setBlocks([...w.blocks.slice(0, i), ...singles, ...w.blocks.slice(i + 1)]);
  };

  const copyAndEdit = async () => {
    const copy = cloneWorkout(w, w.isTemplate ? w.name : `${w.name} (copy)`);
    await db.workouts.add(copy);
    nav.pop();
    nav.push({ name: 'workout', id: copy.id });
  };

  const start = async () => {
    unlockAudio();
    await startSession(w);
  };

  const editing = editItem && w.blocks.find((b) => b.id === editItem.blockId);
  const editingItem = editing?.items.find((i) => i.id === editItem?.itemId);

  return (
    <>
      <NavBar back={nav.pop} backLabel="Workouts"
        right={!readOnly && w.blocks.length > 1 && (
          <button className="navbtn" onClick={() => { setSelecting(!selecting); setSelected([]); }}>{selecting ? 'Cancel' : 'Group'}</button>
        )} />
      <div className="scroll">
        {readOnly ? (
          <>
            <div className="large-title" style={{ fontSize: 28 }}>{w.name}</div>
            <div className="subtitle">{WORKOUT_TYPE_LABELS[w.type]} · {INTENSITY_LABELS[w.intensity]} · about {minutes} min</div>
            {w.notes && <div className="pad small">{w.notes}</div>}
          </>
        ) : (
          <Section>
            <div className="field"><label htmlFor="w-name">Name</label><input id="w-name" value={w.name} onChange={(e) => save({ name: e.target.value })} /></div>
            <div className="field"><label htmlFor="w-type">Type</label>
              <select id="w-type" value={w.type} onChange={(e) => save({ type: e.target.value as WorkoutType })}>
                {(Object.keys(WORKOUT_TYPE_LABELS) as WorkoutType[]).map((t) => <option key={t} value={t}>{WORKOUT_TYPE_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <span>How hard</span>
              <div style={{ margin: '0 -16px' }}>
                <Segmented options={(['easy', 'moderate', 'hard'] as Intensity[]).map((v) => ({ value: v, label: INTENSITY_LABELS[v] }))} value={w.intensity} onChange={(v) => save({ intensity: v })} />
              </div>
            </div>
            <Row title="Estimated time" value={`about ${minutes} min`} />
          </Section>
        )}

        <div className="pad mt">
          <div className="btn-row">
            <button className="btn" onClick={start} disabled={!w.blocks.length}><IconPlay width={16} height={16} /> Start</button>
            <button className="btn secondary" onClick={() => setScheduling(true)} disabled={!w.blocks.length}>Schedule</button>
          </div>
          {readOnly && <button className="btn grey block mt-s" onClick={copyAndEdit}>Copy and edit</button>}
        </div>

        {selecting && (
          <div className="section">
            <div className="info">Tick two or more exercises, then group them.</div>
            <div className="btn-row mt-s">
              <button className="btn small" disabled={selected.length < 2} onClick={() => group('superset')}>Superset</button>
              <button className="btn small" disabled={selected.length < 2} onClick={() => group('circuit')}>Circuit</button>
            </div>
          </div>
        )}

        {w.blocks.map((b, bi) => (
          <div key={b.id}>
            <div className="section-title" style={{ margin: '18px 16px 0', padding: '0 16px 6px' }}>
              <span>{SECTION_LABELS[b.section]} · {BLOCK_LABELS[b.type]}{b.type !== 'straight' && b.type !== 'hold' ? ` · ${b.rounds} rounds` : ''}</span>
              {!readOnly && !selecting && (
                <span style={{ display: 'flex', gap: 4 }}>
                  <button aria-label="Move block up" onClick={() => setBlocks(moveInArray(w.blocks, bi, -1))}><IconUp width={18} height={18} /></button>
                  <button aria-label="Move block down" onClick={() => setBlocks(moveInArray(w.blocks, bi, 1))}><IconDown width={18} height={18} /></button>
                </span>
              )}
            </div>
            <div className="group" style={{ margin: '0 16px' }}>
              {b.items.map((item, ii) => {
                const ex = exMap.get(item.exerciseId);
                const on = selected.includes(item.id);
                return (
                  <Row
                    key={item.id}
                    left={selecting ? <span className={`tick${on ? ' on' : ''}`} style={{ width: 30, height: 30, borderRadius: 15 }}>{on && <IconCheck width={16} height={16} />}</span> : undefined}
                    title={ex?.name ?? 'Unknown exercise'}
                    subtitle={targetSummary(item, ex, settings.units, b)}
                    onClick={
                      selecting
                        ? () => setSelected(on ? selected.filter((x) => x !== item.id) : [...selected, item.id])
                        : readOnly
                          ? () => nav.go('library', { name: 'exercise', id: item.exerciseId })
                          : () => setEditItem({ blockId: b.id, itemId: item.id })
                    }
                    right={!readOnly && !selecting && b.items.length > 1 ? (
                      <span style={{ display: 'flex' }}>
                        <button className="navbtn" style={{ padding: 4 }} aria-label="Move up" onClick={(e) => { e.stopPropagation(); updateBlock(b.id, (x) => ({ ...x, items: moveInArray(x.items, ii, -1) })); }}><IconUp width={18} height={18} /></button>
                      </span>
                    ) : undefined}
                    chevron={!selecting}
                  />
                );
              })}
              {!readOnly && !selecting && (b.type === 'superset' || b.type === 'circuit' || b.type === 'interval') && (
                <>
                  <Row title="Rounds" right={<Stepper value={b.rounds} onChange={(v) => updateBlock(b.id, (x) => ({ ...x, rounds: v }))} min={1} max={20} />} />
                  {b.type !== 'interval' && (
                    <Row title="Rest after each round" right={<Stepper value={b.restAfterRound} onChange={(v) => updateBlock(b.id, (x) => ({ ...x, restAfterRound: v }))} step={15} min={0} max={600} format={formatDuration} />} />
                  )}
                </>
              )}
              {!readOnly && !selecting && (
                <div className="btn-row" style={{ padding: '6px 16px 12px' }}>
                  {b.type !== 'interval' && <button className="btn small grey" onClick={() => setPicker({ blockId: b.id })}>Add here</button>}
                  {(b.type === 'superset' || b.type === 'circuit') && <button className="btn small grey" onClick={() => ungroup(b)}>Ungroup</button>}
                  <select className="btn small grey" value={b.section} aria-label="Part of the workout"
                    onChange={(e) => updateBlock(b.id, (x) => ({ ...x, section: e.target.value as BlockSection }))}>
                    {(Object.keys(SECTION_LABELS) as BlockSection[]).map((s) => <option key={s} value={s}>{SECTION_LABELS[s]}</option>)}
                  </select>
                </div>
              )}
            </div>
          </div>
        ))}

        {!readOnly && !selecting && (
          <div className="pad mt">
            <button className="btn secondary block" onClick={() => setPicker({})}>Add exercises</button>
          </div>
        )}
        {!readOnly && (
          <Section>
            <Row title="Duplicate workout" onClick={copyAndEdit} />
            <Row title="Delete workout" danger onClick={async () => { if (ask(`Delete "${w.name}"? Past sessions stay in History.`)) { await db.workouts.delete(w.id); nav.pop(); } }} />
          </Section>
        )}
      </div>

      <ExercisePicker open={!!picker} onClose={() => setPicker(null)} onAdd={(list) => addExercises(list, picker?.blockId)} />
      <ExercisePicker single open={!!swap} onClose={() => setSwap(null)}
        onAdd={([ex]) => { if (swap && ex) updateItem(swap.blockId, swap.itemId, { ...makeItem(ex, settings), id: swap.itemId }); setSwap(null); }} />
      {editing && editingItem && (
        <TargetsSheet
          block={editing}
          item={editingItem}
          ex={exMap.get(editingItem.exerciseId)}
          exMap={exMap}
          units={settings.units}
          onClose={() => setEditItem(null)}
          onChange={(patch) => updateItem(editing.id, editingItem.id, patch)}
          onSwap={() => { setSwap({ blockId: editing.id, itemId: editingItem.id }); setEditItem(null); }}
          onSwapTo={(ex) => { updateItem(editing.id, editingItem.id, { exerciseId: ex.id, perSide: ex.perSide }); }}
          onDuplicate={() => { updateBlock(editing.id, (x) => ({ ...x, items: [...x.items, { ...editingItem, id: uid('i') }] })); setEditItem(null); }}
          onDelete={() => { updateBlock(editing.id, (x) => ({ ...x, items: x.items.filter((i) => i.id !== editingItem.id) })); setEditItem(null); }}
        />
      )}
      {scheduling && <EventSheet date={todayKey()} workout={w} onClose={() => setScheduling(false)} />}
    </>
  );
}

function TargetsSheet({
  block, item, ex, exMap, units, onClose, onChange, onSwap, onSwapTo, onDuplicate, onDelete,
}: {
  block: WorkoutBlock;
  item: WorkoutItem;
  ex: Exercise | undefined;
  exMap: Map<string, Exercise>;
  units: 'kg' | 'lb';
  onClose: () => void;
  onChange: (p: Partial<WorkoutItem>) => void;
  onSwap: () => void;
  onSwapTo: (ex: Exercise) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const grouped = block.type === 'superset' || block.type === 'circuit' || block.type === 'interval';
  const t = ex?.tracking;
  const easier = ex?.easierId ? exMap.get(ex.easierId) : undefined;
  const harder = ex?.harderId ? exMap.get(ex.harderId) : undefined;
  return (
    <Sheet open onClose={onClose} title={ex?.name ?? 'Exercise'} left={<span />} right={<button className="navbtn bold" onClick={onClose}>Done</button>}>
      <Section title="Targets">
        {!grouped && <Row title="Sets" right={<Stepper value={item.sets} onChange={(v) => onChange({ sets: v })} min={1} max={10} />} />}
        {(t === 'reps' || t === 'reps_weight' || t === 'reps_time') && (
          <Row title={t === 'reps_time' ? 'Target reps' : 'Reps'} right={<Stepper value={item.targetReps ?? 10} onChange={(v) => onChange({ targetReps: v })} min={1} max={100} />} />
        )}
        {(t === 'time' || t === 'reps_time') && (
          <Row title={t === 'reps_time' ? 'Time cap' : 'Hold time'} right={<Stepper value={item.targetSeconds ?? 30} onChange={(v) => onChange({ targetSeconds: v })} step={5} min={5} max={600} format={(v) => `${v} s`} />} />
        )}
        {t === 'distance_time' && (
          <Row title="Distance" right={<Stepper value={item.targetDistance ?? 20} onChange={(v) => onChange({ targetDistance: v })} step={5} min={5} max={2000} format={(v) => `${v} m`} />} />
        )}
        {t === 'reps_weight' && (
          <Row title="Target weight" subtitle="Leave at 0 to use last time's weight"
            right={<Stepper value={item.targetWeight ? toDisplayWeight(item.targetWeight, units) : 0} onChange={(v) => onChange({ targetWeight: v ? fromDisplayWeight(v, units) : undefined })} step={units === 'kg' ? 1 : 2.5} min={0} max={300} format={(v) => (v ? `${v} ${units}` : '—')} />} />
        )}
        {!(block.type === 'superset' || block.type === 'circuit') && (
          <Row title={block.type === 'interval' ? 'Rest between reps' : 'Rest between sets'} right={<Stepper value={item.restSeconds} onChange={(v) => onChange({ restSeconds: v })} step={15} min={0} max={600} format={formatDuration} />} />
        )}
        <Row title="Each side separately" right={<Toggle checked={item.perSide} onChange={(v) => onChange({ perSide: v })} />} />
      </Section>
      <Section title="Notes">
        <div className="field stack"><textarea placeholder="Tempo, cues, anything" value={item.notes ?? ''} onChange={(e) => onChange({ notes: e.target.value || undefined })} /></div>
      </Section>
      <Section>
        {easier && <Row title={`Easier: ${easier.name}`} onClick={() => onSwapTo(easier)} accent />}
        {harder && <Row title={`Harder: ${harder.name}`} onClick={() => onSwapTo(harder)} accent />}
        <Row title="Swap for another exercise" onClick={onSwap} chevron />
        <Row title="Duplicate" onClick={onDuplicate} />
        <Row title="Remove from workout" danger left={<IconTrash width={18} height={18} style={{ color: 'var(--danger)' }} />} onClick={onDelete} />
      </Section>
    </Sheet>
  );
}
