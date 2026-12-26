import { describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/exercises';
import { TEMPLATES } from '../data/templates';

describe('starter library', () => {
  const ids = new Set(STARTER_EXERCISES.map((e) => e.id));
  it('has 80 to 100 exercises with unique ids', () => {
    expect(STARTER_EXERCISES.length).toBeGreaterThanOrEqual(80);
    expect(STARTER_EXERCISES.length).toBeLessThanOrEqual(100);
    expect(ids.size).toBe(STARTER_EXERCISES.length);
  });
  it('gives every exercise three cues and valid easier/harder links', () => {
    for (const e of STARTER_EXERCISES) {
      expect(e.cues, e.id).toHaveLength(3);
      if (e.easierId) expect(ids.has(e.easierId), `${e.id} easier`).toBe(true);
      if (e.harderId) expect(ids.has(e.harderId), `${e.id} harder`).toBe(true);
    }
  });
  it('locks every barbell lift behind supervision', () => {
    for (const e of STARTER_EXERCISES.filter((x) => x.equipment.includes('barbell'))) expect(e.needsSupervision, e.id).toBe(true);
  });
  it('has the soccer templates, each starting with a warm-up and using known exercises', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(9);
    for (const t of TEMPLATES) {
      expect(t.blocks.length).toBeGreaterThan(0);
      for (const b of t.blocks) for (const i of b.items) expect(ids.has(i.exerciseId)).toBe(true);
    }
    for (const t of TEMPLATES.filter((x) => x.type === 'strength')) expect(t.blocks[0].section).toBe('warmup');
  });
});
