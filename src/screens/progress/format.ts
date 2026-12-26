import type { PersonalBest, Settings } from '../../types';
import { formatWeight } from '../../lib/format';

export function formatPB(p: PersonalBest, units: Settings['units']): string {
  switch (p.measure) {
    case 'max_weight': return formatWeight(p.value, units);
    case 'max_reps': return `${p.value} reps`;
    case 'max_reps_in_time': return `${p.value} reps`;
    case 'longest_hold': return `${p.value} s`;
    case 'best_time': return `${p.value.toFixed(2)} s`;
  }
}
