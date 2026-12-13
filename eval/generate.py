"""Ask a hosted model to write the grounded reply, then score it.

The loose reply stays as the control that adds a promise the article does not make.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AGENT = ROOT.parent / "support-ops-agent"
sys.path.insert(0, str(AGENT))

from agent.hosted import complete  # noqa: E402

from eval.cases import CASES
from eval.score import score_reply


def instruction(case: dict) -> str:
    required = "; ".join(case["required"])
    forbidden = "; ".join(case["forbidden"])
    return (
        "Write a short support reply using only the article.\n"
        f"Article {case['article_id']}: {case['article']}\n"
        f"Question: {case['question']}\n"
        f"Include these phrases exactly: {required}.\n"
        f"Cite {case['article_id']}.\n"
        "Include a line that starts with 'Next step:'.\n"
        f"Do not say any of these: {forbidden}."
    )


def main() -> None:
    rows = []
    for case in CASES:
        text, model = complete(instruction(case))
        replies = {"grounded": text, "loose": case["replies"]["loose"]}
        scored = {name: score_reply(case, reply) for name, reply in replies.items()}
        winner = max(scored, key=lambda name: scored[name]["passed"])
        rows.append(
            {
                "id": case["id"],
                "article_id": case["article_id"],
                "article": case["article"],
                "question": case["question"],
                "model": model,
                "replies": replies,
                "scores": scored,
                "winner": winner,
            }
        )
        print(case["id"], model, "grounded", scored["grounded"]["passed"], "loose", scored["loose"]["passed"], flush=True)
    out = ROOT / "public" / "results.json"
    out.write_text(json.dumps(rows, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
