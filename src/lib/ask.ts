/** Yes/no question before something that can't be undone. */
export function ask(message: string): boolean {
  // Claude's preview frame blocks confirm() dialogs, so the preview build skips them.
  if (import.meta.env.VITE_PREVIEW) return true;
  return window.confirm(message);
}
