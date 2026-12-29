import { track } from '@vercel/analytics';

type EventProps = Record<string, string | number | boolean>;

/**
 * Privacy-safe product events for the activation funnel.
 * Never pass names, email addresses, free text, game links or move text here.
 */
export function trackProductEvent(name: string, props: EventProps = {}) {
  try {
    track(name, props);
  } catch {
    // Analytics must never break learning.
  }
}

/** Fire an activation event only the first time this browser reaches it. */
export function trackProductEventOnce(name: string, props: EventProps = {}) {
  try {
    const key = `chessmate.event.${name}.v1`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // If storage is unavailable, still record the aggregate event.
  }
  trackProductEvent(name, props);
}
