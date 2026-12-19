import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppStoreProvider } from './store/AppStore';
import { TimerProvider } from './store/timer';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppStoreProvider>
      <TimerProvider>
        <App />
      </TimerProvider>
    </AppStoreProvider>
  </StrictMode>,
);

// Offline-Fähigkeit (nur im gebauten Zustand, nicht im Entwicklungsmodus)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* ohne Service Worker läuft die App trotzdem */
    });
  });
}
