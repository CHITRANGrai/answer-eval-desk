# Answer Eval Desk

Live: https://answer-eval-desk.vercel.app

Five support questions. Each one has the article a reply is allowed to use, a grounded reply, and a loose reply that adds a promise the article does not make.

`eval/generate.py` asks a hosted chat model to write the grounded reply from the article. `eval/score.py` then checks exact phrases: the required facts, the article id, a next step, and the absence of forbidden claims. The loose reply is a control that adds a promise the article does not make. A true paraphrase that avoids the required words fails. That limit is part of the result.

## Run

```bash
python -m eval.generate
npm install
npm run dev
```

The rubric is in `docs/rubric.md`.
