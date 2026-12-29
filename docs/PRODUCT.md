# ChessMate product notes

## Promise

ChessMate helps complete beginners understand chess while they play. After every move, the coach explains in plain English what the move attacks, what it leaves undefended and whether there was something better, with arrows on the board.

## Audience

Primary: people who are new to chess, returning after years away, or teaching a beginner and wanting a calmer practice space than live online games.

Not the first audience: rated tournament players, engine-analysis power users, or people who mainly want human matchmaking.

## Differentiation

| Alternative | What it does well | ChessMate's wedge |
|---|---|---|
| Engine evaluation | Precise scores and best lines | Turns the reason into beginner language during the game, not only a number such as -1.3 |
| Video lessons | Structured teaching by strong players | Interactive practice with feedback on the learner's own move |
| Live games against people | Real opponents and ratings | A patient opponent that makes human-like mistakes, plus undo and explanation |
| Puzzle libraries | Volume and pattern repetition | Puzzles generated from the player's own mistakes, connected to a lesson |

Do not claim ChessMate is better than established platforms overall. Claim the narrower thing it is built for: understandable feedback at the moment a beginner needs it.

## North-star and funnel metrics

North star: weekly beginners who finish at least one coached game and one lesson or mistake puzzle.

Funnel to watch:

1. Landing visit
2. Play or Learn click
3. First coached move
4. Game, lesson or puzzle completed
5. Feedback submitted
6. Return within seven days

Use privacy-safe aggregate events only. Do not add names, email addresses, feedback text, game links or move text to analytics.

## Evidence before marketing claims

Before saying ChessMate improves learning, run the study in [EVALUATION.md](EVALUATION.md). Until then, honest claims are limited to what the product does: free, no account needed, explanations after every move, lessons, puzzles from mistakes and open-source code.

Collect consented quotes through the feedback form. A quote is evidence of experience, not proof of learning outcomes.

## Launch checklist

- A 30–45 second demo: one beginner mistake, the plain-English reason, arrows on the board, the better move, then a puzzle from that mistake.
- Landing page screenshots that show the coach explanation clearly on mobile and desktop.
- Feedback link visible after a game, after review and on the home page.
- Beginner study results, or a clear beta invitation if results are not ready.
- Support route for wrong explanations, with position and move requested.
- Privacy and terms pages checked against analytics, accounts, feedback and AI wording.
- Custom domain, social preview, sitemap and search-console checks before a public launch push.

## Channels to test, in order

1. Chess clubs, school groups and teachers who can pilot with real beginners.
2. Beginner chess communities, following each community's self-promotion rules and leading with the problem and demo.
3. Short videos showing one explained mistake at a time.
4. Product Hunt, Devpost and open-source communities once the demo and feedback loop are ready.
5. Partnerships with beginner-course creators who need practice homework between lessons.

## Pricing hypothesis

Keep the core coach, lessons and mistake puzzles free while retention is unproven. Later paid options could be hosted classroom tools, teacher dashboards, printable reports, priority support or convenience features. Because the app ships Stockfish under GPL-3.0, get advice before any closed or paid distribution model and keep licence obligations explicit.

## Roadmap

Now:

- Beginner study and explanation audit
- Demo video and clearer beta feedback loop
- Activation and completion measurement

Next:

- Teacher or club pilot
- Hindi explanations
- Better account email delivery and Google sign-in

Later:

- Classroom assignments and progress reports
- More languages
- Paid hosted features only after repeat use is proven
