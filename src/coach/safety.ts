// Safety net for beginners: before a move is played, check (on the real board) whether it would
// leave one of your pieces capturable for free. Fair trades and checkmates are never flagged.
import type { Square } from 'chess.js';
import { NAME, VALUE, computeFacts, label, type HangInfo } from 'chess-move-explainer';

export function moveRisk(fen: string, from: Square, to: Square, promotion?: string): string | null {
  const f = computeFacts(fen, { from, to, promotion });
  if (!f || f.isMate) return null;
  const fairTrade = (h: HangInfo) => h.square === f.to && !!f.captured && VALUE[f.captured] >= VALUE[h.piece];
  const h = [...f.hangingCreated, ...f.threatsIgnored.filter((t) => t.square === f.to)]
    .filter((x) => VALUE[x.piece] >= 3 && !fairTrade(x))
    .sort((a, b) => VALUE[b.piece] - VALUE[a.piece])[0];
  if (!h) return null;
  const by = label(f.after.get(h.cheapest)!, h.cheapest);
  return h.square === f.to
    ? `On ${to}, your ${NAME[h.piece]} could be captured by the ${by}${h.reason === 'undefended' ? ', and nothing would protect it' : ''}.`
    : `This move leaves your ${label(h.piece, h.square)} unprotected — the ${by} could capture it.`;
}
