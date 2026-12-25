// Deterministic chess-analysis layer. Everything the coach says about attacks, defences and tactics
// comes from here (geometry on the real board) or from Stockfish — never from the language model.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export type Piece = { type: PieceSymbol; color: Color };
export type Board = Map<Square, Piece>;

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const CENTER: Square[] = ['d4', 'd5', 'e4', 'e5'];

const FILES = 'abcdefgh';
export const toSq = (f: number, r: number) => (FILES[f] + (r + 1)) as Square;
export const fileRank = (s: Square): [number, number] => [s.charCodeAt(0) - 97, Number(s[1]) - 1];
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const label = (p: Piece | PieceSymbol, s: Square) => `${NAME[typeof p === 'string' ? p : p.type]} on ${s}`;

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function boardOf(chess: Chess): Board {
  const b: Board = new Map();
  for (const row of chess.board()) for (const c of row) if (c) b.set(c.square, { type: c.type, color: c.color });
  return b;
}
export const boardFromFen = (fen: string) => boardOf(new Chess(fen));

function slideDirs(t: PieceSymbol) {
  return t === 'b' ? DIAG : t === 'r' ? ORTH : t === 'q' ? [...DIAG, ...ORTH] : [];
}

/** Squares a piece attacks (controls), ignoring pins. Sliding pieces stop at the first occupied square. */
export function attacksFrom(b: Board, s: Square): Square[] {
  const p = b.get(s);
  if (!p) return [];
  const [f, r] = fileRank(s);
  const out: Square[] = [];
  const step = (df: number, dr: number) => {
    const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(toSq(nf, nr));
  };
  if (p.type === 'p') {
    const d = p.color === 'w' ? 1 : -1;
    step(-1, d);
    step(1, d);
  } else if (p.type === 'n') KNIGHT.forEach(([a, c]) => step(a, c));
  else if (p.type === 'k') KING.forEach(([a, c]) => step(a, c));
  else {
    for (const [df, dr] of slideDirs(p.type)) {
      let nf = f + df, nr = r + dr;
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const t = toSq(nf, nr);
        out.push(t);
        if (b.has(t)) break;
        nf += df;
        nr += dr;
      }
    }
  }
  return out;
}

export function attackersOf(b: Board, target: Square, color: Color): Square[] {
  const res: Square[] = [];
  for (const [s, p] of b) if (p.color === color && s !== target && attacksFrom(b, s).includes(target)) res.push(s);
  return res;
}

/** Whether a geometric capture avoids leaving an absolute pin ray. This is not a full legal-move test. */
function respectsPin(b: Board, from: Square, target: Square): boolean {
  const p = b.get(from)!;
  if (p.type === 'k') return true;
  const king = [...b].find(([, piece]) => piece.color === p.color && piece.type === 'k')?.[0];
  if (!king) return true;
  const [kf, kr] = fileRank(king);
  const [f, r] = fileRank(from);
  const dx = f - kf, dy = r - kr;
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return true;
  const df = Math.sign(dx), dr = Math.sign(dy);
  let found = false;
  for (let nf = kf + df, nr = kr + dr; nf >= 0 && nf < 8 && nr >= 0 && nr < 8; nf += df, nr += dr) {
    const sq = toSq(nf, nr);
    const piece = b.get(sq);
    if (!piece) continue;
    if (!found) {
      if (sq !== from) return true;
      found = true;
    } else {
      const diagonal = df !== 0 && dr !== 0;
      if (piece.color === p.color || !(piece.type === 'q' || piece.type === (diagonal ? 'b' : 'r'))) return true;
      const [tf, tr] = fileRank(target);
      // A pinned piece may stay between its king and the pinner, or capture the pinner.
      const tx = tf - kf, ty = tr - kr;
      return tx * dr === ty * df && tx * df + ty * dr > 0 &&
        tx * df + ty * dr <= (nf - kf) * df + (nr - kr) * dr;
    }
  }
  return true;
}

export interface HangInfo {
  square: Square;
  piece: PieceSymbol;
  attackers: Square[];
  /** Recaptures available against the selected threatening attacker. */
  defenders: Square[];
  reason: 'undefended' | 'cheaper-attacker';
  /** Cheapest capture that meets the hanging-piece heuristic. */
  cheapest: Square;
}

/** A piece is "hanging" if the enemy can attack it and either nobody defends it, or a cheaper piece attacks it. */
export function hangInfo(b: Board, s: Square): HangInfo | null {
  const p = b.get(s);
  if (!p || p.type === 'k') return null;
  const attackers: Square[] = [];
  let threat: { attacker: Square; defenders: Square[] } | undefined;
  for (const a of attackersOf(b, s, other(p.color))) {
    if (!respectsPin(b, a, s)) continue;
    const attacker = b.get(a)!;
    const after = new Map(b);
    after.delete(a);
    after.set(s, attacker);
    const controls = attackersOf(after, s, p.color);
    // Even pinned pieces control squares against the opposing king.
    if (attacker.type === 'k' && controls.length) continue;
    attackers.push(a);
    const defenders = controls.filter(d => respectsPin(after, d, s));
    // Test recaptures on this specific capture's board: the pinner might have moved.
    if ((!defenders.length || VALUE[attacker.type] < VALUE[p.type]) &&
        (!threat || VALUE[attacker.type] < VALUE[b.get(threat.attacker)!.type])) {
      threat = { attacker: a, defenders };
    }
  }
  if (!threat) return null;
  return {
    square: s, piece: p.type, attackers, defenders: threat.defenders,
    reason: threat.defenders.length ? 'cheaper-attacker' : 'undefended', cheapest: threat.attacker,
  };
}

export function hangingPieces(b: Board, color: Color): HangInfo[] {
  const out: HangInfo[] = [];
  for (const [s, p] of b) if (p.color === color) {
    const h = hangInfo(b, s);
    if (h) out.push(h);
  }
  return out.sort((a, z) => VALUE[z.piece] - VALUE[a.piece]);
}

export interface LineTactic { attacker: Square; front: Square; back: Square; kind: 'pin' | 'skewer'; absolute: boolean }

/** Pins and skewers created by `color`'s sliding pieces. */
export function lineTactics(b: Board, color: Color): LineTactic[] {
  const out: LineTactic[] = [];
  for (const [s, p] of b) {
    if (p.color !== color) continue;
    const [f, r] = fileRank(s);
    for (const [df, dr] of slideDirs(p.type)) {
      const hits: Square[] = [];
      let nf = f + df, nr = r + dr;
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && hits.length < 2) {
        const t = toSq(nf, nr);
        if (b.has(t)) {
          if (b.get(t)!.color === color) break;
          hits.push(t);
        }
        nf += df;
        nr += dr;
      }
      if (hits.length < 2) continue;
      const [front, back] = hits;
      const fp = b.get(front)!, bp = b.get(back)!;
      if (fp.type === 'p') continue; // pinned pawns are rarely instructive for beginners
      if (bp.type === 'k' && fp.type !== 'k') out.push({ attacker: s, front, back, kind: 'pin', absolute: true });
      else if (VALUE[bp.type] > VALUE[fp.type] && bp.type !== 'p' && VALUE[bp.type] > VALUE[p.type] - 0.5) out.push({ attacker: s, front, back, kind: 'pin', absolute: false });
      else if ((fp.type === 'k' || VALUE[fp.type] > VALUE[bp.type]) && (VALUE[bp.type] >= 3 || !attackersOf(b, back, bp.color).length))
        out.push({ attacker: s, front, back, kind: 'skewer', absolute: fp.type === 'k' });
    }
  }
  return out;
}

const tacticKey = (t: LineTactic) => `${t.kind}${t.attacker}${t.front}${t.back}`;

export interface Target { square: Square; piece: PieceSymbol; undefended: boolean }

export interface MoveFacts {
  san: string;
  uci: string;
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  moveNumber: number;
  captured?: PieceSymbol;
  /** Where the captured piece stood. Differs from `to` only for en passant. */
  capturedOn?: Square;
  promotion?: PieceSymbol;
  castle?: 'kingside' | 'queenside';
  isCheck: boolean;
  isMate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  /** Enemy pieces the moved piece now attacks (only meaningful targets). */
  attacks: Target[];
  /** Own pieces the moved piece now protects that needed protection. */
  defends: { square: Square; piece: PieceSymbol }[];
  fork: Square[] | null;
  pins: LineTactic[];
  skewers: LineTactic[];
  discovered: { from: Square; target: Square; piece: PieceSymbol }[];
  discoveredCheck: boolean;
  /** Own pieces that became capturable for free because of this move. */
  hangingCreated: HangInfo[];
  /** Own pieces that were in danger before and still are. */
  threatsIgnored: HangInfo[];
  /** Own pieces that were in danger before and are now safe. */
  threatsSolved: { square: Square; piece: PieceSymbol }[];
  /** Enemy pieces left hanging before this move that we did not take. */
  freeBefore: HangInfo[];
  centerControl: Square[];
  development: 'develop' | 'castle' | 'repeat' | 'early-queen' | 'king-walk' | null;
  pawnShield: boolean;
  materialAfter: number; // white minus black, pawns = 1
  tags: string[];
  /** The board after the move (for looking up pieces named in the facts). */
  after: Board;
}

export function material(b: Board) {
  let m = 0;
  for (const p of b.values()) if (p.type !== 'k') m += (p.color === 'w' ? 1 : -1) * VALUE[p.type];
  return m;
}

const BACK_RANK = { w: 0, b: 7 } as const;

/**
 * Compute every verifiable fact about a move. `earlierTo` lists squares this side moved pieces to
 * earlier in the game (used to detect moving the same piece twice in the opening).
 */
export function computeFacts(fenBefore: string, move: { from: string; to: string; promotion?: string }, earlierTo: Square[] = []): MoveFacts | null {
  const chess = new Chess(fenBefore);
  let m;
  try {
    m = chess.move(move);
  } catch {
    return null;
  }
  const before = boardFromFen(fenBefore);
  const after = boardOf(chess);
  const me = m.color, them = other(me);
  const moveNumber = Number(fenBefore.split(' ')[5]);
  const tags: string[] = [];

  // --- What the moved piece attacks / defends ---
  const movedAttacks = new Set(attacksFrom(after, m.to));
  const prevAttacks = new Set(attacksFrom(before, m.from));
  const attacks: Target[] = [];
  for (const s of movedAttacks) {
    const p = after.get(s);
    if (!p || p.color !== them) continue;
    const undefended = attackersOf(after, s, them).length === 0;
    if (p.type === 'k') continue; // reported as check
    if (undefended || VALUE[p.type] > VALUE[m.piece] || (p.type !== 'p' && VALUE[p.type] >= VALUE[m.piece] && !prevAttacks.has(s)))
      attacks.push({ square: s, piece: p.type, undefended });
  }
  attacks.sort((a, z) => VALUE[z.piece] - VALUE[a.piece]);

  const defends: MoveFacts['defends'] = [];
  for (const s of movedAttacks) {
    const p = after.get(s);
    if (!p || p.color !== me || p.type === 'k') continue;
    const wasDefended = attackersOf(before, s, me).filter((d) => d !== m.from).length > 0;
    const underFire = attackersOf(after, s, them).length > 0;
    if (underFire || (!wasDefended && p.type !== 'p')) defends.push({ square: s, piece: p.type });
  }

  // --- Fork: one piece hitting two valuable targets ---
  const forkTargets: Square[] = [];
  for (const s of movedAttacks) {
    const p = after.get(s);
    if (!p || p.color !== them) continue;
    if (p.type === 'k' || VALUE[p.type] > VALUE[m.piece] || (p.type !== 'p' && attackersOf(after, s, them).length === 0)) forkTargets.push(s);
  }
  // A fork only works if the forking piece can't simply be captured (e.g. by the checked king).
  const moverSafe = !hangInfo(after, m.to);
  const fork = forkTargets.length >= 2 && moverSafe ? forkTargets : null;
  if (fork) tags.push('fork');

  // --- Pins & skewers that are new ---
  const oldLT = new Set(lineTactics(before, me).map(tacticKey));
  const newLT = lineTactics(after, me).filter((t) => !oldLT.has(tacticKey(t)));
  const pins = newLT.filter((t) => t.kind === 'pin');
  const skewers = newLT.filter((t) => t.kind === 'skewer');
  if (pins.length) tags.push('pin');
  if (skewers.length) tags.push('skewer');

  // --- Discovered attacks from other pieces ---
  const discovered: MoveFacts['discovered'] = [];
  for (const [s, p] of after) {
    if (p.color !== me || s === m.to) continue;
    const was = new Set(before.get(s) ? attacksFrom(before, s) : []);
    for (const t of attacksFrom(after, s)) {
      const tp = after.get(t);
      if (!tp || tp.color !== them || was.has(t)) continue;
      if (tp.type === 'k' || VALUE[tp.type] > VALUE[p.type] || attackersOf(after, t, them).length === 0)
        discovered.push({ from: s, target: t, piece: tp.type });
    }
  }
  const isCheck = chess.inCheck();
  const kingSq = [...after.entries()].find(([, p]) => p.type === 'k' && p.color === them)?.[0];
  const discoveredCheck = isCheck && !!kingSq && !movedAttacks.has(kingSq);
  if (discovered.length) tags.push(discoveredCheck ? 'discovered-check' : 'discovered-attack');
  if (discovered.length && (attacks.length || isCheck) && !fork) tags.push('double-attack');

  // --- Safety of our own pieces ---
  const hangBefore = hangingPieces(before, me);
  const hangAfter = hangingPieces(after, me);
  const beforeSet = new Set(hangBefore.map((h) => h.square));
  const hangingCreated = hangAfter.filter((h) => !beforeSet.has(h.square) && !(h.square === m.to && beforeSet.has(m.from)));
  // the moved piece may still be hanging after fleeing — count as created only if it moved INTO danger
  const threatsIgnored = hangAfter.filter((h) => beforeSet.has(h.square) || (h.square === m.to && beforeSet.has(m.from)));
  const afterSet = new Set(hangAfter.map((h) => h.square));
  const threatsSolved = hangBefore
    .filter((h) => !afterSet.has(h.square === m.from ? m.to : h.square))
    .map((h) => ({ square: h.square, piece: h.piece }));
  if (hangingCreated.length) tags.push('hung-piece');
  if (threatsIgnored.length) tags.push('ignored-threat');

  // Opponent pieces that were free for the taking (and we did not take the most valuable one)
  const freeBefore = hangingPieces(before, them).filter((h) => h.square !== m.to);

  // --- Opening principles ---
  const opening = moveNumber <= 12;
  let development: MoveFacts['development'] = null;
  if (m.isKingsideCastle() || m.isQueensideCastle()) development = 'castle';
  else if (opening && m.piece === 'k' && !isCheck) development = 'king-walk';
  else if (opening && m.piece === 'q' && moveNumber <= 6 && !m.captured) development = 'early-queen';
  else if (opening && (m.piece === 'n' || m.piece === 'b') && fileRank(m.from)[1] === BACK_RANK[me]) development = 'develop';
  else if (opening && m.piece !== 'p' && earlierTo.includes(m.from) && !beforeSet.has(m.from) && !m.captured) development = 'repeat';
  if (development) tags.push(development);

  const centerControl = CENTER.filter((s) => movedAttacks.has(s) || s === m.to);
  if (centerControl.length && opening && (m.piece === 'p' || m.piece === 'n' || m.piece === 'b')) tags.push('center');

  // Pawn moves in front of a castled king weaken it
  let pawnShield = false;
  if (m.piece === 'p') {
    const k = [...after.entries()].find(([, p]) => p.type === 'k' && p.color === me)?.[0];
    if (k) {
      const [kf, kr] = fileRank(k);
      const [pf] = fileRank(m.from);
      const castled = kr === BACK_RANK[me] && (kf >= 6 || kf <= 2);
      if (castled && Math.abs(pf - kf) <= 1 && !m.captured) pawnShield = true;
    }
  }
  if (pawnShield) tags.push('king-shield');
  if (m.captured) tags.push('capture');
  if (isCheck) tags.push('check');

  return {
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ''),
    from: m.from,
    to: m.to,
    piece: m.piece,
    color: me,
    moveNumber,
    captured: m.captured,
    capturedOn: m.isEnPassant() ? toSq(fileRank(m.to)[0], fileRank(m.from)[1]) : m.captured && m.to,
    promotion: m.promotion,
    castle: m.isKingsideCastle() ? 'kingside' : m.isQueensideCastle() ? 'queenside' : undefined,
    isCheck,
    isMate: chess.isCheckmate(),
    isStalemate: chess.isStalemate(),
    isDraw: chess.isDraw(),
    attacks,
    defends,
    fork,
    pins,
    skewers,
    discovered,
    discoveredCheck,
    hangingCreated,
    threatsIgnored,
    threatsSolved,
    freeBefore,
    centerControl,
    development,
    pawnShield,
    materialAfter: material(after),
    tags,
    after,
  };
}

/** Everything a single piece does on the board — used by the piece inspector. */
export function inspectPiece(fen: string, s: Square) {
  const b = boardFromFen(fen);
  const p = b.get(s);
  if (!p) return null;
  const controls = attacksFrom(b, s);
  const attacking = controls.filter((t) => b.get(t)?.color === other(p.color));
  const defending = controls.filter((t) => b.get(t)?.color === p.color);
  const attackedBy = attackersOf(b, s, other(p.color));
  const defendedBy = attackersOf(b, s, p.color);
  return { piece: p, controls, attacking, defending, attackedBy, defendedBy, hanging: hangInfo(b, s) };
}
