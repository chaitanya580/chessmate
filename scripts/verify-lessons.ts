// Verifies every lesson: positions are legal, every puzzle has at least one solution, and known
// trap moves are rejected. Run with: npm run verify:lessons
import { Chess } from 'chess.js';
import { LESSONS, START } from '../src/learn/lessons';
import { findTargets, solutions } from '../src/learn/goals';

const TRAPS: Record<string, string[]> = {
  // lesson id → moves that must NOT be accepted
  'piece-values': ['d1d5'], // Qxd5 loses the queen to the rook on a5
  'piece-safety': ['d4b5', 'd4c6'], // defended bishop / pawn
  'opening-principles': ['b1a3'], // Na3 develops but ignores the centre
  'discovered': ['e4d6', 'e4f6'], // discovered check without winning the queen
};

let errors = 0;
const fail = (msg: string) => { errors++; console.log('  ✗ ' + msg); };

for (const lesson of LESSONS) {
  console.log(`${lesson.track.padEnd(12)} ${lesson.id}`);
  const accepted = new Set<string>();
  lesson.steps.forEach((step, i) => {
    const tag = `step ${i + 1} (${step.kind})`;
    const fen = 'fen' in step && step.fen ? step.fen : START;
    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch (e) {
      return fail(`${tag}: invalid FEN ${fen} — ${e}`);
    }
    switch (step.kind) {
      case 'move': {
        if (step.accept) {
          for (const u of step.accept) {
            try { new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); accepted.add(u); }
            catch { fail(`${tag}: accepted move ${u} is illegal`); }
          }
          console.log(`  ✓ ${tag}: accepts ${step.accept.join(', ')}`);
        } else {
          const sols = solutions(fen, step.goals ?? ['any'], step.piece);
          sols.forEach((s) => accepted.add(s));
          if (!sols.length) fail(`${tag}: NO move satisfies ${step.goals?.join('+')}`);
          else console.log(`  ✓ ${tag}: ${sols.length} solution(s): ${sols.slice(0, 8).map((u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san).join(', ')}`);
        }
        break;
      }
      case 'find': {
        const t = findTargets(fen, step.target, step.square, step.color, step.squares);
        if (!t.length) fail(`${tag}: no target squares`);
        else console.log(`  ✓ ${tag}: ${t.length} target(s): ${t.join(' ')}`);
        break;
      }
      case 'demo':
      case 'line': {
        const c = new Chess(fen);
        for (const m of step.moves) {
          try { c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }); }
          catch { fail(`${tag}: illegal line move ${m.uci}`); break; }
        }
        if (step.kind === 'demo' || c.turn() === step.side) console.log(`  ✓ ${tag}: ${step.moves.length} moves`);
        else console.log(`  ✓ ${tag}: ${step.moves.length} moves (ends on the user's move)`);
        break;
      }
      case 'play':
        if (chess.isGameOver()) fail(`${tag}: game already over`);
        else console.log(`  ✓ ${tag}: ${step.goal} within ${step.maxMoves}`);
        break;
      case 'quiz': {
        const n = step.options.filter((o) => o.correct).length;
        if (n !== 1) fail(`${tag}: ${n} correct options (expected 1)`);
        break;
      }
    }
  });
  for (const t of TRAPS[lesson.id] ?? []) if (accepted.has(t)) fail(`trap move ${t} is accepted`);
}

console.log(errors ? `\n${errors} problem(s) found` : '\nAll lessons verified.');
process.exit(errors ? 1 : 0);
