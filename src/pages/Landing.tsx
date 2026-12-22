import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight, BrainCircuit, ChevronLeft, ChevronRight, Cpu, Eye, GraduationCap, LineChart as LineIcon, Lightbulb, MessageCircle, MousePointerClick, Puzzle, RotateCcw, Shield, Swords, Target,
} from 'lucide-react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { VerdictBadge } from '../components/bits';
import { computeFacts } from '../chess/analysis';
import type { Arrow, Highlight, Verdict } from '../coach/report';
import { BarList, Donut, LineChart } from '../ui/charts';
import { Button, Logo, LogoMark, cx } from '../ui/primitives';

/* Légal's Mate — a real 7-move trap. Arrows are computed live by the analysis layer. */
const DEMO: { uci: string; verdict: Verdict; text: string; attacking?: string; defending?: string; strategy?: string; danger?: string }[] = [
  { uci: 'e2e4', verdict: 'best', text: 'Great start! Your pawn takes the centre.', attacking: 'The pawn now controls d5 and f5.', strategy: 'Centre pawns open lines for your queen and bishop.' },
  { uci: 'e7e5', verdict: 'good', text: 'Black mirrors you and claims the centre too.' },
  { uci: 'g1f3', verdict: 'best', text: 'Nice move! Your knight develops toward the centre.', attacking: 'The knight attacks the pawn on e5.', strategy: 'Developing knights early prepares you to castle.' },
  { uci: 'd7d6', verdict: 'good', text: 'Black defends e5 with a pawn — solid, a little passive.', defending: 'The d6 pawn protects e5.' },
  { uci: 'f1c4', verdict: 'best', text: 'Your bishop aims straight at f7.', attacking: 'It eyes f7 — the weakest square near Black’s king.', strategy: 'f7 is only protected by the king early in the game.' },
  { uci: 'c8g4', verdict: 'good', text: 'Black pins your knight to your queen!', danger: 'If the knight on f3 moves, the bishop can take your queen on d1.' },
  { uci: 'b1c3', verdict: 'good', text: 'Another piece developed.', strategy: 'Two knights out, bishop active — you’re ahead in development.' },
  { uci: 'g7g6', verdict: 'mistake', text: 'Black ignores the danger around the king.' },
  { uci: 'f3e5', verdict: 'best', text: 'A sacrifice! The knight grabs e5 and leaves your queen hanging — on purpose.', attacking: 'The knight on e5 attacks the bishop on g4 and eyes f7.', danger: 'Your queen on d1 can be taken. Is it a trap…?' },
  { uci: 'g4d1', verdict: 'blunder', text: 'Black takes the queen — and walks into checkmate.' },
  { uci: 'c4f7', verdict: 'best', text: 'Check! The king’s only escape is e7.', attacking: 'The bishop checks the king and is defended by the knight.' },
  { uci: 'e8e7', verdict: 'forced', text: 'Forced — the king steps to e7.' },
  { uci: 'c3d5', verdict: 'checkmate', text: 'Checkmate! Three minor pieces beat a queen. This is Légal’s Mate.', strategy: 'Development and coordination matter more than material.' },
];

function useDemo() {
  return useMemo(() => {
    const c = new Chess();
    return DEMO.map((m) => {
      const fenBefore = c.fen();
      const f = computeFacts(fenBefore, { from: m.uci.slice(0, 2), to: m.uci.slice(2, 4) })!;
      c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4) });
      const arrows: Arrow[] = [];
      const highlights: Highlight[] = [];
      (f.fork ?? f.attacks.map((a) => a.square)).slice(0, 2).forEach((s) => arrows.push({ from: f.to, to: s, color: 'green' }));
      f.pins.slice(0, 1).forEach((p) => arrows.push({ from: p.attacker, to: p.back, color: 'red' }));
      f.defends.slice(0, 1).forEach((d) => arrows.push({ from: f.to, to: d.square, color: 'blue' }));
      f.hangingCreated.slice(0, 1).forEach((h) => highlights.push({ square: h.square, color: 'red' }));
      if (m.uci === 'c8g4') highlights.push({ square: 'd1', color: 'red' });
      return { ...m, san: f.san, fen: c.fen(), arrows, highlights, from: f.from, to: f.to };
    });
  }, []);
}

function DemoCoach({ i, steps }: { i: number; steps: ReturnType<typeof useDemo> }) {
  const s = steps[i];
  if (!s) {
    return (
      <div className="flex gap-2.5">
        <LogoMark size={28} />
        <div className="rounded-2xl rounded-tl-md bg-surface p-4 text-sm shadow-soft">Press <b>Next move</b> to watch a real game. After every move, the coach explains what it does.</div>
      </div>
    );
  }
  const mine = i % 2 === 0;
  return (
    <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
      {mine && <div className="flex justify-end"><span className="rounded-full bg-ink px-3 py-1 font-mono text-xs text-bg">You played {s.san}</span></div>}
      <div className="flex gap-2.5">
        <LogoMark size={28} />
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-surface p-4 shadow-soft">
          <div className="mb-1.5 flex items-center gap-2">{!mine && <span className="font-mono text-xs text-muted">Black: {s.san}</span>}<VerdictBadge v={s.verdict} /></div>
          <p className="font-medium leading-snug">{s.text}</p>
          {s.danger && <p className="mt-2 rounded-xl bg-bad/10 px-3 py-2 text-sm text-bad">{s.danger}</p>}
          <div className="mt-3 space-y-2 text-sm">
            {s.attacking && <p className="flex gap-2"><Swords size={15} className="mt-0.5 shrink-0 text-good" /><span><b className="text-xs uppercase tracking-wide text-muted">Attacking</b><br />{s.attacking}</span></p>}
            {s.defending && <p className="flex gap-2"><Shield size={15} className="mt-0.5 shrink-0 text-defend" /><span><b className="text-xs uppercase tracking-wide text-muted">Defending</b><br />{s.defending}</span></p>}
            {s.strategy && <p className="flex gap-2"><Lightbulb size={15} className="mt-0.5 shrink-0 text-learn" /><span><b className="text-xs uppercase tracking-wide text-muted">Strategy</b><br />{s.strategy}</span></p>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const FEATURES = [
  [MessageCircle, 'A coach on every move', 'After each move you get one plain-English sentence and up to three short insights: attacking, defending, strategy.'],
  [Eye, 'See it on the board', 'Green for attacks, blue for defence, red for danger and gold for learning moments. Click any piece to see what it controls.'],
  [Cpu, 'Grounded in Stockfish', 'Every claim comes from a world-class engine and rule-based tactic detection. The AI only puts them into words.'],
  [GraduationCap, 'Lessons that check your thinking', '20 interactive lessons. Any correct move counts, because answers are checked on the board, not against a single key.'],
  [Puzzle, 'Puzzles from your mistakes', 'Every position where you went wrong becomes a puzzle, so you practise exactly what you need.'],
  [Target, 'Opponents that blunder like people', 'The beginner bot makes realistic mistakes. You learn to spot them and punish them.'],
] as const;

const SAMPLE_TESTIMONIALS = [
  ['I’d watched hours of videos and still hung my queen. Seeing the red square before I moved fixed that in a week.', 'Sample learner A'],
  ['The “why is this bad?” button is the first time chess analysis has actually made sense to me.', 'Sample learner B'],
  ['My son plays a lesson every morning for the streak. He finally knows what a fork is.', 'Sample parent C'],
];

export function LandingPage({ go }: { go: (p: string) => void }) {
  const steps = useDemo();
  const [i, setI] = useState(-1);
  const cur = i >= 0 ? steps[i] : null;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-line/60 bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 md:px-6">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="ChessMate"><Logo /></button>
          <nav className="hidden gap-6 text-sm text-muted md:flex" aria-label="Sections">
            {[['how', 'How it works'], ['demo', 'Demo'], ['features', 'Features'], ['journey', 'Learning path']].map(([id, l]) => (
              <button key={id} onClick={() => scrollTo(id)} className="hover:text-ink">{l}</button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => go('/home')}>Open app</Button>
            <Button variant="dark" size="sm" onClick={() => go('/learn')}>Start learning</Button>
          </div>
        </div>
      </header>

      {/* 1. Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 md:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-medium shadow-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-lime ring-2 ring-lime/40" /> AI chess tutor for complete beginners
          </span>
          <h1 className="display mt-6 text-[2.75rem] leading-[1.02] md:text-4xl">
            Don’t just play chess.<br /><em className="text-brand">Understand</em> every move.
          </h1>
          <p className="mt-6 max-w-md text-md text-muted">
            ChessMate is a coach that sits beside you while you play. After every move it shows what the move attacks, what it defends and whether there was something better, with arrows right on the board.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => go('/learn')}>Start learning</Button>
            <Button size="lg" onClick={() => scrollTo('how')}>Explore how it works</Button>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted">
            <span><b className="font-semibold text-ink">Stockfish 16</b> analysis</span>
            <span><b className="font-semibold text-ink">20</b> interactive lessons</span>
            <span><b className="font-semibold text-ink">Free</b> to start</span>
          </div>
        </motion.div>

        <motion.div className="relative mx-auto w-full max-w-[480px]" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.1 }}>
          <Board fen={steps[5].fen} orientation="w" interactive={false} lastMove={{ from: 'c8', to: 'g4' }} arrows={[{ from: 'g4', to: 'd1', color: 'red' }, { from: 'c4', to: 'f7', color: 'green' }]} highlights={[{ square: 'f3', color: 'red' }]} />
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
            className="absolute -bottom-10 left-3 right-3 rounded-2xl bg-surface p-4 shadow-lift sm:-left-10 sm:right-auto sm:w-[310px]">
            <div className="flex items-center gap-2"><LogoMark size={22} /><span className="text-sm font-semibold">Coach</span><span className="ml-auto"><VerdictBadge v="good" /></span></div>
            <p className="mt-2 text-sm font-medium">Careful! Black just pinned your knight.</p>
            <p className="mt-1 text-sm text-muted">If the knight on f3 moves, the bishop on g4 captures your queen.</p>
          </motion.div>
        </motion.div>
      </section>

      {/* 2. How it works */}
      <section id="how" className="border-y border-line/60 bg-surface/50 py-20">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="eyebrow">How it works</div>
          <h2 className="display mt-3 max-w-2xl text-2xl md:text-3xl">A real engine does the thinking. Your coach does the explaining.</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-4">
            {[
              [MousePointerClick, 'You move', 'Drag a piece. Illegal moves simply aren’t allowed.'],
              [Cpu, 'Stockfish analyses', 'A world-class engine scores the position before and after your move.'],
              [BrainCircuit, 'Tactics are detected', 'Forks, pins, hanging pieces and threats are found on the actual board.'],
              [MessageCircle, 'The coach explains', 'The verified facts become one clear sentence, plus arrows on the board.'],
            ].map(([Icon, t, b], n) => {
              const I = Icon as typeof Cpu;
              return (
                <motion.li key={t as string} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: n * 0.08 }} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-bg"><I size={18} /></span>
                    <span className="font-mono text-xs text-muted">0{n + 1}</span>
                  </div>
                  <div className="mt-4 font-medium">{t as string}</div>
                  <p className="mt-1 text-sm text-muted">{b as string}</p>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* 3. Interactive demo */}
      <section id="demo" className="py-24">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="eyebrow">Try it</div>
          <h2 className="display mt-3 text-2xl md:text-3xl">Step through a real game with the coach.</h2>
          <p className="mt-2 max-w-xl text-muted">Légal’s Mate is a famous trap in which White gives up the queen on purpose. Watch how the coach explains each move.</p>
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,460px)_1fr]">
            <div>
              <Board fen={cur?.fen ?? new Chess().fen()} orientation="w" interactive={false} lastMove={cur ? { from: cur.from, to: cur.to } : null} animateLast arrows={cur?.arrows} highlights={cur?.highlights} />
              <div className="mt-4 flex items-center gap-2">
                <Button size="sm" icon={ChevronLeft} onClick={() => setI((x) => Math.max(-1, x - 1))} disabled={i < 0} aria-label="Previous move" />
                <Button size="sm" variant="dark" iconRight={ChevronRight} onClick={() => setI((x) => Math.min(steps.length - 1, x + 1))} disabled={i >= steps.length - 1}>Next move</Button>
                <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setI(-1)}>Restart</Button>
                <span className="ml-auto font-mono text-xs text-muted">{i + 1}/{steps.length}</span>
              </div>
            </div>
            <div className="min-h-[300px] rounded-3xl bg-surface2/60 p-5">
              <DemoCoach i={i} steps={steps} />
              {i === steps.length - 1 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => go('/play')}>Play your own game</Button>
                  <Button onClick={() => go('/learn')}>Learn this pattern</Button>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Features */}
      <section id="features" className="border-t border-line/60 py-24">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="eyebrow">Features</div>
          <h2 className="display mt-3 max-w-2xl text-2xl md:text-3xl">Learn by looking at the board, not reading walls of text.</h2>
          <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, t, b]) => (
              <div key={t}>
                <Icon size={20} className="text-brand" aria-hidden="true" />
                <div className="mt-3 font-medium">{t}</div>
                <p className="mt-1 text-sm leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Learning journey */}
      <section id="journey" className="bg-ink py-24 text-bg">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="text-xs font-medium uppercase tracking-[0.08em] opacity-60">Learning path</div>
          <h2 className="display mt-3 max-w-2xl text-2xl md:text-3xl">From “how does the knight move?” to strategic sacrifices.</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ['Beginner', ['Meet the pieces', 'Understanding the board', 'Understanding check', 'Protecting your pieces', 'Controlling the centre', 'Basic checkmates']],
              ['Intermediate', ['Forks', 'Pins', 'Skewers', 'Discovered attacks', 'Opening principles', 'Defensive tactics']],
              ['Advanced', ['Positional play', 'Pawn structures', 'Endgames', 'Strategic sacrifices']],
            ].map(([t, items], u) => (
              <div key={t as string}>
                <div className="flex items-center gap-3">
                  <span className={cx('grid h-9 w-9 place-items-center rounded-full text-sm font-semibold', u === 0 ? 'bg-lime text-[rgb(28,30,27)]' : 'bg-bg/10')}>{u + 1}</span>
                  <span className="font-medium">{t as string}</span>
                </div>
                <ol className="ml-[18px] mt-4 space-y-3 border-l border-bg/15 pl-6">
                  {(items as string[]).map((m, k) => (
                    <li key={m} className="relative text-sm opacity-80">
                      <span className={cx('absolute -left-[29px] top-1 h-2.5 w-2.5 rounded-full', u === 0 && k < 2 ? 'bg-lime' : 'bg-bg/25')} />{m}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Progress demo */}
      <section className="py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 md:px-6 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <div className="eyebrow">Progress tracking</div>
            <h2 className="display mt-3 text-2xl md:text-3xl">See yourself improve.</h2>
            <p className="mt-3 text-muted">Accuracy over time, the mistakes you make most often, and a lesson that fixes each one. Every chart answers a question you actually have.</p>
            <Button className="mt-6" iconRight={LineIcon} onClick={() => go('/progress')}>View my progress</Button>
          </div>
          <div className="surface p-6">
            <div className="mb-4 flex items-center justify-between"><span className="text-sm font-medium">Accuracy over time</span><span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] text-muted">Example data</span></div>
            <LineChart values={[48, 52, 50, 57, 61, 59, 66, 70, 68, 74]} height={110} ariaLabel="Example accuracy trend rising from 48% to 74%" labels={['Week 1', 'Week 4']} />
            <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr]">
              <Donut size={96} stroke={11} ariaLabel="Example results" parts={[{ value: 14, color: 'rgb(var(--good))', label: 'Wins' }, { value: 3, color: 'rgb(var(--muted))', label: 'Draws' }, { value: 9, color: 'rgb(var(--bad))', label: 'Losses' }]} center={<span className="text-sm font-semibold">54%</span>} />
              <BarList empty="" items={[{ label: 'Leaving pieces undefended', value: 7 }, { label: 'Missing opponent threats', value: 4 }, { label: 'Early queen moves', value: 2 }]} />
            </div>
          </div>
        </div>
      </section>

      {/* 7. Testimonials (sample) */}
      <section className="border-t border-line/60 py-24">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display text-2xl md:text-3xl">What learners say</h2>
            <span className="rounded-full bg-learn/15 px-3 py-1 text-xs font-medium text-learn">Sample testimonials — placeholder content, not real users</span>
          </div>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map(([q, who]) => (
              <figure key={who} className="border-l-2 border-lime pl-5">
                <blockquote className="display text-lg leading-snug">“{q}”</blockquote>
                <figcaption className="mt-3 text-sm text-muted">— {who} <span className="opacity-70">(sample)</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Final CTA */}
      <section className="px-4 pb-24 md:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand px-6 py-16 text-center text-brand-ink md:py-20">
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-lime/25 blur-3xl" />
          <h2 className="display relative mx-auto max-w-2xl text-2xl md:text-3xl">Your first lesson takes three minutes.</h2>
          <p className="relative mt-3 opacity-80">No account needed. Your progress is saved as you go.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={() => go('/learn')} className="inline-flex h-12 items-center gap-2 rounded-xl bg-lime px-6 font-medium text-[rgb(28,30,27)] transition hover:brightness-105">Start learning <ArrowRight size={18} /></button>
            <button onClick={() => go('/play')} className="inline-flex h-12 items-center rounded-xl bg-white/10 px-6 font-medium transition hover:bg-white/15">Play a coached game</button>
          </div>
        </div>
      </section>

      {/* 9. Footer */}
      <footer className="border-t border-line/60 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-6">
          <Logo />
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            {[['/play', 'Play'], ['/learn', 'Learn'], ['/puzzles', 'Puzzles'], ['/progress', 'Progress'], ['/settings', 'Settings'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/refunds', 'Refunds']].map(([p, l]) => (
              <button key={p} onClick={() => go(p)} className="hover:text-ink">{l}</button>
            ))}
          </nav>
          <div className="text-xs">Engine: Stockfish 16 (GPLv3) · Pieces: cburnett (BSD) · © 2026 ChessMate</div>
        </div>
      </footer>
    </div>
  );
}
