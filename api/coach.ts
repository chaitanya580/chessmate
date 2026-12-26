// Vercel Function: /api/coach
// The language model never judges chess. It only rewords facts that Stockfish and the analysis
// layer already verified, or answers questions using that same verified context.
//
// Every POST must carry a signed-in player's Supabase token, and is counted against a daily limit
// in the database (consume_ai_quota). If either check can't be completed, the request is refused.
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';

// Rewording verified facts is a small task: fast and cheap is enough. Groq has a free plan, so it is used
// when no Anthropic key is set.
const MODEL = 'claude-haiku-5-5';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const MAX_BODY = 8_000; // characters; real requests are ~1–3k

const SYSTEM = `You are ChessMate's coach: warm, encouraging and clear, talking to a complete chess beginner.

Ground rules (very important):
- Every chess claim you make must come from the VERIFIED FACTS in the user message. They were computed by the Stockfish engine and a rules-based analyser.
- Never invent moves, squares, attacks, threats, evaluations or tactics that are not in the facts. If something isn't in the facts, don't claim it.
- Never contradict the verdict you are given (best/excellent/good/inaccuracy/mistake/blunder).
- Use plain language. Briefly explain any chess term you use (e.g. "a fork — one piece attacking two at once").
- No markdown, no lists, no headings. Plain sentences only.`;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const canCheckLogin = !!(SUPABASE_URL && SUPABASE_KEY);
const claude = canCheckLogin && process.env.ANTHROPIC_API_KEY ? new Anthropic({ maxRetries: 1, timeout: 20_000 }) : null;
const groqKey = canCheckLogin ? process.env.GROQ_API_KEY : undefined;
const enabled = !!(claude || groqKey);

class RateLimited extends Error {}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Checks the login and uses up one request. Returns an error response, or null when allowed. */
async function gate(request: Request, kind: 'explain' | 'chat'): Promise<Response | null> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!token) return json({ error: 'Sign in to use the AI coach.' }, 401);
  // The database runs as this user, so it verifies the token itself and counts against the right account.
  const db = createClient(SUPABASE_URL!, SUPABASE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error, status } = await db.rpc('consume_ai_quota', { p_kind: kind });
  if (data === 'ok') return null;
  if (data === 'user_limit') return json({ error: 'You have used today’s AI coach allowance.' }, 429);
  if (data === 'app_limit') return json({ error: 'The AI coach is resting until tomorrow.' }, 429);
  if (status === 401 || status === 403) return json({ error: 'Sign in to use the AI coach.' }, 401);
  console.error('coach: quota check failed', error?.code, error?.message);
  return json({ error: 'Coach unavailable' }, 503);
}

async function askGroq(prompt: string, maxTokens: number): Promise<string | null> {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_completion_tokens: maxTokens,
      // Only the gpt-oss models accept an effort level; keep latency low.
      ...(GROQ_MODEL.startsWith('openai/gpt-oss') && { reasoning_effort: 'low' }),
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }],
    }),
  });
  if (r.status === 429) throw new RateLimited('groq: rate limited');
  if (!r.ok) throw new Error(`groq: HTTP ${r.status}`);
  const j = (await r.json()) as { choices?: { finish_reason?: string; message?: { content?: string } }[] };
  const choice = j.choices?.[0];
  if (choice?.finish_reason === 'length') return null; // cut off: the built-in wording is better
  return choice?.message?.content?.trim() || null;
}

async function ask(prompt: string, maxTokens: number): Promise<string | null> {
  if (!claude) return askGroq(prompt, maxTokens);
  const response = await claude.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    // Short rewording task: keep latency low.
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
  });
  if (response.stop_reason === 'refusal') return null;
  const text = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
  return text || null;
}

export async function GET() {
  return json({ enabled });
}

export async function POST(request: Request) {
  if (!enabled) return json({ error: 'AI coach not configured on this server.' }, 503);
  let body: { mode?: string; facts?: unknown; fen?: string; question?: string; context?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: 'Request too large' }, 413);
    body = JSON.parse(raw) ?? {};
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  try {
    if (body.mode === 'explain') {
      const refused = await gate(request, 'explain');
      if (refused) return refused;
      const text = await ask(
        `VERIFIED FACTS about the move just played (JSON):\n${JSON.stringify(body.facts)}\n\n` +
          `Write 2–3 short, friendly sentences explaining this move to a beginner. ` +
          `If side is "you", speak to the player about their own move; if "opponent", explain what the opponent's move means for the player. ` +
          `Mention the most important idea first. If a better move or a threat is listed, include it in one sentence.`,
        2000,
      );
      return json({ text });
    }
    if (body.mode === 'chat' && typeof body.question === 'string') {
      const refused = await gate(request, 'chat');
      if (refused) return refused;
      const question = body.question.slice(0, 500);
      const text = await ask(
        `VERIFIED CONTEXT for the current position (JSON):\n${JSON.stringify(body.context)}\n\n` +
          `The player asks: "${question}"\n\n` +
          `Answer in under 120 words using only the verified context. If the context includes "groundedAnswer", base your answer on it. ` +
          `If the question needs analysis that is not in the context (for example a long variation), say so honestly and suggest using the Hint button or the move explanations instead.`,
        3000,
      );
      return json({ text });
    }
    return json({ error: 'Unknown mode' }, 400);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError || err instanceof RateLimited) return json({ error: 'Rate limited' }, 429);
    console.error('coach:', err instanceof Error ? err.message : err);
    if (err instanceof Anthropic.APIError) return json({ error: 'Coach unavailable' }, 502);
    return json({ error: 'Coach unavailable' }, 500);
  }
}
