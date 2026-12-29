# ChessMate: learn chess while you play

**▶ Try it live: [chessmate-gold.vercel.app](https://chessmate-gold.vercel.app)** · free, no account needed

![Three moves in ChessMate: the coach explains each one, warns about an attacked pawn and shows a better move](docs/demo.gif)

## Why I made this

I used to watch people who were new to chess play live games on Chess.com. They were up against players who already knew the basic strategies, and a live game doesn't stop to explain what just happened. I wanted something that helps them improve and understand how strategies are made, so I built ChessMate.

## What it does

You play against a computer that makes human mistakes. After every move, the coach tells you in plain English what you attacked, what you left undefended and whether there was something better, and shows it on the board with arrows.

- **A reason for every move**, not just a score like -1.3
- **20 short lessons**, from how the pieces move to sacrifices
- **Puzzles from your own mistakes**
- **Free, with no account needed**

## Who it is for

ChessMate is for complete beginners and returning players who know how the pieces move, or are just learning, but do not yet understand why moves work. It is not trying to replace Chess.com or Lichess for rated games, deep analysis or a large puzzle library. The difference is timing and language: ChessMate explains the move during the game, in plain English, before the moment has passed.

**Current status:** public beta. The coach, lessons, puzzles from your own mistakes, guest mode and optional accounts work today. ChessMate has not yet published learner-outcome results, so it does not claim that users improve by a specific amount. The next evidence step is a small beginner study using the protocol in [docs/EVALUATION.md](docs/EVALUATION.md). If you are new to chess, [try a coached game](https://chessmate-gold.vercel.app/#/play) and then [give feedback](https://chessmate-gold.vercel.app/#/feedback).

Found an explanation that is wrong or confusing? [Tell me which move](https://github.com/chaitanya580/chessmate/issues/new/choose) and I'll look into it. If ChessMate helps you, a star helps other beginners find it.

Made by [Krishna Chaitanya Koduri](https://github.com/chaitanya580).

## Run it

```bash
npm install
node scripts/copy-stockfish.mjs   # copies the Stockfish WASM engine into public/ (runs automatically if install scripts are allowed)
npm run dev                       # http://localhost:5173
npm test                          # tests for the move explanations
```

Optional, for AI-written explanations and free-form "Ask coach" chat: copy `.env.example` to `.env` and set `GROQ_API_KEY` (free plan) or `ANTHROPIC_API_KEY`. Without it the app uses its built-in template coach. Every chess claim is the same either way; only the wording changes.

Deploy: push to Vercel. `api/coach.ts` becomes a serverless function automatically. Set `GROQ_API_KEY` or `ANTHROPIC_API_KEY` in the Vercel project settings.

## Design system

- **Colours** (CSS variables in `src/index.css`, light + dark): warm off-white `bg`, deep charcoal `ink`, forest-green `brand`, and a `lime` accent used only for focus moments. Move colours: `good` green = good moves and attacks, `bad` red = mistakes and threats, `defend` blue = defence, `learn` gold = learning moments and better moves. Four board themes: Sage, Slate, Walnut, Ink.
- **Type:** Geist (UI), Instrument Serif (display headlines), Geist Mono (notation). The size scale is set in `tailwind.config.js`.
- **Components:** `src/ui/primitives.tsx` (Button, IconButton, Badge, ProgressBar/Ring, Switch, Segmented, Modal, Skeleton, EmptyState, Logo) and `src/ui/charts.tsx` (LineChart, Donut, BarList, ActivityGrid).
- **Icons:** Lucide.
- **Layout:** sidebar, board and coach on desktop; icon rail on tablet; bottom tabs and a coach bottom sheet on mobile.

## How the coach stays accurate

```
move ─► chess.js (legal?) ─► Stockfish 16 (eval before/after, best move, opponent's best reply)
     ─► chess-move-explainer: analysis.ts (attacks, defenders, hanging pieces, forks, pins, skewers,
                                discovered attacks, checks, development, centre, king safety)
     ─► chess-move-explainer: report.ts (verdict from win-probability loss, explanation points, arrows/highlights)
     ─► optional api/coach.ts (a language model rewords the verified points — never judges the move)
```

The language model only receives the verified points and is told not to add claims of its own.

## Project map

| Path | What it does |
|---|---|
| `src/engine/stockfish.ts` | Web Worker wrapper; MultiPV analysis, scores normalised to White's view |
| `packages/chess-move-explainer/src/analysis.ts` | Deterministic tactic and safety detection |
| `packages/chess-move-explainer/src/report.ts` | Move verdicts + explanations + board visuals |
| `src/coach/bot.ts` | Human-like opponent (samples engine lines, makes realistic mistakes) |
| `src/coach/summary.ts` | Post-game report: accuracy, turning point, strengths, improvements |
| `src/coach/questions.ts` | Grounded answers for "Ask coach" |
| `src/game/useGame.ts` | Game loop (move → grade → bot reply), undo, resign, saving |
| `src/components/Board.tsx` | Custom board: drag/click moves, promotion, arrows, piece inspector |
| `src/pages/*` | Landing, Play, Review (post-game analysis), Dashboard, Learn + lesson player |
| `src/learn/lessons.ts` | 20 lessons in three tracks (Beginner / Intermediate / Advanced) |
| `src/learn/goals.ts` | Lesson answer checking by goal ("make a fork", "win material", …) |

## Learning mode

Lessons mix six step types: explanations with board arrows, "click the squares" exercises, goal-checked moves, quizzes, opening lines, and practice positions played out against Stockfish. Move steps state a goal, not a fixed answer. Any move that creates the fork, wins the material or delivers mate is accepted. A wrong move gets a grounded explanation, such as "After Qxd5, your queen can be captured by the rook on a5".

After editing lessons, run:

```bash
npm run verify:lessons
```

It brute-forces every puzzle to prove it has a solution and that known trap moves are rejected.

## Turning on the AI coach

1. Apply `supabase/migrations/20261222090000_ai_usage_quota.sql` (daily limits: 120 explanations and 20 questions per player, 900 requests for the whole app).
2. Set `GROQ_API_KEY` (free plan) in Vercel, or `ANTHROPIC_API_KEY` after setting a monthly spend limit in the Claude Console.
3. Redeploy.

Only signed-in players can use it. If the login or the limit can't be checked, `/api/coach` refuses the request.

## Feedback

`#/feedback` is a short form for people who tried the app. Apply `supabase/migrations/20261227090000_feedback.sql` first. Answers are readable only from the Supabase dashboard.

## Monitoring

Page counts and privacy-safe product events: Vercel Web Analytics (no cookies). Events cover navigation destination, game started, first coached move, game completed and feedback submitted, with coarse properties such as level and outcome. They never include names, email addresses, feedback text, game links or move text. Browser crashes: `/api/error` writes them to the Vercel runtime logs; search for `client-crash`.

## Accounts & cloud sync (Supabase)

The schema is in `supabase/migrations/`.

- **Tables:** `profiles`, `games` (full coach report in `data` jsonb) and `lesson_progress`, where re-playing a lesson never lowers your best stars.
- **Security:** row-level security on every table, so users can only read and write their own rows.
- **Guest mode:** without an account, everything works and is stored in the browser.
- **First sign-in:** guest games and lesson stars move into the account. After that, every finished game or lesson is pushed straight away. A local per-account cache keeps pages fast and lets them work offline.
- **Client config:** set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local`, and in Vercel's environment variables for deploys. The publishable key is safe to expose; the row-level security policies protect the data.

**One-time Supabase setting** (Dashboard → Authentication → URL Configuration): set the Site URL to your app's address and add every address you use (e.g. `http://localhost:5179`, `http://localhost:5173`, your Vercel URL) to Redirect URLs. Otherwise email-confirmation and password-reset links send people to `localhost:3000`.

## What's next

- Run the beginner study and explanation audit in [docs/EVALUATION.md](docs/EVALUATION.md), then publish the method and results honestly, including failures
- Record a 30–45 second demo showing one bad move, the plain-English reason, the board arrows and the better move
- Pilot ChessMate with a chess club, school group or teacher and collect consented feedback
- Google sign-in, and a proper mail service for account emails
- Explanations in other languages, starting with Hindi
- The [open issues](https://github.com/chaitanya580/chessmate/issues), many of them good first contributions

Product positioning, launch checks and success metrics are in [docs/PRODUCT.md](docs/PRODUCT.md).

## Use the explanations in your own app

The code that explains moves is a separate package, [`chess-move-explainer`](packages/chess-move-explainer), under the MIT licence. It works in Node and the browser, with any engine.

## Contributing

Bug reports, wrong explanations and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Copyright © 2026 Krishna Chaitanya Koduri and contributors.

- The app is [GPL-3.0](LICENSE), because it ships with the Stockfish engine.
- [`packages/chess-move-explainer`](packages/chess-move-explainer) is [MIT](packages/chess-move-explainer/LICENSE).
- Other people's work included here is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
