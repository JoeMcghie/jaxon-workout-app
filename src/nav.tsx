import { createContext, useContext } from 'react';

export type Tab = 'today' | 'calendar' | 'workouts' | 'library' | 'progress';

export type Route =
  | { name: 'today' }
  | { name: 'settings' }
  | { name: 'calendar' }
  | { name: 'day'; date: string }
  | { name: 'workouts' }
  | { name: 'workout'; id: string }
  | { name: 'library' }
  | { name: 'exercise'; id: string }
  | { name: 'progress' }
  | { name: 'history' }
  | { name: 'sessionDetail'; id: string }
  | { name: 'exerciseProgress'; id: string };

export interface Nav {
  tab: Tab;
  push: (r: Route) => void;
  pop: () => void;
  /** Switch tab and optionally open a screen there. */
  go: (tab: Tab, r?: Route) => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav outside NavContext');
  return n;
}
