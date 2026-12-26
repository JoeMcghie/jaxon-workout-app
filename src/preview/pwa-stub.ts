// The preview has no service worker, so the update prompt never shows.
import { useState } from 'react';

export function useRegisterSW(_opts?: unknown) {
  const needRefresh = useState(false);
  const offlineReady = useState(false);
  return { needRefresh, offlineReady, updateServiceWorker: async (_reload?: boolean) => {} };
}
