import { useEffect, useRef, useState } from 'react';
import type { Rest, Settings } from '../types';
import { beep, playAlarm, speak, unlockAudio } from '../lib/audio';
import { keepAwake } from '../lib/wakelock';
import { formatClock } from '../lib/format';
import { useNow } from '../hooks';
import { Sheet, Stepper } from './ui';

export function Ring({ fraction, color = 'var(--accent)' }: { fraction: number; color?: string }) {
  const r = 45;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--card-2)" strokeWidth="7" />
      <circle
        cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, fraction)))}
        style={{ transition: 'stroke-dashoffset 0.25s linear' }}
      />
    </svg>
  );
}

/** Plays countdown beeps as a timer passes 10 s and 3-2-1, once per timer. */
function useCountdownBeeps(key: string | number, remaining: number, settings: Settings, active: boolean) {
  const fired = useRef(new Set<string>());
  useEffect(() => {
    fired.current = new Set();
  }, [key]);
  useEffect(() => {
    if (!active || settings.countdownBeeps === 'off') return;
    const s = Math.ceil(remaining);
    const mark = (name: string, fn: () => void) => {
      if (!fired.current.has(name)) {
        fired.current.add(name);
        fn();
      }
    };
    if (settings.countdownBeeps === 'last10and3' && s === 10 && remaining > 9.3) mark('10', () => beep('soft'));
    if (s >= 1 && s <= 3) mark(String(s), () => beep('tick'));
  }, [remaining, settings.countdownBeeps, active]);
}

/**
 * Rest timer: large countdown, -15/+15/Skip, beeps, then a loud alarm and a full-screen
 * flash at zero that repeats every 5 s (up to 3 times) until dismissed.
 * Time is worked out from the saved end time, so it stays right after the screen locks.
 */
export function RestOverlay({
  rest,
  settings,
  onChange,
  onEnd,
  nextLabel,
}: {
  rest: Rest;
  settings: Settings;
  onChange: (r: Rest) => void;
  onEnd: () => void;
  nextLabel?: string;
}) {
  const now = useNow(200);
  const remaining = (rest.endsAt - now) / 1000;
  const done = remaining <= 0;
  const [custom, setCustom] = useState(false);
  const [customSecs, setCustomSecs] = useState(rest.total);
  const alarms = useRef(0);
  const pressTimer = useRef<number>(undefined);

  useCountdownBeeps(rest.startedAt, remaining, settings, !done);

  useEffect(() => {
    alarms.current = 0;
  }, [rest.endsAt]);
  useEffect(() => {
    if (!done) return;
    const ring = () => {
      if (alarms.current >= 3) return;
      alarms.current += 1;
      playAlarm(settings.alarmSound);
      if (settings.voiceCues && alarms.current === 1) speak(nextLabel ? `Rest over. ${nextLabel}` : 'Rest over');
    };
    // If the phone was locked and the rest ended long ago, just show it, don't blast.
    if (-remaining < 15) ring();
    const id = setInterval(ring, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const adjust = (delta: number) => {
    const endsAt = Math.max(Date.now() + 1000, rest.endsAt + delta * 1000);
    onChange({ ...rest, endsAt, total: Math.max(1, rest.total + delta) });
  };

  return (
    <div className={`timer-overlay${done ? ' flash' : ''}`} onClick={done ? onEnd : undefined}>
      <div className="timer-label">{done ? 'Rest over' : rest.label}</div>
      <div className="ring-wrap"
        onPointerDown={() => { pressTimer.current = window.setTimeout(() => { setCustomSecs(rest.total); setCustom(true); }, 600); }}
        onPointerUp={() => clearTimeout(pressTimer.current)}
        onPointerLeave={() => clearTimeout(pressTimer.current)}
      >
        {!done && <Ring fraction={remaining / rest.total} />}
        <div className="timer-big">{done ? '0:00' : formatClock(remaining)}</div>
      </div>
      {nextLabel && <div className="timer-label">Next: {nextLabel}</div>}
      {done ? (
        <div className="timer-controls">
          <button className="btn huge" onClick={onEnd}>Go</button>
        </div>
      ) : (
        <>
          <div className="timer-controls">
            <button className="btn grey" onClick={() => adjust(-15)}>−15 s</button>
            <button className="btn grey" onClick={() => adjust(15)}>+15 s</button>
          </div>
          <div className="timer-controls" style={{ marginTop: 10 }}>
            <button className="btn secondary" onClick={onEnd}>Skip rest</button>
          </div>
          <div className="tiny muted mt">Press and hold the time to set your own.</div>
        </>
      )}
      <Sheet open={custom} onClose={() => setCustom(false)} title="Rest time"
        right={<button className="navbtn bold" onClick={() => { onChange({ ...rest, total: customSecs, startedAt: Date.now(), endsAt: Date.now() + customSecs * 1000 }); setCustom(false); }}>Set</button>}>
        <div className="card section center">
          <Stepper value={customSecs} onChange={setCustomSecs} step={15} min={15} max={600} format={formatClock} />
        </div>
      </Sheet>
    </div>
  );
}

export interface HoldResult { side?: 'L' | 'R'; seconds: number }

/** Timed holds (planks, stretches): 3-2-1 lead-in, countdown ring, automatic switch to the other side. */
export function HoldTimer({
  seconds,
  perSide,
  label,
  settings,
  onComplete,
  onCancel,
}: {
  seconds: number;
  perSide: boolean;
  label: string;
  settings: Settings;
  onComplete: (results: HoldResult[]) => void;
  onCancel: () => void;
}) {
  const sides: (('L' | 'R') | undefined)[] = perSide ? ['L', 'R'] : [undefined];
  const [sideIdx, setSideIdx] = useState(0);
  const [phase, setPhase] = useState<'lead' | 'run' | 'paused'>('lead');
  const [phaseStart, setPhaseStart] = useState(Date.now());
  const [banked, setBanked] = useState(0); // seconds done before a pause
  const results = useRef<HoldResult[]>([]);
  const now = useNow(100);

  const elapsedRun = phase === 'run' ? banked + (now - phaseStart) / 1000 : banked;
  const leadLeft = 3 - (now - phaseStart) / 1000;
  const remaining = seconds - elapsedRun;

  useCountdownBeeps(`${sideIdx}-${phase}`, phase === 'lead' ? leadLeft : remaining, settings, phase !== 'paused');

  const finishSide = (held: number) => {
    results.current = [...results.current, { side: sides[sideIdx], seconds: Math.round(held) }];
    if (sideIdx + 1 < sides.length) {
      playAlarm('chime');
      if (settings.voiceCues) speak('Switch sides');
      setSideIdx(sideIdx + 1);
      setBanked(0);
      setPhase('lead');
      setPhaseStart(Date.now());
    } else {
      playAlarm(settings.alarmSound);
      onComplete(results.current);
    }
  };

  useEffect(() => {
    if (phase === 'lead' && leadLeft <= 0) {
      beep('go');
      setPhase('run');
      setPhaseStart(Date.now());
    } else if (phase === 'run' && remaining <= 0) {
      finishSide(seconds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const side = sides[sideIdx];
  return (
    <div className="timer-overlay">
      <div className="timer-label">{label}{side ? ` · ${side === 'L' ? 'Left' : 'Right'} side` : ''}</div>
      <div className="ring-wrap">
        <Ring fraction={phase === 'lead' ? 1 : remaining / seconds} color={phase === 'lead' ? 'var(--amber)' : 'var(--accent)'} />
        <div className="timer-big">{phase === 'lead' ? Math.max(1, Math.ceil(leadLeft)) : formatClock(remaining)}</div>
      </div>
      <div className="timer-label">{phase === 'lead' ? 'Get ready' : phase === 'paused' ? 'Paused' : 'Hold it'}</div>
      <div className="timer-controls">
        <button className="btn grey" onClick={onCancel}>Cancel</button>
        {phase === 'run' && <button className="btn secondary" onClick={() => { setBanked(elapsedRun); setPhase('paused'); }}>Pause</button>}
        {phase === 'paused' && <button className="btn secondary" onClick={() => { setPhaseStart(Date.now()); setPhase('run'); }}>Resume</button>}
        {phase !== 'lead' && <button className="btn" onClick={() => finishSide(elapsedRun)}>Stop here</button>}
      </div>
    </div>
  );
}

export interface RoundResult { seconds: number }

/**
 * Interval mode for sprints and conditioning. Work is a countdown when it has a time,
 * otherwise a stopwatch he stops at the line (so sprint times get logged). Rest is a countdown.
 */
export function IntervalRunner({
  rounds,
  workSeconds,
  restSeconds,
  label,
  settings,
  startRound = 0,
  onRound,
  onComplete,
  onCancel,
}: {
  rounds: number;
  workSeconds?: number;
  restSeconds: number;
  label: string;
  settings: Settings;
  startRound?: number;
  onRound?: (index: number, r: RoundResult) => void;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const [round, setRound] = useState(startRound);
  const [phase, setPhase] = useState<'lead' | 'work' | 'rest'>('lead');
  const [phaseStart, setPhaseStart] = useState(Date.now());
  const now = useNow(100);
  const t = (now - phaseStart) / 1000;
  const remaining = phase === 'lead' ? 3 - t : phase === 'work' ? (workSeconds ?? Infinity) - t : restSeconds - t;

  useCountdownBeeps(`${round}-${phase}`, remaining, settings, Number.isFinite(remaining));

  const go = (p: typeof phase) => {
    setPhase(p);
    setPhaseStart(Date.now());
  };
  const endWork = (secs: number) => {
    onRound?.(round, { seconds: Math.round(secs * 100) / 100 });
    if (round + 1 >= rounds) {
      playAlarm(settings.alarmSound);
      onComplete();
      return;
    }
    if (settings.voiceCues) speak('Rest');
    go('rest');
  };

  useEffect(() => {
    if (phase === 'lead' && remaining <= 0) {
      beep('go');
      if (settings.voiceCues) speak('Go');
      go('work');
    } else if (phase === 'work' && workSeconds && remaining <= 0) {
      endWork(workSeconds);
    } else if (phase === 'rest' && remaining <= 0) {
      playAlarm(settings.alarmSound);
      setRound(round + 1);
      go('lead');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const total = phase === 'rest' ? restSeconds : phase === 'lead' ? 3 : workSeconds;
  return (
    <div className="timer-overlay">
      <div className="timer-label">{label}</div>
      <div className="bold mt-s">Round {round + 1} of {rounds}</div>
      <div className={`phase ${phase === 'work' ? 'work' : 'rest'} mt`}>{phase === 'lead' ? 'Ready' : phase === 'work' ? 'Go!' : 'Rest'}</div>
      <div className="ring-wrap">
        {total && Number.isFinite(remaining) && <Ring fraction={remaining / total} color={phase === 'work' ? 'var(--red)' : 'var(--green)'} />}
        <div className="timer-big">
          {phase === 'lead' ? Math.max(1, Math.ceil(remaining)) : phase === 'work' && !workSeconds ? t.toFixed(1) : formatClock(remaining)}
        </div>
      </div>
      {phase === 'work' && !workSeconds && <div className="timer-label">Tap Finished as you cross the line</div>}
      <div className="timer-controls">
        <button className="btn grey" onClick={onCancel}>Stop</button>
        {phase === 'work' && !workSeconds && <button className="btn huge" onClick={() => endWork(t)}>Finished</button>}
        {phase === 'work' && workSeconds && <button className="btn secondary" onClick={() => endWork(t)}>End early</button>}
        {phase === 'rest' && <button className="btn secondary" onClick={() => { setRound(round + 1); go('lead'); }}>Skip rest</button>}
      </div>
    </div>
  );
}

/** Stand-alone timer from the Today tab, for field work. */
export function StandaloneTimer({ open, onClose, settings }: { open: boolean; onClose: () => void; settings: Settings }) {
  const [mode, setMode] = useState<'rest' | 'interval'>('rest');
  const [rest, setRest] = useState<Rest>();
  const [running, setRunning] = useState(false);
  const [work, setWork] = useState(30);
  const [restSecs, setRestSecs] = useState(30);
  const [rounds, setRounds] = useState(6);

  useEffect(() => {
    if (!settings.keepAwake) return;
    keepAwake(Boolean(rest || running));
    return () => keepAwake(false);
  }, [rest, running, settings.keepAwake]);

  const startRest = (s: number) => {
    unlockAudio();
    const t = Date.now();
    setRest({ startedAt: t, endsAt: t + s * 1000, total: s, label: 'Timer' });
  };

  if (rest) return <RestOverlay rest={rest} settings={settings} onChange={setRest} onEnd={() => setRest(undefined)} />;
  if (running)
    return (
      <IntervalRunner rounds={rounds} workSeconds={work} restSeconds={restSecs} label="Intervals" settings={settings}
        onComplete={() => setRunning(false)} onCancel={() => setRunning(false)} />
    );

  return (
    <Sheet open={open} onClose={onClose} title="Timer" left={<button className="navbtn" onClick={onClose}>Done</button>}>
      <div className="mt-s">
        <div className="segmented">
          <button className={mode === 'rest' ? 'on' : ''} onClick={() => setMode('rest')}>Countdown</button>
          <button className={mode === 'interval' ? 'on' : ''} onClick={() => setMode('interval')}>Intervals</button>
        </div>
      </div>
      {mode === 'rest' ? (
        <div className="section">
          <div className="btn-row">
            {[30, 60, 90, 120].map((s) => (
              <button key={s} className="btn grey" onClick={() => startRest(s)}>{s < 120 ? `${s} s` : '2 min'}</button>
            ))}
          </div>
          <div className="btn-row mt-s">
            {[180, 300].map((s) => (
              <button key={s} className="btn grey" onClick={() => startRest(s)}>{s / 60} min</button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="section">
            <div className="group">
              <div className="row"><div className="row-main">Work</div><Stepper value={work} onChange={setWork} step={5} min={5} max={600} format={formatClock} /></div>
              <div className="row"><div className="row-main">Rest</div><Stepper value={restSecs} onChange={setRestSecs} step={5} min={5} max={600} format={formatClock} /></div>
              <div className="row"><div className="row-main">Rounds</div><Stepper value={rounds} onChange={setRounds} min={1} max={30} /></div>
            </div>
          </div>
          <div className="pad mt"><button className="btn block" onClick={() => { unlockAudio(); setRunning(true); }}>Start</button></div>
        </>
      )}
      <div className="section-footer pad mt">The screen stays on while a timer runs. On iPhone a web app can't sound an alarm with the screen locked.</div>
    </Sheet>
  );
}
