import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

async function boot() {
  if (import.meta.env.VITE_PREVIEW) await (await import('./preview/boot')).prepare();
  const { default: App } = await import('./App');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void boot();
