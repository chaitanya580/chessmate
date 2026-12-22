import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary, watchForCrashes } from './components/ErrorBoundary';
import './lib/settings'; // applies theme + board colours before first paint
import './index.css';

watchForCrashes();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
