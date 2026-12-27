import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary, watchForCrashes } from './components/ErrorBoundary';
import './lib/settings'; // applies theme + board colours before first paint
import './index.css';

watchForCrashes();

// index.html already shows the landing page (scripts/prerender.tsx). Keep it until the real one is ready.
const onLanding = ['', '#', '#/'].includes(window.location.hash);
const landing = onLanding ? import('./pages/Landing').then((m) => m.LandingPage, () => undefined) : Promise.resolve(undefined);

void landing.then((Landing) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App Landing={Landing} />
      </ErrorBoundary>
    </StrictMode>,
  );
});
