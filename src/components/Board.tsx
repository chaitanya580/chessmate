import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Chess, type Square } from 'chess.js';
import { PIECE_IMG } from '../assets/pieces';
import { fileRank, inspectPiece, toSq, type Arrow, type Highlight } from 'chess-move-explainer';
import { useSettings } from '../lib/settings';
import { arrowSquare, squareLabel } from './boardKeys';

export interface BoardProps {
  fen: string;
  orientation: 'w' | 'b';
  interactive: boolean;
  /** returns true if accepted */
  onMove?: (from: Square, to: Square, promotion?: string, byDrag?: boolean) => boolean;
  legalTargets?: (s: Square) => { to: Square; captured?: string; promotion?: string }[];
  lastMove?: { from: Square; to: Square } | null;
  animateLast?: boolean;
  arrows?: Arrow[];
  highlights?: Highlight[];
  /** Show what the selected piece attacks/defends. */
  inspector?: boolean;
  onInspect?: (s: Square | null) => void;
  /** Square-picking mode (lessons): clicks report the square instead of moving pieces. */
  onSquareClick?: (s: Square) => void;
  /** Safety net: returns true if moving there would leave a piece en prise (shown as a red dot). */
  riskyTarget?: (from: Square, to: Square) => boolean;
}

// Colour language: green = good / your attacks, blue = defence, red = danger, gold = learning moment / better move
const ARROW: Record<string, string> = {
  green: 'rgb(var(--good) / 0.85)',
  blue: 'rgb(var(--defend) / 0.85)',
  red: 'rgb(var(--bad) / 0.88)',
  gold: 'rgb(var(--learn) / 0.95)',
};
const HL: Record<string, string> = {
  red: 'bg-bad/45',
  yellow: 'bg-learn/45',
  green: 'bg-good/40',
  blue: 'bg-defend/40',
};

export function Board(p: BoardProps) {
  const [settings] = useSettings();
  const boardRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const playable = !!(p.onMove || p.onSquareClick);
  const [cursorSquare, setCursorSquare] = useState<Square | null>(null);
  const cursor = cursorSquare ?? (p.orientation === 'w' ? 'e2' : 'e7');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Square | null>(null);
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number; moved: boolean } | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square; byDrag: boolean } | null>(null);

  const chess = useMemo(() => new Chess(p.fen), [p.fen]);
  const board = chess.board();
  const turn = chess.turn();
  const flip = p.orientation === 'b';

  // Undo, a computer reply or accepting a safety warning can change the position externally.
  useEffect(() => {
    setSelected(null);
    setDrag(null);
    setPromo(null);
    setNotice('');
  }, [p.fen, p.interactive]);

  const sqToXY = (s: Square) => {
    const [f, r] = fileRank(s);
    return flip ? [7 - f, r] : [f, 7 - r];
  };
  const xyToSq = (x: number, y: number) => (flip ? toSq(7 - x, y) : toSq(x, 7 - y));

  const targets = useMemo(() => (selected && p.legalTargets ? p.legalTargets(selected) : []), [selected, p.legalTargets, p.fen]);
  const risky = useMemo(
    () => new Set(selected && p.riskyTarget && p.interactive ? targets.filter((t) => p.riskyTarget!(selected, t.to)).map((t) => t.to) : []),
    [selected, targets, p.riskyTarget, p.interactive], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const inspect = useMemo(() => (selected && p.inspector ? inspectPiece(p.fen, selected) : null), [selected, p.inspector, p.fen]);
  const kingInCheck = chess.inCheck() ? board.flat().find((c) => c && c.type === 'k' && c.color === turn)?.square : undefined;

  const select = (s: Square | null) => {
    setSelected(s);
    p.onInspect?.(s);
  };

  const attempt = (from: Square, to: Square, byDrag: boolean) => {
    const t = targets.length ? targets : p.legalTargets?.(from) ?? [];
    const legal = t.filter((m) => m.to === to);
    if (!legal.length) return false;
    setCursorSquare(to);
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to, byDrag });
      return true;
    }
    const ok = p.onMove?.(from, to, undefined, byDrag) ?? false;
    if (ok) select(null);
    return ok;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || promo || drag) return;
    const next = arrowSquare(cursor, e.key, flip);
    if (next) {
      e.preventDefault();
      setCursorSquare(next);
      setNotice('');
    } else if (e.key === 'Escape') {
      select(null);
      setNotice('');
    } else if (e.key === 'Enter' && (p.interactive || p.onSquareClick)) {
      e.preventDefault();
      if (e.repeat) return;
      setNotice('');
      if (p.onSquareClick) p.onSquareClick(cursor);
      else if (selected && targets.some((t) => t.to === cursor)) attempt(selected, cursor, false);
      else if (chess.get(cursor)?.color === turn && p.legalTargets?.(cursor).length) select(cursor);
      else setNotice(selected ? 'Not a legal move.' : 'No legal move from this square.');
    }
  };

  const closePromotion = () => {
    setPromo(null);
    select(null);
    boardRef.current?.focus();
  };

  const onPromotionKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Escape') return closePromotion();
    if (e.key === 'Enter' && e.repeat) return e.preventDefault();
    if (e.key !== 'Tab' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    const step = e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
    buttons[(buttons.indexOf(e.target as HTMLButtonElement) + step + buttons.length) % buttons.length].focus();
  };

  const pointToSq = (clientX: number, clientY: number) => {
    const r = boardRef.current!.getBoundingClientRect();
    const x = Math.floor(((clientX - r.left) / r.width) * 8);
    const y = Math.floor(((clientY - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return xyToSq(x, y);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (promo) return;
    const s = pointToSq(e.clientX, e.clientY);
    if (!s) return;
    setCursorSquare(s);
    setNotice('');
    if (p.onSquareClick) {
      p.onSquareClick(s);
      return;
    }
    const piece = chess.get(s);
    if (selected && s !== selected && p.interactive && targets.some((t) => t.to === s)) {
      attempt(selected, s, false);
      return;
    }
    if (piece) {
      select(s);
      if (p.interactive && piece.color === turn) {
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        setDrag({ from: s, x: e.clientX, y: e.clientY, moved: false });
      }
    } else select(null);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const to = pointToSq(e.clientX, e.clientY);
    const d = drag;
    setDrag(null);
    if (d.moved && to && to !== d.from) attempt(d.from, to, true);
  };

  const dragPos = (() => {
    if (!drag?.moved || !boardRef.current) return null;
    const r = boardRef.current.getBoundingClientRect();
    return { x: ((drag.x - r.left) / r.width) * 100, y: ((drag.y - r.top) / r.height) * 100 };
  })();

  const hl = new Map<string, string>();
  p.highlights?.forEach((h) => hl.set(h.square, HL[h.color]));
  const animate = settings.animations;

  return (
    <div className="relative w-full select-none touch-none" style={{ aspectRatio: '1 / 1' }}>
      <div
        ref={boardRef}
        role="grid"
        aria-label={`Chess board, ${turn === 'w' ? 'white' : 'black'} to move`}
        tabIndex={playable ? 0 : undefined}
        aria-activedescendant={playable ? `${id}-${cursor}` : undefined}
        aria-describedby={playable ? id : undefined}
        className="group absolute inset-0 grid grid-cols-8 grid-rows-8 overflow-hidden rounded-[14px] shadow-lift focus-visible:outline-none"
        onKeyDown={playable ? onKeyDown : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {board.map((row, y) => (
          <div key={y} role="row" className="contents">
            {row.map((_, x) => {
              const s = xyToSq(x, y);
              const dark = (x + y) % 2 === 1;
              const isLast = p.lastMove && (p.lastMove.from === s || p.lastMove.to === s);
              const target = targets.find((t) => t.to === s);
              return (
                <div key={s} id={`${id}-${s}`} role="gridcell" aria-selected={selected === s}
                  aria-label={squareLabel(s, chess.get(s), { target: !!target, risky: risky.has(s), check: kingInCheck === s })}
                  className={`relative ${dark ? 'bg-sq-dark' : 'bg-sq-light'}`}>
                  {cursor === s && <div className="pointer-events-none absolute inset-1 z-10 hidden rounded-lg border-[3px] border-lime outline outline-2 outline-black group-focus-visible:block" />}
                  {isLast && <div className="absolute inset-0 bg-lime/45" />}
                  {selected === s && <div className="absolute inset-0 bg-brand/40" />}
                  <AnimatePresence>
                    {hl.has(s) && (
                      <motion.div key={hl.get(s)} className={`absolute inset-0 ${hl.get(s)}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
                    )}
                  </AnimatePresence>
                  {kingInCheck === s && <div className="absolute inset-0 bg-[radial-gradient(circle,rgb(var(--bad)/0.95)_0%,rgb(var(--bad)/0.45)_45%,transparent_75%)]" />}
                  {inspect?.controls.includes(s) && !chess.get(s) && !target && <div className="absolute inset-0 bg-bad/15" />}
                  {inspect?.attacking.includes(s) && <div className="absolute inset-[3px] rounded-md ring-[3px] ring-bad" />}
                  {inspect?.defending.includes(s) && <div className="absolute inset-[3px] rounded-md ring-[3px] ring-defend" />}
                  {target && (target.captured
                    ? <div className={`absolute inset-[6%] rounded-full ring-[4px] ring-inset ${risky.has(s) ? 'ring-bad/70' : 'ring-ink/25'}`} />
                    : <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${risky.has(s) ? 'h-[30%] w-[30%] bg-bad/75 ring-2 ring-white/70' : 'h-[28%] w-[28%] bg-ink/25'}`} />)}
                  {x === 0 && <span aria-hidden="true" className={`absolute left-1 top-0.5 font-mono text-[10px] font-medium ${dark ? 'text-sq-light' : 'text-sq-dark'}`}>{s[1]}</span>}
                  {y === 7 && <span aria-hidden="true" className={`absolute bottom-0 right-1 font-mono text-[10px] font-medium ${dark ? 'text-sq-light' : 'text-sq-dark'}`}>{s[0]}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {playable && <span id={id} className="sr-only">Arrow keys move between squares. {p.onSquareClick ? 'Enter marks a square.' : 'Enter selects a piece or plays a move. Escape cancels.'}</span>}
      {playable && <span className="sr-only" aria-live="polite">{notice}</span>}

      <div className="pointer-events-none absolute inset-0">
        {board.flat().map((c) => {
          if (!c) return null;
          const [x, y] = sqToXY(c.square);
          const dragging = drag?.moved && drag.from === c.square && dragPos;
          const anim = animate && p.animateLast && p.lastMove?.to === c.square;
          const from = anim ? sqToXY(p.lastMove!.from) : null;
          const style: React.CSSProperties = dragging
            ? { left: `${dragPos!.x - 6.25}%`, top: `${dragPos!.y - 6.25}%`, zIndex: 30, transform: 'scale(1.12)' }
            : { left: `${x * 12.5}%`, top: `${y * 12.5}%` };
          return (
            <motion.div
              key={`${c.square}-${anim ? p.fen : ''}`}
              className="absolute h-[12.5%] w-[12.5%] p-[2%]"
              style={style}
              initial={from ? { x: `${(from[0] - x) * 100}%`, y: `${(from[1] - y) * 100}%` } : false}
              animate={{ x: 0, y: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 40 }}
            >
              <img src={PIECE_IMG[c.color + c.type]} alt="" draggable={false} className="h-full w-full drop-shadow-[0_2px_1.5px_rgba(0,0,0,0.22)]" />
            </motion.div>
          );
        })}
      </div>

      <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          {Object.entries(ARROW).map(([k, c]) => (
            <marker key={k} id={`ah-${k}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: c }} />
            </marker>
          ))}
        </defs>
        {p.arrows?.map((a, i) => {
          const [x1, y1] = sqToXY(a.from), [x2, y2] = sqToXY(a.to);
          const cx1 = x1 + 0.5, cy1 = y1 + 0.5, cx2 = x2 + 0.5, cy2 = y2 + 0.5;
          const len = Math.hypot(cx2 - cx1, cy2 - cy1);
          const ex = cx2 - ((cx2 - cx1) / len) * 0.36, ey = cy2 - ((cy2 - cy1) / len) * 0.36;
          return (
            <motion.line
              key={`${a.from}${a.to}${a.color}${i}`}
              x1={cx1} y1={cy1} x2={ex} y2={ey}
              style={{ stroke: ARROW[a.color] }} strokeWidth={0.15} strokeLinecap="round"
              strokeDasharray={a.color === 'gold' ? '0.24 0.16' : undefined}
              markerEnd={`url(#ah-${a.color})`}
              initial={animate ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.35, delay: i * 0.05 }}
            />
          );
        })}
      </svg>

      {promo && (
        <div className="absolute inset-0 z-40 grid place-items-center rounded-[14px] bg-black/40 backdrop-blur-[2px]" onClick={closePromotion}>
          <div className="surface flex gap-2 p-2 shadow-lift" onClick={(e) => e.stopPropagation()} onKeyDown={onPromotionKey}
            role="dialog" aria-modal="true" aria-label="Choose a promotion piece">
            {(['q', 'r', 'b', 'n'] as const).map((t) => (
              <button
                key={t}
                autoFocus={t === 'q'}
                aria-label={{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[t]}
                className="h-16 w-16 rounded-xl p-1 transition hover:bg-surface2"
                onClick={() => {
                  closePromotion();
                  if (p.interactive) p.onMove?.(promo.from, promo.to, t, promo.byDrag);
                }}
              >
                <img src={PIECE_IMG[turn + t]} alt="" className="h-full w-full" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
