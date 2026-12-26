// Only used by `npm run build:preview` (the try-it-in-a-browser build).
// Where the browser blocks storage (for example inside a sandboxed frame), keep data in memory.

async function storageWorks(): Promise<boolean> {
  try {
    const req = indexedDB.open('__probe__');
    await new Promise<void>((resolve, reject) => {
      req.onsuccess = () => {
        req.result.close();
        resolve();
      };
      req.onerror = () => reject(req.error);
      setTimeout(() => reject(new Error('timeout')), 1500);
    });
    return true;
  } catch {
    return false;
  }
}

export async function prepare(): Promise<void> {
  if (!(await storageWorks())) {
    const { indexedDB, IDBKeyRange } = await import('fake-indexeddb');
    (globalThis as { __IDB_DEPS__?: unknown }).__IDB_DEPS__ = { indexedDB, IDBKeyRange };
  }
  const { seedDemo } = await import('./demo');
  await seedDemo();
}
