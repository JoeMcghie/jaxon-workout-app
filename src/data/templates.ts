import type { BlockSection, BlockType, Intensity, Workout, WorkoutBlock, WorkoutItem, WorkoutType } from '../types';
import { STARTER_EXERCISES } from './exercises';

// Ready-made soccer sessions. Jaxon can copy any of them and edit the copy.

const byId = new Map(STARTER_EXERCISES.map((e) => [e.id, e]));

type ItemOpts = Partial<Pick<WorkoutItem, 'targetReps' | 'targetSeconds' | 'targetDistance' | 'restSeconds' | 'notes'>>;

let counter = 0;
const nextId = (p: string) => `${p}${++counter}`;

function it(exerciseId: string, sets: number, opts: ItemOpts = {}): WorkoutItem {
  const ex = byId.get(exerciseId);
  if (!ex) throw new Error(`Template uses unknown exercise ${exerciseId}`);
  return {
    id: nextId('ti'),
    exerciseId,
    sets,
    targetReps: opts.targetReps ?? (ex.tracking === 'reps' || ex.tracking === 'reps_weight' || ex.tracking === 'reps_time' ? ex.defaultReps : undefined),
    targetSeconds: opts.targetSeconds ?? (ex.tracking === 'time' || ex.tracking === 'reps_time' ? ex.defaultSeconds : undefined),
    targetDistance: opts.targetDistance ?? ex.defaultDistance,
    restSeconds: opts.restSeconds ?? ex.defaultRest,
    perSide: ex.perSide,
    notes: opts.notes,
  };
}

function blk(type: BlockType, section: BlockSection, items: WorkoutItem[], rounds = 1, restAfterRound = 0): WorkoutBlock {
  return { id: nextId('tb'), type, section, rounds, restAfterRound, items };
}

function tpl(id: string, name: string, type: WorkoutType, intensity: Intensity, blocks: WorkoutBlock[], notes: string): Omit<Workout, 'createdAt' | 'updatedAt'> {
  return { id, name, type, intensity, blocks, notes, isTemplate: true, createdBy: 'app' };
}

// A short general warm-up used at the start of gym sessions.
const quickWarmup = () =>
  blk('circuit', 'warmup', [
    it('jog-easy', 1, { targetSeconds: 120, restSeconds: 0 }),
    it('leg-swings', 1, { restSeconds: 0 }),
    it('walking-lunge', 1, { restSeconds: 0 }),
    it('band-lateral-walk', 1, { restSeconds: 0 }),
  ], 1, 30);

const coolDown = () =>
  blk('hold', 'cooldown', [
    it('hip-flexor-stretch', 1, { targetSeconds: 30 }),
    it('hamstring-stretch', 1, { targetSeconds: 30 }),
    it('calf-stretch', 1, { targetSeconds: 30 }),
  ]);

export const TEMPLATES: Omit<Workout, 'createdAt' | 'updatedAt'>[] = [
  tpl('tpl-injury-prevention', 'Injury prevention warm-up', 'injury_prevention', 'easy', [
    blk('circuit', 'warmup', [
      it('jog-easy', 1, { targetSeconds: 60, restSeconds: 0 }),
      it('jog-hip-out', 1, { restSeconds: 0 }),
      it('jog-hip-in', 1, { restSeconds: 0 }),
      it('high-knees', 1, { restSeconds: 0 }),
      it('carioca', 1, { restSeconds: 0 }),
    ], 1, 20),
    blk('straight', 'main', [
      it('nordic-partial', 2, { targetReps: 3, restSeconds: 45 }),
      it('copenhagen-short', 2, { targetSeconds: 15, restSeconds: 20 }),
      it('sl-balance-reach', 1, { targetReps: 5, restSeconds: 15 }),
      it('squat-jump', 2, { targetReps: 5, restSeconds: 30 }),
    ]),
    blk('straight', 'cooldown', [
      it('a-skips', 1, { restSeconds: 15 }),
      it('accel-10', 3, { restSeconds: 45, notes: 'About 80% effort' }),
    ]),
  ], 'An 8 to 12 minute warm-up in the style of Perform+ and FIFA 11+: running drills, strength and balance, then build-up runs. Do it before training at least twice a week.'),

  tpl('tpl-lower-a', 'Lower body strength A', 'strength', 'moderate', [
    quickWarmup(),
    blk('straight', 'main', [
      it('goblet-squat', 3, { targetReps: 10, restSeconds: 90 }),
      it('db-rdl', 3, { targetReps: 10, restSeconds: 90 }),
    ]),
    blk('superset', 'main', [it('split-squat', 1, { targetReps: 8 }), it('plank', 1, { targetSeconds: 30 })], 3, 60),
    blk('straight', 'main', [it('nordic', 2, { targetReps: 4, restSeconds: 90 })]),
    coolDown(),
  ], 'Squat, hinge and single-leg work, plus Nordic curls for hamstring protection.'),

  tpl('tpl-lower-b', 'Lower body strength B', 'strength', 'moderate', [
    quickWarmup(),
    blk('straight', 'main', [
      it('db-step-up', 3, { targetReps: 8, restSeconds: 90 }),
      it('sl-glute-bridge', 3, { targetReps: 10, restSeconds: 60 }),
      it('lateral-lunge', 2, { targetReps: 8, restSeconds: 60 }),
    ]),
    blk('superset', 'main', [it('sl-calf-raise', 1, { targetReps: 12 }), it('copenhagen-short', 1, { targetSeconds: 20 })], 3, 60),
    coolDown(),
  ], 'Single-leg strength, glutes, calves and groin.'),

  tpl('tpl-upper-core', 'Upper body and core', 'strength', 'moderate', [
    blk('circuit', 'warmup', [it('band-pull-apart', 1, { restSeconds: 0 }), it('cat-cow', 1, { restSeconds: 0 }), it('bird-dog', 1, { restSeconds: 0 })], 1, 30),
    blk('superset', 'main', [it('pushup', 1, { targetReps: 10 }), it('inverted-row', 1, { targetReps: 8 })], 3, 75),
    blk('superset', 'main', [it('db-shoulder-press', 1, { targetReps: 10 }), it('band-face-pull', 1, { targetReps: 15 })], 2, 60),
    blk('circuit', 'main', [it('dead-bug', 1), it('pallof-press', 1), it('side-plank', 1, { targetSeconds: 25 })], 2, 60),
  ], 'Push, pull and trunk strength to hold off challenges.'),

  tpl('tpl-speed-agility', 'Speed and agility', 'speed', 'hard', [
    blk('circuit', 'warmup', [
      it('jog-easy', 1, { targetSeconds: 180, restSeconds: 0 }),
      it('a-skips', 1, { restSeconds: 0 }),
      it('high-knees', 1, { restSeconds: 0 }),
      it('leg-swings', 1, { restSeconds: 0 }),
    ], 1, 60),
    blk('interval', 'main', [it('accel-10', 1, { restSeconds: 60 })], 4),
    blk('interval', 'main', [it('5-10-5', 1, { restSeconds: 90 })], 4),
    blk('interval', 'main', [it('sprint-30', 1, { restSeconds: 150 })], 3),
    coolDown(),
  ], 'Short, fast and fully rested. Quality over quantity: stop if times drop off a lot.'),

  tpl('tpl-plyo', 'Plyometrics', 'speed', 'moderate', [
    quickWarmup(),
    blk('straight', 'main', [
      it('snap-down', 2, { targetReps: 5, restSeconds: 45 }),
      it('pogo-hops', 2, { restSeconds: 60 }),
      it('box-jump', 3, { targetReps: 5, restSeconds: 90 }),
      it('lateral-bound', 3, { targetReps: 5, restSeconds: 90 }),
    ]),
    coolDown(),
  ], 'Landing skill first, then jumps. Keep total jumps modest, and lower them during growth spurts.'),

  tpl('tpl-repeated-sprint', 'Repeated-sprint conditioning', 'conditioning', 'hard', [
    blk('circuit', 'warmup', [it('jog-easy', 1, { targetSeconds: 300, restSeconds: 0 }), it('a-skips', 1, { restSeconds: 0 }), it('accel-10', 1, { restSeconds: 0 })], 2, 60),
    blk('interval', 'main', [it('repeated-sprints', 1, { targetDistance: 30, restSeconds: 25 })], 6),
    blk('interval', 'main', [it('repeated-sprints', 1, { targetDistance: 30, restSeconds: 25 })], 6),
    coolDown(),
  ], 'Two sets of 6 x 30 m with a walk back, 3 minutes between sets. Builds the ability to repeat sprints late in a game.'),

  tpl('tpl-recovery', 'Recovery and mobility', 'mobility', 'easy', [
    blk('hold', 'main', [
      it('foam-roll-quads', 1, { targetSeconds: 45 }),
      it('foam-roll-calves', 1, { targetSeconds: 45 }),
    ]),
    blk('circuit', 'main', [it('cat-cow', 1), it('worlds-greatest', 1), it('hip-90-90', 1), it('adductor-rockback', 1), it('ankle-knee-wall', 1)], 1, 0),
    blk('hold', 'cooldown', [
      it('hip-flexor-stretch', 1, { targetSeconds: 30 }),
      it('hamstring-stretch', 1, { targetSeconds: 30 }),
      it('figure-4-stretch', 1, { targetSeconds: 30 }),
      it('quad-stretch', 1, { targetSeconds: 30 }),
    ]),
  ], 'Easy 20 minutes for the day after a match or a hard session.'),

  tpl('tpl-preseason', 'Pre-season full body', 'mixed', 'hard', [
    quickWarmup(),
    blk('straight', 'main', [it('box-jump', 3, { targetReps: 4, restSeconds: 90 })]),
    blk('superset', 'main', [it('goblet-squat', 1, { targetReps: 10 }), it('pushup', 1, { targetReps: 10 })], 3, 90),
    blk('superset', 'main', [it('db-rdl', 1, { targetReps: 10 }), it('inverted-row', 1, { targetReps: 8 })], 3, 90),
    blk('interval', 'main', [it('tempo-runs', 1, { restSeconds: 45 })], 6),
    coolDown(),
  ], 'Strength, power and running base for the weeks before the season starts.'),

  tpl('tpl-in-season', 'In-season maintenance', 'strength', 'moderate', [
    quickWarmup(),
    blk('superset', 'main', [it('goblet-squat', 1, { targetReps: 8 }), it('pallof-press', 1, { targetReps: 8 })], 2, 75),
    blk('superset', 'main', [it('sl-rdl', 1, { targetReps: 8 }), it('pushup', 1, { targetReps: 10 })], 2, 75),
    blk('straight', 'main', [it('nordic-partial', 2, { targetReps: 4, restSeconds: 60 }), it('copenhagen-short', 2, { targetSeconds: 15, restSeconds: 30 })]),
    coolDown(),
  ], 'About 30 minutes. Keeps strength through the season without leaving the legs heavy. Best on match day minus 3 or earlier.'),
];
