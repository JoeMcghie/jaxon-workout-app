// Keeps the screen on during a session. A web app on iPhone stops running when the
// screen locks, so this is what keeps the rest timer and alarm working between sets.
// Screen Wake Lock is supported in Safari on iPhone from iOS 16.4.

let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function request() {
  if (!wanted || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    /* denied, e.g. low power mode */
  }
}

function onVisibility() {
  if (document.visibilityState === 'visible' && wanted && !sentinel) void request();
}

export function keepAwake(on: boolean): void {
  wanted = on;
  if (on) {
    document.addEventListener('visibilitychange', onVisibility);
    void request();
  } else {
    document.removeEventListener('visibilitychange', onVisibility);
    void sentinel?.release();
    sentinel = null;
  }
}

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;
