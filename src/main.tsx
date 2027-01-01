import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';

// Sync persisted color preference before first paint
if (typeof window !== 'undefined' && localStorage.getItem('di_nfc_theme') === 'dark') {
  document.documentElement.classList.add('dark');
}

// Clear any leftover service worker when running in development mode
if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      void reg.unregister();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
