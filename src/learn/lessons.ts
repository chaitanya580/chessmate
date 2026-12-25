// Lesson content. Positions are verified by scripts/verify-lessons (every puzzle has a solution,
// every trap move fails), so editing a FEN here is safe as long as that check still passes.
import type { Color, PieceSymbol, Square } from 'chess.js';
import type { Arrow, Highlight } from 'chess-move-explainer';
import type { FindTarget, Goal } from './goals';

export type Track = 'beginner' | 'intermediate' | 'advanced';

export type Step =
  | { kind: 'explain'; text: string; fen: string; arrows?: Arrow[]; highlights?: Highlight[] }
  | { kind: 'find'; text: string; fen: string; target: FindTarget; square?: Square; color?: Color; squares?: Square[]; success: string }
  | { kind: 'demo'; text: string; fen?: string; moves: { uci: string; note: string }[]; success: string }
  | { kind: 'move'; text: string; fen: string; goals?: Goal[]; accept?: string[]; piece?: PieceSymbol; success: string }
  | { kind: 'quiz'; text: string; fen?: string; arrows?: Arrow[]; highlights?: Highlight[]; options: { text: string; correct?: boolean; why: string }[] }
  | { kind: 'line'; text: string; fen?: string; side: Color; moves: { uci: string; note: string }[]; success: string }
  | { kind: 'play'; text: string; fen: string; goal: 'mate' | 'promote'; maxMoves: number; success: string };

export interface Lesson { id: string; track: Track; title: string; blurb: string; icon: string; steps: Step[] }

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const A = (from: Square, to: Square, color: Arrow['color'] = 'green'): Arrow => ({ from, to, color });
const H = (square: Square, color: Highlight['color'] = 'yellow'): Highlight => ({ square, color });

export const TRACKS: Record<Track, { title: string; blurb: string }> = {
  beginner: { title: 'Beginner', blurb: 'The pieces, the board, check, safety and your first checkmates' },
  intermediate: { title: 'Intermediate', blurb: 'Tactics that win material, opening principles and defence' },
  advanced: { title: 'Advanced', blurb: 'Positional play, pawn structures, endgames and sacrifices' },
};

const ALL: Lesson[] = [
  // ───────────────────────────── BEGINNER ─────────────────────────────
  {
    id: 'piece-moves', track: 'beginner', icon: '♞', title: 'How each piece moves',
    blurb: 'Rook, bishop, knight, queen, king and pawn',
    steps: [
      { kind: 'explain', fen: START, text: 'Chess is played on an 8×8 board. White moves first, then the players take turns. Each type of piece moves in its own way. Let’s meet them one at a time.' },
      { kind: 'find', fen: '4k3/8/8/8/3R4/8/8/4K3 w - - 0 1', target: 'moves', square: 'd4', text: 'The ROOK moves in straight lines — up, down, left or right — as far as it likes.\n\nClick every square the rook on d4 can move to, then press Check.', success: 'Perfect! The rook controls its whole row and column.' },
      { kind: 'find', fen: '4k3/8/8/8/3B4/8/8/4K3 w - - 0 1', target: 'moves', square: 'd4', text: 'The BISHOP moves diagonally, as far as it likes. A bishop always stays on squares of one colour.\n\nClick every square the bishop on d4 can reach.', success: 'Great! Notice the bishop never leaves the dark squares.' },
      { kind: 'explain', fen: '4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1', arrows: [A('d4', 'd8'), A('d4', 'h8'), A('d4', 'h4'), A('d4', 'g1'), A('d4', 'd1'), A('d4', 'a1'), A('d4', 'a4'), A('d4', 'a7')], text: 'The QUEEN combines the rook and the bishop: straight lines AND diagonals. That makes her the most powerful piece.' },
      { kind: 'find', fen: '4k3/8/8/8/3N4/8/8/4K3 w - - 0 1', target: 'moves', square: 'd4', text: 'The KNIGHT moves in an “L”: two squares in one direction, then one square sideways. It is the only piece that can jump over others.\n\nClick every square the knight on d4 can jump to.', success: 'Exactly — 8 squares. Knights are strongest in the centre.' },
      { kind: 'find', fen: '4k3/8/8/8/8/3K4/8/8 w - - 0 1', target: 'moves', square: 'd3', text: 'The KING moves one square in any direction. It is the most important piece: if it is trapped, you lose.\n\nClick every square the king on d3 can step to.', success: 'Right! One step in any of the 8 directions.' },
      { kind: 'explain', fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', arrows: [A('e4', 'e5', 'blue'), A('e4', 'd5', 'red')], text: 'PAWNS move straight forward one square (two on their very first move), but they CAPTURE diagonally forward. Blue: where the pawn can move. Red: what it can capture.' },
      { kind: 'move', fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', accept: ['e4d5'], text: 'Your turn: capture the black pawn with your pawn.', success: 'Nice capture! Pawns take diagonally.' },
      { kind: 'move', fen: '4k3/8/2r5/8/3N4/8/8/7K w - - 0 1', goals: ['win-material'], piece: 'n', text: 'Use your knight’s L-shaped jump to capture the black rook.', success: 'You won a rook (5 points) with a knight (3 points)!' },
    ],
  },
  {
    id: 'special-moves', track: 'beginner', icon: '✦', title: 'Special moves',
    blurb: 'Castling, promotion and en passant',
    steps: [
      { kind: 'explain', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', arrows: [A('e1', 'g1', 'blue'), A('h1', 'f1', 'blue')], text: 'CASTLING is a special king move: the king slides two squares toward a rook, and that rook jumps to the other side of the king. It tucks your king into safety and wakes up your rook.\n\nYou may castle only if neither piece has moved, the squares between them are empty, and your king is not in check or passing through an attacked square.' },
      { kind: 'move', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', goals: ['castle'], text: 'Castle! Drag your king two squares toward either rook.', success: 'Castled! Your king is safe behind its pawns.' },
      { kind: 'move', fen: '4k3/1P6/8/8/8/8/8/4K3 w - - 0 1', goals: ['promote'], text: 'PROMOTION: when a pawn reaches the far side of the board it becomes any piece you like — almost always a queen.\n\nPush your pawn and promote it.', success: 'A brand new queen! This is why passed pawns are so dangerous.' },
      { kind: 'explain', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', arrows: [A('e5', 'd6', 'red')], highlights: [H('d5', 'red')], text: 'EN PASSANT (“in passing”): black’s pawn just jumped two squares from d7 to d5, landing right beside your pawn. On this move only, your pawn may capture it as if it had moved one square — by moving to d6.' },
      { kind: 'move', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', accept: ['e5d6'], text: 'Capture en passant: move your e5 pawn to d6.', success: 'En passant! The black pawn disappears from d5.' },
    ],
  },
  {
    id: 'piece-values', track: 'beginner', icon: '⚖', title: 'Meet the pieces',
    blurb: 'The six pieces, what they’re worth, fair trades',
    steps: [
      { kind: 'explain', fen: START, highlights: [H('e1', 'yellow'), H('e8', 'yellow')], text: 'Each side starts with 16 pieces: 8 pawns, 2 rooks, 2 knights, 2 bishops, a queen and a king.\n\nThe KING (highlighted) is the most important piece. The whole game is about trapping the enemy king while keeping yours safe.' },
      { kind: 'explain', fen: START, highlights: [H('d1', 'green'), H('d8', 'green'), H('a1', 'blue'), H('h1', 'blue'), H('a8', 'blue'), H('h8', 'blue')], text: 'The QUEEN (green) is the strongest piece. ROOKS (blue) sit in the corners, KNIGHTS next to them, and BISHOPS next to the king and queen.\n\nTip: the queen starts on her own colour — the white queen on the light square d1, the black queen on the dark square d8.' },
      { kind: 'quiz', fen: START, text: 'Which piece is the most valuable to trade?', options: [
        { text: 'The king', why: 'The king can never be captured or traded — losing it ends the game, so it has no trade value.' },
        { text: 'The queen', correct: true, why: 'Right — the queen (9 points) is the most valuable piece you can actually trade.' },
        { text: 'A rook', why: 'Rooks are strong (5 points), but the queen is worth almost two rooks.' },
      ] },
      { kind: 'explain', fen: START, text: 'Pieces have rough point values that help you judge trades:\n\n• Pawn = 1\n• Knight = 3, Bishop = 3\n• Rook = 5\n• Queen = 9\n• King = priceless (you can’t trade it)\n\nA good trade gives away fewer points than it wins.' },
      { kind: 'quiz', fen: '4k3/8/3p4/4p3/3N4/8/8/4K3 w - - 0 1', arrows: [A('d4', 'e5', 'green'), A('d6', 'e5', 'red')], text: 'Your knight can capture the pawn on e5 — but the pawn on d6 would then capture your knight. Is Nxe5 a good idea?', options: [
        { text: 'Yes — I win a pawn', why: 'You win a pawn (1) but lose your knight (3). That’s −2 for you.' },
        { text: 'No — I lose more than I win', correct: true, why: 'Correct. The e5 pawn is DEFENDED. You would give 3 points for 1.' },
      ] },
      { kind: 'quiz', text: 'You can capture a black rook with your bishop, and then black recaptures your bishop. Who comes out ahead?', options: [
        { text: 'White (me)', correct: true, why: 'Yes: you win 5 points and lose 3. This is called “winning the exchange”.' },
        { text: 'Black', why: 'Count it: rook 5 for bishop 3 means you are +2.' },
        { text: 'Nobody, it’s equal', why: 'A rook is worth more than a bishop (5 vs 3), so it isn’t equal.' },
      ] },
      { kind: 'move', fen: '4k3/8/8/r2n3b/8/8/8/3QK3 w - - 0 1', goals: ['win-material'], text: 'Black has two pieces your queen can capture. Only ONE of them is safe to take. Find the free capture.', success: 'Well spotted! The bishop was undefended. Taking the knight would have lost your queen to the rook on a5.' },
    ],
  },
  {
    id: 'check', track: 'beginner', icon: '♚', title: 'Understanding check',
    blurb: 'Attack the king — and escape when attacked',
    steps: [
      { kind: 'explain', fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1', arrows: [A('e1', 'e8', 'red')], text: 'When a king is attacked, it is in CHECK. The player in check MUST get out of it immediately, in one of three ways:\n\n1. Move the king to a safe square\n2. Block the attack\n3. Capture the attacking piece' },
      { kind: 'move', fen: '4k3/8/8/8/8/8/8/R5K1 w - - 0 1', goals: ['check'], text: 'Give check with your rook.', success: 'Check! The black king must respond.' },
      { kind: 'move', fen: '6k1/8/8/8/8/8/6PP/r5K1 w - - 0 1', goals: ['any'], text: 'Now YOU are in check from the rook on a1. Get out of check! (The board only lets you play moves that escape.)', success: 'Safe! When you’re in check, look for all three escapes: move, block or capture.' },
      { kind: 'move', fen: '6k1/8/8/8/8/8/5BPP/r6K w - - 0 1', goals: ['any'], text: 'Check again — and this time your king has no safe square. BLOCK the check by putting a piece in the way.', success: 'Blocked! Your bishop now stands between the rook and your king.' },
      { kind: 'quiz', text: 'Your king is in check. Which of these is NOT allowed?', options: [
        { text: 'Moving the king to a safe square', why: 'That’s allowed — it’s the most common way to escape.' },
        { text: 'Capturing the checking piece', why: 'Allowed — and often the best answer.' },
        { text: 'Castling out of check', correct: true, why: 'Correct — you can never castle while in check.' },
      ] },
    ],
  },
  {
    id: 'basic-mates', track: 'beginner', icon: '♛', title: 'Basic checkmates',
    blurb: 'Back-rank mate and king-and-queen mate',
    steps: [
      { kind: 'explain', fen: 'R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1', arrows: [A('a8', 'g8', 'red')], text: 'CHECKMATE is a check with no escape: the king can’t move to safety, nothing can block, and nothing can capture the attacker. Checkmate wins the game.\n\nHere the black king is trapped by its own pawns — this is called a “back-rank mate”.' },
      { kind: 'move', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', goals: ['mate'], text: 'Deliver checkmate in one move.', success: 'Back-rank mate! The pawns that protect the king also trap it.' },
      { kind: 'move', fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', goals: ['mate'], text: 'Your king and queen work together. Find checkmate in one.', success: 'Checkmate! Your king guards the escape squares while the queen gives check.' },
      { kind: 'demo', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', text: 'Watch the fastest checkmate possible — “Fool’s Mate”. Press Next to step through it.', moves: [
        { uci: 'f2f3', note: '1.f3?! White weakens the diagonal toward the king.' },
        { uci: 'e7e5', note: '1…e5 Black opens a path for the queen.' },
        { uci: 'g2g4', note: '2.g4?? The second weakening move — the e1–h4 diagonal is now wide open.' },
        { uci: 'd8h4', note: '2…Qh4#. Checkmate! The king is attacked and has no escape, block or capture.' },
      ], success: 'Lesson: in the opening, don’t push the pawns in front of your king without a reason.' },
    ],
  },
  {
    id: 'opening-principles', track: 'intermediate', icon: '🏁', title: 'Opening principles',
    blurb: 'Centre, development, king safety',
    steps: [
      { kind: 'explain', fen: START, highlights: [H('d4'), H('e4'), H('d5'), H('e5')], text: 'The first ~10 moves are the OPENING. Three simple rules will get you a good position every time:\n\n1. Control the centre (the yellow squares)\n2. Develop your knights and bishops\n3. Castle to keep your king safe' },
      { kind: 'move', fen: START, goals: ['center-pawn'], text: 'Rule 1: play a pawn move that grabs a centre square.', success: 'Great start — that pawn controls the centre and opens lines for your pieces.' },
      { kind: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', goals: ['develop-center'], piece: 'n', text: 'Rule 2: develop a knight to a square where it points at the centre.', success: 'Knights love c3 and f3 — from there they hit the centre squares.' },
      { kind: 'move', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', goals: ['develop', 'safe'], piece: 'b', text: 'Now develop your light-squared bishop to a safe square.', success: 'Developed! Bc4 and Bb5 are the most popular choices here.' },
      { kind: 'quiz', fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', text: 'White brought the queen out on move 2. Why do coaches warn against this?', options: [
        { text: 'The queen is too weak in the opening', why: 'The queen is the strongest piece — that’s exactly the problem: she must run when attacked.' },
        { text: 'Black can attack her while developing, gaining time', correct: true, why: 'Yes! Moves like …Nc6 and …Nf6 develop AND chase the queen, so black gets ahead in development.' },
        { text: 'It is against the rules', why: 'It’s legal — just usually not a good idea.' },
      ] },
      { kind: 'move', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', goals: ['castle'], text: 'Rule 3: your knight and bishop are out. Castle now!', success: 'Textbook opening: centre pawn, two pieces developed, king castled.' },
    ],
  },
  {
    id: 'piece-safety', track: 'beginner', icon: '🛡', title: 'Protecting your pieces',
    blurb: 'Spot hanging pieces before your opponent does',
    steps: [
      { kind: 'explain', fen: '4k3/8/3p4/4N3/8/8/8/6K1 w - - 0 1', arrows: [A('d6', 'e5', 'red')], highlights: [H('e5', 'red')], text: 'A piece is HANGING when it can be captured and you can’t win it back — either nobody defends it, or a cheaper enemy piece attacks it.\n\nMost beginner games are lost to hanging pieces, not to fancy tactics. Before every move, ask: “What can my opponent capture?”' },
      { kind: 'find', fen: '4k3/8/3p4/4N3/8/2b5/8/R5K1 w - - 0 1', target: 'hanging', color: 'w', text: 'Click every WHITE piece that is hanging right now.', success: 'Right: the knight is attacked by a pawn, and the rook by a cheaper bishop.' },
      { kind: 'move', fen: '4k3/8/8/5n2/3Q4/8/8/4K3 w - - 0 1', goals: ['safe'], text: 'The black knight attacks your queen! Move her to a square where she is safe.', success: 'Queen saved. (Capturing the knight was even better if you found it!)' },
      { kind: 'move', fen: '4k3/8/2p1r3/1b6/3N4/8/8/7K w - - 0 1', goals: ['win-material'], piece: 'n', text: 'Your knight can capture three different things. Only one capture wins material — find it.', success: 'The rook was undefended. The bishop and pawn were both protected.' },
    ],
  },

  // ───────────────────────────── INTERMEDIATE ─────────────────────────────
  {
    id: 'forks', track: 'intermediate', icon: '⑂', title: 'Forks',
    blurb: 'One piece, two targets',
    steps: [
      { kind: 'explain', fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1', arrows: [A('c7', 'e8'), A('c7', 'a8')], text: 'A FORK is when one piece attacks two (or more) enemy pieces at once. Your opponent can only save one!\n\nKnights are the best forkers because they attack in an unusual pattern.' },
      { kind: 'move', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', goals: ['fork'], text: 'Find the knight fork.', success: 'Nc7+ forks the king and rook. After the king moves, you take the rook.' },
      { kind: 'move', fen: '2q3k1/8/8/3N4/8/8/8/6K1 w - - 0 1', goals: ['fork'], piece: 'n', text: 'Fork the king and the queen.', success: 'Ne7+! The “royal fork” — the queen is lost.' },
      { kind: 'move', fen: '4k3/8/2n1b3/8/3PP3/8/8/4K3 w - - 0 1', goals: ['fork'], piece: 'p', text: 'Even a humble pawn can fork. Find it.', success: 'd5 attacks both the knight and the bishop. Pawn forks are deadly because the pawn is worth so little.' },
      { kind: 'move', fen: '4k3/8/8/8/1n6/8/8/3QK3 w - - 0 1', goals: ['fork'], piece: 'q', text: 'Use your queen to fork the king and the undefended knight.', success: 'Qa4+ checks the king along the diagonal and attacks the knight next to it.' },
    ],
  },
  {
    id: 'pins', track: 'intermediate', icon: '📌', title: 'Pins',
    blurb: 'Freeze a piece in place',
    steps: [
      { kind: 'explain', fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', arrows: [A('b5', 'e8', 'red')], text: 'A PIN happens when a piece can’t move because it would expose a more valuable piece behind it.\n\nHere the knight on c6 is pinned to the king: moving it would put the king in check, which is illegal. This is an ABSOLUTE pin.' },
      { kind: 'move', fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', goals: ['pin'], piece: 'b', text: 'Pin the black knight to the king with your bishop.', success: 'Bb5 pins the knight — it’s frozen.' },
      { kind: 'move', fen: '3qk3/8/5n2/8/8/8/8/2B1K3 w - - 0 1', goals: ['pin'], piece: 'b', text: 'Now pin the knight to the QUEEN. (A pin to a piece other than the king is a RELATIVE pin — the knight may move, but then the queen falls.)', success: 'Bg5! If the knight moves, you capture the queen.' },
      { kind: 'quiz', fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', arrows: [A('b5', 'e8', 'red')], text: 'In this position, can the pinned knight on c6 legally move?', options: [
        { text: 'Yes, any piece can always move', why: 'Not when moving it would leave its own king in check — that is never allowed.' },
        { text: 'No — it would expose its king to check', correct: true, why: 'Correct. Pinned to the king means completely frozen.' },
      ] },
    ],
  },
  {
    id: 'skewers', track: 'intermediate', icon: '🍢', title: 'Skewers',
    blurb: 'The reverse pin',
    steps: [
      { kind: 'explain', fen: '8/1q6/8/8/4k3/8/6B1/K7 b - - 0 1', arrows: [A('g2', 'b7', 'red')], text: 'A SKEWER is a pin in reverse: you attack a valuable piece, it must move out of the way, and then you capture the piece behind it.' },
      { kind: 'move', fen: '8/1q6/8/8/4k3/7B/8/K7 w - - 0 1', goals: ['skewer'], text: 'Skewer the king and queen with your bishop.', success: 'Bg2+! The king must move, and the queen on b7 falls.' },
      { kind: 'move', fen: '8/8/8/3k3q/8/8/8/R5K1 w - - 0 1', goals: ['skewer'], piece: 'r', text: 'Now use your rook to skewer the king and queen along a rank.', success: 'Ra5+! After the king steps away, Rxh5 wins the queen.' },
    ],
  },
  {
    id: 'discovered', track: 'intermediate', icon: '💥', title: 'Discovered attacks',
    blurb: 'Move one piece, unleash another',
    steps: [
      { kind: 'explain', fen: '4q2k/8/8/8/8/4B3/8/K3R3 w - - 0 1', arrows: [A('e1', 'e8', 'gold')], text: 'A DISCOVERED ATTACK happens when you move a piece out of the way and reveal an attack from the piece behind it. The moving piece can make its own threat at the same time — two threats in one move!' },
      { kind: 'move', fen: '4q2k/8/8/8/8/4B3/8/K3R3 w - - 0 1', goals: ['discovered'], piece: 'b', text: 'Move your bishop to uncover an attack from your rook on the black queen.', success: 'The rook now hits the queen. Bc5 even attacks the queen a second way!' },
      { kind: 'move', fen: '4k3/8/8/2q5/4N3/8/8/4R1K1 w - - 0 1', goals: ['discovered', 'win-material'], piece: 'n', text: 'DISCOVERED CHECK: any knight move gives check from your rook. Which knight move also wins the queen?', success: 'Nxc5+! Black must deal with the check, so the queen capture is free.' },
    ],
  },
  {
    id: 'mate-patterns', track: 'intermediate', icon: '♛', title: 'Mating patterns',
    blurb: 'Back rank, smothered mate and more',
    steps: [
      { kind: 'move', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', goals: ['mate'], text: 'BACK-RANK MATE: the king is boxed in by its own pawns. Finish it.', success: 'Rd8#. Tip: in your own games, make “luft” (an escape square) with h3 or g3 later in the game.' },
      { kind: 'move', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', goals: ['mate'], text: 'This is the famous SCHOLAR’S MATE trap. Black’s last move blundered. Mate in one!', success: 'Qxf7#. The f7 pawn is only defended by the king — a classic beginner target.' },
      { kind: 'move', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', goals: ['mate'], piece: 'n', text: 'SMOTHERED MATE: the king is surrounded by its own pieces. Only a knight can deliver this mate.', success: 'Nf7#. The king is smothered by its own rook and pawns.' },
      { kind: 'move', fen: '7k/8/6K1/8/8/8/1Q6/8 w - - 0 1', goals: ['mate'], piece: 'q', text: 'KING & QUEEN mate: your king already guards the squares next to the enemy king. Find the queen move that finishes it.', success: 'Checkmate! Qg7# (queen protected by your king) and Qb8# (back-rank style) both work.' },
    ],
  },
  {
    id: 'positional', track: 'advanced', icon: '🧭', title: 'Positional play',
    blurb: 'Open files, active pieces, good trades',
    steps: [
      { kind: 'explain', fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', highlights: [H('c1'), H('c8'), H('d1'), H('d8'), H('e1'), H('e8')], text: 'When there are no immediate tactics, improve your pieces. Rooks love OPEN FILES — columns with no pawns — where they can reach deep into the enemy camp.' },
      { kind: 'move', fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', goals: ['open-file'], piece: 'r', text: 'Put your rook on an open file.', success: 'Now your rook controls the whole file and may invade on the 7th or 8th rank.' },
      { kind: 'quiz', text: 'In an open position with pawns on both sides of the board, which minor piece is usually stronger?', options: [
        { text: 'Bishop', correct: true, why: 'Yes — a bishop is long-range and can swing from one side of the board to the other in a single move.' },
        { text: 'Knight', why: 'Knights shine in CLOSED positions with locked pawns and outposts, but are slow over long distances.' },
      ] },
      { kind: 'quiz', text: 'You are ahead by a whole piece. What should you usually do?', options: [
        { text: 'Avoid trades and keep everything complicated', why: 'Complications give your opponent chances to swindle you.' },
        { text: 'Trade pieces to simplify the position', correct: true, why: 'Correct — every trade makes your extra piece count for more, and endgames are easier to win when you’re ahead.' },
      ] },
    ],
  },

  // ───────────────────────────── ADVANCED ─────────────────────────────
  {
    id: 'pawn-structure', track: 'advanced', icon: '♙', title: 'Pawn structure',
    blurb: 'Passed, isolated and doubled pawns',
    steps: [
      { kind: 'explain', fen: '4k3/pp3p1p/8/3P4/8/5P2/P4PPP/4K3 w - - 0 1', highlights: [H('d5', 'green'), H('f2', 'red'), H('f3', 'red')], text: 'Pawns can’t move backwards, so pawn weaknesses are permanent:\n\n• PASSED pawn (green): no enemy pawn can stop it — a future queen!\n• DOUBLED pawns (red): two pawns on one file block each other.\n• ISOLATED pawn: no friendly pawns on the files next to it, so only pieces can defend it.' },
      { kind: 'find', fen: '4k3/pp4pp/8/3P4/8/8/P5PP/4K3 w - - 0 1', target: 'passed', color: 'w', text: 'Click White’s passed pawn(s): pawns with no black pawns ahead of them on their own file or the files next to it.', success: 'The d5 pawn is passed — nothing can block it except pieces.' },
      { kind: 'quiz', fen: '4k3/pp4pp/8/3P4/8/8/P5PP/4K3 w - - 0 1', text: 'Why is an isolated pawn considered a weakness?', options: [
        { text: 'It can’t move forward', why: 'It can move like any pawn — the problem is defending it.' },
        { text: 'No pawn can ever defend it, and the square in front of it makes a great outpost for enemy pieces', correct: true, why: 'Exactly. It must be guarded by pieces, which then become passive.' },
      ] },
      { kind: 'play', fen: '8/8/8/8/8/k7/6P1/6K1 w - - 0 1', goal: 'promote', maxMoves: 8, text: 'Race! The black king is far away. Push your passed pawn to promotion before the king catches it. (Stockfish defends.)', success: 'Promoted! A passed pawn far from the enemy king is often decisive.' },
    ],
  },
  {
    id: 'endgames', track: 'advanced', icon: '♔', title: 'Basic endgames',
    blurb: 'Mate with queen or rook, the opposition',
    steps: [
      { kind: 'explain', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', text: 'With king + queen vs a lone king, you can always win. The method:\n\n1. Use the queen to shrink the king’s box (stay a knight’s move away).\n2. Bring your own king close.\n3. Deliver mate on the edge.\n\n⚠ Watch out for STALEMATE: if the lone king has no legal moves but is NOT in check, the game is a draw!' },
      { kind: 'play', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', maxMoves: 20, text: 'Checkmate the lone king with your king and queen within 20 moves. Stockfish will defend as well as it can.', success: 'Checkmate! You’ve mastered the most important basic endgame.' },
      { kind: 'explain', fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1', arrows: [A('e6', 'e8', 'blue')], text: 'THE OPPOSITION: when kings face each other with one square between them, the side that does NOT have to move holds the opposition. Here Black must move and give way — so White’s king can escort the pawn home.' },
      { kind: 'play', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', maxMoves: 30, text: 'Harder: checkmate with king + rook. Use the rook to cut the king off rank by rank, and bring your king up to help.', success: 'Rook mate achieved — this technique comes up in real games all the time.' },
    ],
  },
  {
    id: 'sacrifices', track: 'advanced', icon: '🔥', title: 'Strategic sacrifices',
    blurb: 'Give material to get something bigger',
    steps: [
      { kind: 'explain', fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1', text: 'A SACRIFICE gives away material on purpose for something more valuable: checkmate, a winning attack, or a long-lasting positional advantage.\n\nThe golden rule: calculate! A sacrifice must lead to something concrete.' },
      { kind: 'play', fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1', goal: 'mate', maxMoves: 2, text: 'Mate in 2 with a QUEEN SACRIFICE. Hint: the black king is almost smothered already…', success: 'Qg8+! Rxg8 Nf7# — the famous smothered mate. You gave the queen to force checkmate.' },
      { kind: 'quiz', text: 'A POSITIONAL sacrifice gives material for long-term benefits instead of immediate mate. Which of these is a typical reason?', options: [
        { text: 'To trade queens', why: 'Trading queens doesn’t need a sacrifice.' },
        { text: 'To wreck the enemy king’s pawn shield or win the centre', correct: true, why: 'Yes — e.g. giving a pawn or the exchange to open the enemy king or dominate the centre with your pieces.' },
        { text: 'To make the game shorter', why: 'Sacrifices are about advantages, not game length.' },
      ] },
    ],
  },
  {
    id: 'opening-theory', track: 'advanced', icon: '📖', title: 'Opening theory',
    blurb: 'The Italian Game and the Queen’s Gambit',
    steps: [
      { kind: 'line', side: 'w', text: 'THE ITALIAN GAME — one of the oldest openings. Play White’s moves; the coach plays Black and explains each idea.', moves: [
        { uci: 'e2e4', note: '1.e4 grabs the centre and opens lines for the queen and bishop.' },
        { uci: 'e7e5', note: '1…e5 Black claims the centre too.' },
        { uci: 'g1f3', note: '2.Nf3 develops and attacks the e5 pawn.' },
        { uci: 'b8c6', note: '2…Nc6 defends e5 while developing.' },
        { uci: 'f1c4', note: '3.Bc4 — the Italian bishop aims at f7, the weakest square near Black’s king.' },
        { uci: 'f8c5', note: '3…Bc5 mirrors White, eyeing f2.' },
        { uci: 'c2c3', note: '4.c3 prepares d4 to build a big pawn centre.' },
        { uci: 'g8f6', note: '4…Nf6 develops and hits e4.' },
        { uci: 'd2d4', note: '5.d4! White strikes in the centre. This is the main line.' },
      ], success: 'You’ve learned the Italian Game main line. Notice: every move fought for the centre or developed a piece.' },
      { kind: 'line', side: 'w', text: 'THE QUEEN’S GAMBIT — White offers a pawn to deflect Black from the centre.', moves: [
        { uci: 'd2d4', note: '1.d4 takes the centre with the queen’s pawn.' },
        { uci: 'd7d5', note: '1…d5 Black stakes a claim.' },
        { uci: 'c2c4', note: '2.c4 — the gambit! If Black takes, White regains the pawn and controls the centre.' },
        { uci: 'e7e6', note: '2…e6 declines the gambit, solidly defending d5 (Queen’s Gambit Declined).' },
        { uci: 'b1c3', note: '3.Nc3 adds pressure on d5.' },
        { uci: 'g8f6', note: '3…Nf6 defends d5 again.' },
        { uci: 'c1g5', note: '4.Bg5 pins the knight to the queen — a pin you already know!' },
      ], success: 'Queen’s Gambit Declined, main line. You can recognise the pin from the Pins lesson.' },
    ],
  },

  // ───────────────────────────── NEW MODULES ─────────────────────────────
  {
    id: 'the-board', track: 'beginner', icon: '▦', title: 'Understanding the board',
    blurb: 'Files, ranks and square names',
    steps: [
      { kind: 'explain', fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', highlights: [H('e4')], text: 'The board has 8 columns called FILES (a to h) and 8 rows called RANKS (1 to 8).\n\nEvery square has a name: its file letter plus its rank number. The highlighted square is e4. You’ll see the letters and numbers on the edges of the board.' },
      { kind: 'find', fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', target: 'given', squares: ['e4'], text: 'Click the square e4, then press Check.', success: 'That’s e4 — the most popular first move in chess goes there.' },
      { kind: 'find', fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', target: 'given', squares: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8'], text: 'Click every square on the d-file (the whole “d” column).', success: 'A file runs from White’s side to Black’s. Rooks love open files!' },
      { kind: 'find', fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', target: 'given', squares: ['d4', 'e4', 'd5', 'e5'], text: 'Click the four CENTRE squares.', success: 'd4, e4, d5 and e5 — the most important squares on the board.' },
      { kind: 'quiz', fen: START, highlights: [H('h1', 'green')], text: 'When you set up the board, which colour should the corner square on your right-hand side be?', options: [
        { text: 'Light', correct: true, why: 'Yes — remember “light on the right”. h1 is a light square for White.' },
        { text: 'Dark', why: 'Remember “light on the right”: the right-hand corner is always light.' },
      ] },
      { kind: 'explain', fen: START, text: 'Moves are written with short NOTATION:\n\n• Nf3 — knight to f3 (K king, Q queen, R rook, B bishop, N knight)\n• e4 — a pawn move just names the square\n• x means a capture, + a check, # checkmate\n\nYou’ll see notation in the move list and in your coach’s explanations.' },
    ],
  },
  {
    id: 'center', track: 'beginner', icon: '◎', title: 'Controlling the centre',
    blurb: 'Why d4, e4, d5 and e5 matter so much',
    steps: [
      { kind: 'explain', fen: START, highlights: [H('d4'), H('e4'), H('d5'), H('e5')], text: 'The four centre squares are the high ground of chess. Pieces in the centre reach more squares and can quickly switch between both sides of the board.' },
      { kind: 'move', fen: START, goals: ['center-pawn'], text: 'Play a pawn move that occupies a centre square.', success: 'That pawn controls the centre and opens lines for your bishop and queen.' },
      { kind: 'demo', fen: START, text: 'Watch how both sides fight for the centre in the Scotch Game. Press Next to step through.', moves: [
        { uci: 'e2e4', note: '1.e4 — White occupies e4 and eyes d5.' },
        { uci: 'e7e5', note: '1…e5 — Black claims its share of the centre.' },
        { uci: 'g1f3', note: '2.Nf3 — a knight joins the fight and attacks e5.' },
        { uci: 'b8c6', note: '2…Nc6 — Black defends e5 while developing.' },
        { uci: 'd2d4', note: '3.d4! — White challenges the centre directly.' },
        { uci: 'e5d4', note: '3…exd4 — Black captures.' },
        { uci: 'f3d4', note: '4.Nxd4 — White recaptures with a strong central knight.' },
      ], success: 'White now has a pawn on e4 and a knight on d4 — a classic central set-up.' },
      { kind: 'move', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', goals: ['develop-center'], piece: 'n', text: 'Develop a knight so that it points at the centre.', success: 'Knights on f3 and c3 each hit two centre squares.' },
      { kind: 'quiz', fen: '4k3/8/8/8/8/8/8/N3K3 w - - 0 1', text: 'Chess players say “a knight on the rim is dim”. Why?', options: [
        { text: 'Knights on the edge control far fewer squares', correct: true, why: 'Exactly — a knight in the corner controls just 2 squares, but 8 from the centre.' },
        { text: 'Knights can’t move from the edge', why: 'They can move — they just reach far fewer squares.' },
      ] },
    ],
  },
  {
    id: 'defensive', track: 'intermediate', icon: '🛡', title: 'Defensive tactics',
    blurb: 'Move, protect, block or remove the attacker',
    steps: [
      { kind: 'explain', fen: '4k3/8/3p4/4N3/8/8/8/6K1 w - - 0 1', arrows: [A('d6', 'e5', 'red')], text: 'When one of your pieces is attacked, you have four main defences:\n\n1. MOVE it to a safe square\n2. PROTECT it with another piece\n3. BLOCK the line of attack\n4. REMOVE the attacker by capturing it\n\nAgainst a cheaper attacker (like a pawn), protecting isn’t enough — you must move.' },
      { kind: 'move', fen: '4k3/8/3p4/4N3/8/8/8/6K1 w - - 0 1', goals: ['safe'], piece: 'n', text: 'A pawn attacks your knight. Move the knight to a safe square.', success: 'Safe! When a pawn attacks a piece, moving away is usually the only defence.' },
      { kind: 'move', fen: '4k3/8/8/8/1b6/2N5/8/2B3K1 w - - 0 1', goals: ['safe'], piece: 'b', text: 'The black bishop attacks your knight. Keep the knight where it is — PROTECT it with your bishop.', success: 'Protected. If Black captures, you recapture and the trade is even.' },
      { kind: 'move', fen: '6k1/8/8/8/6b1/7P/8/3R2K1 w - - 0 1', goals: ['win-material'], text: 'The bishop on g4 attacks your rook. Solve the problem by REMOVING the attacker.', success: 'hxg4! The best defence is often to capture the attacker.' },
      { kind: 'quiz', text: 'Your bishop is attacked, but you could attack your opponent’s queen instead of defending. When does a counter-attack work?', options: [
        { text: 'Always — attack is the best defence', why: 'Not always! If your threat is smaller, your opponent simply takes your piece.' },
        { text: 'When your threat is bigger than theirs', correct: true, why: 'Right — attacking the queen (9) is bigger than their threat to your bishop (3), so they must deal with yours first.' },
      ] },
    ],
  },
];

const ORDER = [
  'piece-values', 'the-board', 'piece-moves', 'special-moves', 'check', 'piece-safety', 'center', 'basic-mates',
  'forks', 'pins', 'skewers', 'discovered', 'opening-principles', 'defensive', 'mate-patterns',
  'positional', 'pawn-structure', 'endgames', 'sacrifices', 'opening-theory',
];
export const LESSONS: Lesson[] = ORDER.map((id) => ALL.find((l) => l.id === id)!).filter(Boolean);

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id) ?? null;

/** Map a weakness tag from the game coach to the lesson that fixes it. */
export const LESSON_FOR_TAG: Record<string, string> = {
  'hung-piece': 'piece-safety',
  'ignored-threat': 'piece-safety',
  'early-queen': 'opening-principles',
  'king-walk': 'opening-principles',
  repeat: 'opening-principles',
  'king-shield': 'positional',
  'missed-tactic': 'forks',
};
