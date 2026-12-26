// ChessMate design system — reusable primitives.
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

/* ── Logo: the knight's L-move as a path — "understand every move" ── */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="rgb(var(--ink))" />
      <path d="M10 23 V9 H18" fill="none" stroke="rgb(var(--bg))" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.35" />
      <path d="M10 23 V9 H18" fill="none" stroke="rgb(var(--lime))" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset="0" />
      <circle cx="10" cy="23" r="2.6" fill="rgb(var(--bg))" />
      <circle cx="18" cy="9" r="3.4" fill="rgb(var(--lime))" />
    </svg>
  );
}
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!compact && <span className="text-[1.05rem] font-semibold tracking-tight">ChessMate</span>}
    </span>
  );
}

/* ── Button ── */
type Variant = 'primary' | 'secondary' | 'ghost' | 'dark' | 'danger';
type Size = 'sm' | 'md' | 'lg';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-brand-ink hover:brightness-110',
  dark: 'bg-ink text-bg hover:opacity-90',
  secondary: 'bg-surface text-ink shadow-soft ring-1 ring-line/70 hover:ring-line',
  ghost: 'text-ink hover:bg-surface2/80',
  danger: 'bg-bad/10 text-bad hover:bg-bad/15',
};
const SIZE: Record<Size, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-2.5 text-sm',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-base',
};
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, iconRight: IconR, className, children, ...rest }, ref,
) {
  const iconSize = size === 'lg' ? 18 : 16;
  return (
    <button
      ref={ref}
      className={cx('inline-flex shrink-0 select-none items-center justify-center font-medium transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40', VARIANT[variant], SIZE[size], className)}
      {...rest}
    >
      {Icon && <Icon size={iconSize} strokeWidth={2} aria-hidden="true" />}
      {children}
      {IconR && <IconR size={iconSize} strokeWidth={2} aria-hidden="true" />}
    </button>
  );
});

export function IconButton({ icon: Icon, label, active, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg transition hover:bg-surface2 active:scale-95 disabled:pointer-events-none disabled:opacity-40', active ? 'bg-ink text-bg hover:bg-ink' : 'text-ink', className)}
      {...rest}
    >
      <Icon size={17} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/* ── Badge ── */
export type Tone = 'neutral' | 'good' | 'bad' | 'defend' | 'learn' | 'brand' | 'lime';
const TONE: Record<Tone, string> = {
  neutral: 'bg-surface2 text-muted',
  good: 'bg-good/10 text-good',
  bad: 'bg-bad/10 text-bad',
  defend: 'bg-defend/10 text-defend',
  learn: 'bg-learn/15 text-learn',
  brand: 'bg-brand/10 text-brand',
  lime: 'bg-lime text-[rgb(28,30,27)]',
};
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', TONE[tone], className)}>{children}</span>;
}

/* ── Progress ── */
export function ProgressBar({ value, tone = 'brand', className, label }: { value: number; tone?: 'brand' | 'lime' | 'good'; className?: string; label?: string }) {
  const color = tone === 'lime' ? 'bg-lime' : tone === 'good' ? 'bg-good' : 'bg-brand';
  return (
    <div className={cx('h-1.5 overflow-hidden rounded-full bg-surface2', className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <motion.div className={cx('h-full rounded-full', color)} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ type: 'spring', stiffness: 90, damping: 20 }} />
    </div>
  );
}

export function ProgressRing({ value, size = 64, stroke = 6, children, tone = 'lime', label }: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: 'lime' | 'brand'; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone === 'lime' ? 'rgb(var(--lime))' : 'rgb(var(--brand))'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v) }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ── Switch ── */
export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <button
        type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}
      >
        <motion.span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow" animate={{ left: checked ? 18 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 32 }} />
      </button>
    </label>
  );
}

/* ── Segmented control ── */
export function Segmented<T extends string>({ value, onChange, options, size = 'md', label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md'; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-surface2/80 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('relative rounded-lg font-medium transition-colors', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm', value === o.value ? 'text-ink' : 'text-muted hover:text-ink')}>
          {value === o.value && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-lg bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Loading & empty states ── */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-surface2', className)} />;
}
export function ThinkingDots({ label = 'Thinking' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1" role="status" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-muted" animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  );
}
export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-surface2 text-muted"><Icon size={22} aria-hidden="true" /></div>
      <div className="mt-4 font-medium">{title}</div>
      <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Section header ── */
export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-md font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Modal ── */
export function Modal({ open, onClose, children, label, className }: { open: boolean; onClose: () => void; children: ReactNode; label: string; className?: string }) {
  return (
    <AnimatePresence>
      {open && <ModalLayer onClose={onClose} label={label} className={className}>{children}</ModalLayer>}
    </AnimatePresence>
  );
}

function ModalLayer({ onClose, children, label, className }: { onClose: () => void; children: ReactNode; label: string; className?: string }) {
  // While closing, the layer must never swallow clicks — even if the exit animation is delayed.
  const present = useIsPresent();
  return (
    <motion.div className={cx('fixed inset-0 z-50 grid place-items-center bg-[rgb(16_18_16/0.45)] p-4 backdrop-blur-[2px]', !present && 'pointer-events-none')}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label={label} aria-hidden={!present} className={cx('surface w-full max-w-md p-6 shadow-lift', className)}
        initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        {children}
      </motion.div>
    </motion.div>
  );
}
