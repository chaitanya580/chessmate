// Shows a recovery screen instead of a blank page, and reports crashes to /api/error.
import { Component, type ReactNode } from 'react';
import { Button, LogoMark } from '../ui/primitives';

let sent = 0;
function report(err: unknown) {
  if (import.meta.env.DEV || sent >= 3) return; // a crash loop must not flood the logs
  sent++;
  const e = err instanceof Error ? err : new Error(String(err));
  const screen = window.location.hash.split('/').slice(0, 2).join('/'); // e.g. "#/review", never the id
  void fetch('/api/error', {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: e.message.slice(0, 300), stack: (e.stack ?? '').slice(0, 2000), screen }),
  }).catch(() => {});
}

/** Also catch errors outside React rendering (event handlers, promises). */
export function watchForCrashes() {
  window.addEventListener('error', (e) => { if (e.error) report(e.error); });
  window.addEventListener('unhandledrejection', (e) => report(e.reason));
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    report(err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center" role="alert">
        <div>
          <LogoMark size={44} className="mx-auto" />
          <h1 className="display mt-5 text-2xl">Something went wrong</h1>
          <p className="mt-2 max-w-sm text-muted">Finished games and lessons are safe. Reloading usually fixes this.</p>
          <Button variant="primary" className="mt-6" onClick={() => { window.location.hash = '/home'; window.location.reload(); }}>Reload ChessMate</Button>
        </div>
      </div>
    );
  }
}
