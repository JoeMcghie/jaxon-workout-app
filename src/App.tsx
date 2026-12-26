import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db, ensureSeeded } from './db';
import { NavContext, type Nav, type Route, type Tab } from './nav';
import { useSettings } from './hooks';
import { IconBook, IconCalendar, IconChart, IconDumbbell, IconToday } from './components/icons';
import { setSoundMode } from './lib/audio';
import TodayScreen from './screens/today/TodayScreen';
import SettingsScreen from './screens/settings/SettingsScreen';
import Onboarding from './screens/settings/Onboarding';
import CalendarScreen from './screens/calendar/CalendarScreen';
import DayScreen from './screens/calendar/DayScreen';
import WorkoutsScreen from './screens/workouts/WorkoutsScreen';
import WorkoutScreen from './screens/workouts/WorkoutScreen';
import LibraryScreen from './screens/library/LibraryScreen';
import ExerciseScreen from './screens/library/ExerciseScreen';
import ProgressScreen from './screens/progress/ProgressScreen';
import HistoryScreen from './screens/progress/HistoryScreen';
import SessionDetailScreen from './screens/progress/SessionDetailScreen';
import ExerciseProgressScreen from './screens/progress/ExerciseProgressScreen';
import SessionScreen from './screens/session/SessionScreen';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Today', icon: <IconToday /> },
  { id: 'calendar', label: 'Calendar', icon: <IconCalendar /> },
  { id: 'workouts', label: 'Workouts', icon: <IconDumbbell /> },
  { id: 'library', label: 'Library', icon: <IconBook /> },
  { id: 'progress', label: 'Progress', icon: <IconChart /> },
];

function renderRoute(r: Route): ReactNode {
  switch (r.name) {
    case 'today': return <TodayScreen />;
    case 'settings': return <SettingsScreen />;
    case 'calendar': return <CalendarScreen />;
    case 'day': return <DayScreen date={r.date} />;
    case 'workouts': return <WorkoutsScreen />;
    case 'workout': return <WorkoutScreen id={r.id} />;
    case 'library': return <LibraryScreen />;
    case 'exercise': return <ExerciseScreen id={r.id} />;
    case 'progress': return <ProgressScreen />;
    case 'history': return <HistoryScreen />;
    case 'sessionDetail': return <SessionDetailScreen id={r.id} />;
    case 'exerciseProgress': return <ExerciseProgressScreen id={r.id} />;
  }
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    ensureSeeded()
      .then(() => setReady(true))
      .catch((e) => setError(String(e?.message ?? e)));
    // Ask the browser not to clear this app's data when space is low.
    void navigator.storage?.persist?.();
  }, []);

  const settings = useSettings();
  const settingsLoaded = useLiveQuery(() => db.settings.get('app'), [], null);
  const active = useLiveQuery(() => db.active.get('current'), []);
  useEffect(() => setSoundMode(settings.soundMode), [settings.soundMode]);

  const [tab, setTab] = useState<Tab>('today');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({
    today: [{ name: 'today' }],
    calendar: [{ name: 'calendar' }],
    workouts: [{ name: 'workouts' }],
    library: [{ name: 'library' }],
    progress: [{ name: 'progress' }],
  });

  const nav = useMemo<Nav>(
    () => ({
      tab,
      push: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })),
      pop: () => setStacks((s) => ({ ...s, [tab]: s[tab].length > 1 ? s[tab].slice(0, -1) : s[tab] })),
      go: (t, r) => {
        setTab(t);
        if (r) setStacks((s) => ({ ...s, [t]: [s[t][0], r] }));
      },
    }),
    [tab],
  );

  const onTab = (t: Tab) => {
    // Tapping the current tab again goes back to its first screen, like iOS.
    if (t === tab) setStacks((s) => ({ ...s, [t]: [s[t][0]] }));
    setTab(t);
  };

  if (error)
    return (
      <div className="empty" style={{ paddingTop: 80 }}>
        <p>The app could not open its storage on this phone.</p>
        <p className="small">{error}</p>
        <p className="small">If you are in a Private Browsing tab, open it in a normal tab instead.</p>
      </div>
    );
  if (!ready || settingsLoaded === null) return null;
  if (!settings.onboarded) return <Onboarding />;

  return (
    <NavContext.Provider value={nav}>
      <div className="app">
        <div className="tab-pages">
          {TABS.map(({ id }) =>
            stacks[id].map((route, i) => (
              <div key={`${id}-${i}-${route.name}`} className="page" hidden={id !== tab || i !== stacks[id].length - 1}>
                {renderRoute(route)}
              </div>
            )),
          )}
        </div>
        <nav className="tabbar">
          {TABS.map((t) => (
            <button key={t.id} className={`tab${t.id === tab ? ' active' : ''}`} onClick={() => onTab(t.id)}>
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
        {active && <SessionScreen active={active} />}
        <UpdatePrompt />
      </div>
    </NavContext.Provider>
  );
}

/** Shows when a new version has been published, so Jaxon can reload into it. */
function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for a new version every hour while the app is open.
      if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="toast">
      <div style={{ flex: 1 }}>A new version is ready.</div>
      <button className="btn small grey" onClick={() => setNeedRefresh(false)}>
        Later
      </button>
      <button className="btn small" onClick={() => void updateServiceWorker(true)}>
        Update
      </button>
    </div>
  );
}
