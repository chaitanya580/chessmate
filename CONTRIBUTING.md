# Contributing to ChessMate

Thanks for helping. You don't need to be a strong chess player: reports of confusing explanations are just as useful as code.

## Report a wrong or confusing explanation

Open an issue with:

1. The position as a FEN, or the list of moves.
2. The move that was played.
3. What ChessMate said, and what you expected.

## Change the code

You need Node 22.

```bash
npm install
npm run dev              # the app, at http://localhost:5173
npm test                 # the move explanations
npm run verify:lessons   # every lesson puzzle has a solution
npm run build            # type check and production build
```

The app runs without any keys. Accounts and the AI coach are optional; see the [README](README.md).

## Rules for explanations

- Every chess claim must come from the rules of the board or from the engine, never from a language model.
- Write for someone who learned the rules last week.
- For a fix in `packages/chess-move-explainer`, add a test with the position that went wrong.

## Pull requests

Keep each one to a single change and say how you checked it. The checks above also run on GitHub.

By contributing you agree that your work is shared under the licence of the part you change: MIT for `packages/chess-move-explainer`, GPL-3.0 for the rest.
