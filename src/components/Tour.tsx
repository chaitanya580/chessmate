// First-time guided tour: spotlights real parts of the screen (elements tagged data-tour="…").
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Button, LogoMark } from '../ui/primitives';
import { readJSON, writeJSON } from '../lib/scope';

export interface TourStep { target: string; title: string; body: string }

const KEY = 'chessmate.tours.v1';
export const tourSeen = (id: string) => !!readJSON<Record<string, boolean>>(KEY, {})[id];
export const markTourSeen = (id: string) => writeJSON(KEY, { ...readJSON<Record<string, boolean>>(KEY, {}), [id]: true });

const findEl = (t: string) => {
  const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${t}"]`)];
  return els.find((e) => e.getBoundingClientRect().width > 0) ?? null; // skip hidden (e.g. desktop-only) targets
};

export function Tour({ id, steps, onClose }: { id: string; steps: TourStep[]; onClose: () => void }) {
  const visible = useRef(steps.filter((s) => findEl(s.target)));
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const step = visible.current[i];

  const close = () => {
    markTourSeen(id);
    onClose();
  };
  const last = i === visible.current.length - 1;
  const next = () => (last ? close() : setI((x) => x + 1));

  useLayoutEffect(() => {
    const measure = () => setRect(step ? findEl(step.target)?.getBoundingClientRect() ?? null : null);
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step]);

  useEffect(() => { cardRef.current?.focus(); }, [i]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!step || !rect) return null;

  // Place the card beside the target if there's room, otherwise below/above it.
  const W = Math.min(320, window.innerWidth - 32), H = 210, pad = 16;
  let left: number, top: number;
  if (rect.right + W + pad * 2 < window.innerWidth) { left = rect.right + pad; top = rect.top + 8; }
  else if (rect.left - W - pad * 2 > 0) { left = rect.left - W - pad; top = rect.top + 8; }
  else { left = rect.left + rect.width / 2 - W / 2; top = rect.bottom + pad + H < window.innerHeight ? rect.bottom + pad : rect.top - H - pad; }
  left = Math.max(pad, Math.min(left, window.innerWidth - W - pad));
  top = Math.max(pad, Math.min(top, window.innerHeight - H - pad));

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Quick tour">
      <div className="absolute inset-0" onClick={close} />
      <motion.div
        className="pointer-events-none absolute rounded-2xl ring-2 ring-lime"
        style={{ boxShadow: '0 0 0 9999px rgb(16 18 16 / 0.6)' }}
        initial={false}
        animate={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }}
        transition={{ type: 'spring', stiffness: 300, damping: 32 }}
      />
      <motion.div
        ref={cardRef} tabIndex={-1} key={i}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        className="absolute rounded-2xl bg-surface p-5 shadow-lift outline-none"
        style={{ left, top, width: W }}
      >
        <div className="flex items-center gap-2">
          <LogoMark size={24} />
          <span className="text-xs font-medium text-muted">Quick tour · {i + 1} of {visible.current.length}</span>
          <button onClick={close} aria-label="Close tour" className="ml-auto grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-surface2 hover:text-ink"><X size={15} /></button>
        </div>
        <h2 className="mt-3 font-semibold">{step.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
        <div className="mt-4 flex items-center gap-2">
          <div className="flex gap-1" aria-hidden="true">
            {visible.current.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-4 bg-ink' : 'w-1.5 bg-line'}`} />)}
          </div>
          {i > 0 && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setI(i - 1)}>Back</Button>}
          <Button size="sm" variant="dark" className={i > 0 ? '' : 'ml-auto'} onClick={next}>{last ? 'Start playing' : 'Next'}</Button>
        </div>
      </motion.div>
    </div>
  );
}
