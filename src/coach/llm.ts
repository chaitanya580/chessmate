// Client for the optional language-model layer (/api/coach). The model only REWORDS facts that the
// engine and analysis layer already verified; if the endpoint is not configured everything still works.
import type { MoveReport } from 'chess-move-explainer';
import { supabase } from '../lib/supabase';

let enabled: Promise<boolean> | null = null;

export function coachAIAvailable(): Promise<boolean> {
  if (!enabled) {
    enabled = fetch('/api/coach')
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((j) => !!j.enabled)
      .catch(() => false);
  }
  return enabled;
}

async function post(body: unknown): Promise<string | null> {
  if (!(await coachAIAvailable())) return null;
  try {
    // The server only answers signed-in players, and counts requests per account.
    const token = (await supabase?.auth.getSession())?.data.session?.access_token;
    if (!token) return null;
    const r = await fetch('/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    if (!r.ok) return null;
    const j = await r.json();
    return typeof j.text === 'string' && j.text.trim() ? j.text.trim() : null;
  } catch {
    return null;
  }
}

export function enrichReport(report: MoveReport, fen: string) {
  return post({
    mode: 'explain',
    fen,
    facts: {
      side: report.side,
      move: report.san,
      verdict: report.verdict,
      headline: report.headline,
      points: report.points.map((p) => p.text),
      betterMove: report.better ? `${report.better.san} (${report.better.why})` : null,
      opponentThreat: report.threat ? `${report.threat.san} (${report.threat.why})` : null,
    },
  });
}

export function askCoachAI(question: string, context: Record<string, unknown>) {
  return post({ mode: 'chat', question, context });
}
