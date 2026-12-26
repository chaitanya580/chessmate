// Beginner-friendly language: moves in words and hover definitions for chess terms.
import type { ReactNode } from 'react';
import type { PlyRecord } from '../game/useGame';

const PIECE: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight' };

/** "Nxe5+" → "knight takes on e5, check" */
export function sanToWords(san: string, from?: string): string {
  if (san.startsWith('O-O-O')) return `castles queenside${san.includes('#') ? ', checkmate' : san.includes('+') ? ', check' : ''}`;
  if (san.startsWith('O-O')) return `castles kingside${san.includes('#') ? ', checkmate' : san.includes('+') ? ', check' : ''}`;
  const m = /^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(=([QRBN]))?([+#])?$/.exec(san);
  if (!m) return san;
  const [, p, , x, to, , promo, suffix] = m;
  let s = `${p ? PIECE[p] : 'pawn'}${from ? ` from ${from}` : ''} ${x ? 'takes on' : 'to'} ${to}`;
  if (promo) s += `, becomes a ${PIECE[promo]}`;
  if (suffix === '+') s += ', check';
  if (suffix === '#') s += ', checkmate';
  return s;
}

/** A new opponent move, never a regrade, preview or undo. */
export function replyText(last: Pick<PlyRecord, 'ply' | 'side' | 'color' | 'san' | 'from'> | undefined, previousPly: number): string {
  if (!last || last.side !== 'opponent' || last.ply <= previousPly) return '';
  return `${last.color === 'w' ? 'White' : 'Black'} ${sanToWords(last.san, last.from)}.`;
}

export const GLOSSARY: Record<string, string> = {
  fork: 'One piece attacks two enemy pieces at once — your opponent can only save one.',
  pin: 'A piece can’t move without exposing a more valuable piece (or the king) behind it.',
  skewer: 'A valuable piece is attacked and must move, exposing the piece behind it.',
  'discovered attack': 'Moving one piece uncovers an attack by another piece behind it.',
  develop: 'Bring a knight or bishop off the back row so it joins the game.',
  develops: 'Brings a knight or bishop off the back row so it joins the game.',
  centre: 'The four middle squares d4, e4, d5 and e5. Pieces there reach the most squares.',
  castling: 'A special move: the king steps two squares toward a rook, which jumps over it. It keeps the king safe.',
  castled: 'The king has made the special castling move to a safer corner.',
  undefended: 'No piece of yours protects it, so it can be captured for free.',
  check: 'The king is under attack and must escape immediately.',
  checkmate: 'The king is in check and has no escape — the game is over.',
  stalemate: 'The player to move has no legal moves but isn’t in check — the game is a draw.',
  'back rank': 'The row where your pieces start (row 1 for White, row 8 for Black).',
  'pawn shield': 'The pawns in front of a castled king that protect it.',
  'en passant': 'A special pawn capture of a pawn that just moved two squares past it.',
  promotes: 'A pawn that reaches the far side becomes a new piece, usually a queen.',
};

const TERMS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const TERM_RE = new RegExp(`\\b(${TERMS.map((t) => t.replace(/ /g, '\\s')).join('|')})\\b`, 'gi');

/** Renders text with dotted-underline chess terms that explain themselves on hover/focus. */
export function Terms({ children }: { children: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  const seen = new Set<string>();
  for (const m of children.matchAll(TERM_RE)) {
    const key = m[0].toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue; // only explain each term once per message
    seen.add(key);
    out.push(children.slice(last, m.index));
    out.push(
      <abbr key={m.index} title={GLOSSARY[key]} tabIndex={0} className="cursor-help underline decoration-muted/60 decoration-dotted underline-offset-[3px]">
        {m[0]}
      </abbr>,
    );
    last = m.index! + m[0].length;
  }
  out.push(children.slice(last));
  return <>{out}</>;
}
