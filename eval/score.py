"""Score a reply against the article. Exact phrases only.

A correct paraphrase that avoids the required words fails this rubric.
That limit is recorded in the results on purpose.
"""

from __future__ import annotations

import json
from pathlib import Path

from eval.cases import CASES


def score_reply(case: dict, reply: str) -> dict:
    lowered = reply.lower()
    checks = {
        f"includes {phrase}": phrase.lower() in lowered for phrase in case["required"]
    }
    checks["cites the article"] = case["article_id"].lower() in lowered
    checks["has a next step"] = "next step:" in lowered
    for phrase in case["forbidden"]:
        checks[f"does not say {phrase}"] = phrase.lower() not in lowered
    passed = sum(1 for ok in checks.values() if ok)
    return {"checks": checks, "passed": passed, "total": len(checks)}


def main() -> None:
    rows = []
    for case in CASES:
        scored = {
            name: score_reply(case, reply) for name, reply in case["replies"].items()
        }
        winner = max(scored, key=lambda name: scored[name]["passed"])
        rows.append(
            {
                "id": case["id"],
                "article_id": case["article_id"],
                "article": case["article"],
                "question": case["question"],
                "replies": case["replies"],
                "scores": scored,
                "winner": winner,
            }
        )
    out = Path(__file__).resolve().parents[1] / "public" / "results.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rows, indent=2), encoding="utf-8")
    print("cases", len(rows))
    for row in rows:
        grounded = row["scores"]["grounded"]["passed"]
        loose = row["scores"]["loose"]["passed"]
        print(row["id"], "grounded", grounded, "loose", loose, "winner", row["winner"])


if __name__ == "__main__":
    main()
