// Vercel Function: /api/coach
// The language model never judges chess. It only rewords facts that Stockfish and the analysis
// layer already verified, or answers questions using that same verified context.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';

const SYSTEM = `You are ChessMate's coach: warm, encouraging and clear, talking to a complete chess beginner.

Ground rules (very important):
- Every chess claim you make must come from the VERIFIED FACTS in the user message. They were computed by the Stockfish engine and a rules-based analyser.
- Never invent moves, squares, attacks, threats, evaluations or tactics that are not in the facts. If something isn't in the facts, don't claim it.
- Never contradict the verdict you are given (best/excellent/good/inaccuracy/mistake/blunder).
- Use plain language. Briefly explain any chess term you use (e.g. "a fork — one piece attacking two at once").
- No markdown, no lists, no headings. Plain sentences only.`;

const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function ask(prompt: string, maxTokens: number): Promise<string | null> {
  const response = await client!.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    // Short rewording task: keep latency low.
    output_config: { effort: 'low' },
    // If a safety classifier declines, let the API re-run on its recommended fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
  });
  if (response.stop_reason === 'refusal') return null;
  const text = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
  return text || null;
}

export async function GET() {
  return json({ enabled: !!client, model: client ? MODEL : null });
}

export async function POST(request: Request) {
  if (!client) return json({ error: 'AI coach not configured (set ANTHROPIC_API_KEY).' }, 503);
  let body: { mode?: string; facts?: unknown; fen?: string; question?: string; context?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  try {
    if (body.mode === 'explain') {
      const text = await ask(
        `VERIFIED FACTS about the move just played (JSON):\n${JSON.stringify(body.facts)}\n\n` +
          `Write 2–3 short, friendly sentences explaining this move to a beginner. ` +
          `If side is "you", speak to the player about their own move; if "opponent", explain what the opponent's move means for the player. ` +
          `Mention the most important idea first. If a better move or a threat is listed, include it in one sentence.`,
        600,
      );
      return json({ text });
    }
    if (body.mode === 'chat' && typeof body.question === 'string') {
      const question = body.question.slice(0, 500);
      const text = await ask(
        `VERIFIED CONTEXT for the current position (JSON):\n${JSON.stringify(body.context)}\n\n` +
          `The player asks: "${question}"\n\n` +
          `Answer in under 120 words using only the verified context. If the context includes "groundedAnswer", base your answer on it. ` +
          `If the question needs analysis that is not in the context (for example a long variation), say so honestly and suggest using the Hint button or the move explanations instead.`,
        1200,
      );
      return json({ text });
    }
    return json({ error: 'Unknown mode' }, 400);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Rate limited' }, 429);
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'Invalid API key' }, 401);
    if (err instanceof Anthropic.APIError) return json({ error: `Claude API error ${err.status ?? ''}` }, 502);
    return json({ error: 'Coach unavailable' }, 500);
  }
}
