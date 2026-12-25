// Shapes a verified MoveReport into the coach's conversational format:
// one friendly line, then up to three compact insights (Attacking / Defending / Strategy).
import type { CoachPoint, MoveReport, Verdict } from 'chess-move-explainer';

const OPENER: Record<Verdict, string> = {
  best: 'Excellent — that’s exactly what a strong player would play.',
  excellent: 'Nice move!',
  good: 'Good move.',
  forced: 'The only legal move — well handled.',
  inaccuracy: 'Not bad, but there was something stronger.',
  mistake: 'Careful — this gives your opponent a chance.',
  blunder: 'Ouch — this one costs you.',
  checkmate: 'Checkmate! You won the game.',
};

// Evergreen principles tied to what the move actually did (tags come from the analysis layer).
const PRINCIPLE: Record<string, string> = {
  develop: 'Developing knights and bishops early helps you control the centre and prepares you to castle.',
  castle: 'A castled king is tucked away behind pawns, and your rook can now join the game.',
  center: 'Pieces and pawns in the centre reach more squares and restrict your opponent.',
  fork: 'Forks win material because your opponent can only save one piece.',
  pin: 'A pinned piece can’t move safely — keep the pressure on it.',
  skewer: 'Skewers force the valuable piece to run, exposing the one behind it.',
  'discovered-attack': 'Discovered attacks create two threats in one move.',
  capture: 'Always check what your opponent can recapture before you take.',
  'early-queen': 'In the opening, bring out knights and bishops before the queen.',
  'king-walk': 'Keep your king home and castle early in the opening.',
  repeat: 'In the opening, try to move each piece once before moving one twice.',
  'king-shield': 'The pawns in front of a castled king are its shield — move them only with a good reason.',
};

export interface Insights {
  line: string;
  attacking?: string;
  defending?: string;
  strategy?: string;
  warnings: string[];
  rest: CoachPoint[];
}

export function shapeReport(r: MoveReport): Insights {
  const pick = (kinds: CoachPoint['kind'][]) => r.points.find((p) => kinds.includes(p.kind));
  const attack = pick(['attack']);
  const defend = pick(['defend']);
  const strategyPoint = pick(['good', 'warn', 'idea']);
  const warnings = r.points.filter((p) => p.kind === 'danger').map((p) => p.text);
  const used = new Set([attack, defend, strategyPoint].filter(Boolean));
  const tagPrinciple = r.tags.map((t) => PRINCIPLE[t]).find(Boolean);
  const line = r.side === 'you'
    ? OPENER[r.verdict]
    : r.verdict === 'blunder' || r.verdict === 'mistake'
      ? `Your opponent played ${r.san} — and it’s a ${r.verdict}!`
      : `Your opponent played ${r.san}.`;
  return {
    line,
    attacking: attack?.text,
    defending: defend?.text,
    strategy: strategyPoint?.text ?? (r.side === 'you' ? tagPrinciple : undefined),
    warnings,
    rest: r.points.filter((p) => !used.has(p) && p.kind !== 'danger'),
  };
}

export function winChanceSentence(r: MoveReport) {
  const toPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
  const s = r.color === 'w' ? 1 : -1;
  const before = Math.round(toPct(s * r.evalBefore));
  const after = Math.round(toPct(s * r.evalAfter));
  const who = r.side === 'you' ? 'Your' : 'Their';
  return before === after
    ? `${who} winning chances stayed at about ${after}%.`
    : `${who} winning chances went from ${before}% to ${after}%.`;
}
