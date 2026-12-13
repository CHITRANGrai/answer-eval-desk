# Answer Eval Desk

Live: https://answer-eval-desk.vercel.app

Five support questions. Each one has the article a reply is allowed to use, a grounded reply, and a loose reply that adds a promise the article does not make.

`eval/score.py` checks exact phrases: the required facts, the article id, a next step, and the absence of forbidden claims. A true paraphrase that avoids the required words fails. That limit is part of the result.

No model is called.

## Run

```bash
python -m eval.score
npm install
npm run dev
```

The rubric is in `docs/rubric.md`.
