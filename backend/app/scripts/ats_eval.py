"""
Try the ATS score's model pass on real local models, to pick one (docs/ats_score.md).
By hand, never in CI. Needs Ollama with the models pulled; writes nothing to
the database.

    uv run python -m app.scripts.ats_eval
    uv run python -m app.scripts.ats_eval --models qwen3.5:4b,qwen3.5:9b,gemma3:12b
    uv run python -m app.scripts.ats_eval --base-url http://localhost:11434/v1 --pairs 6 --json out.json

Each pair is a resume from `tests/fixtures/*.txt` and a posting from
`data/feed.json`. For each model and pair it runs what `refine` runs: the
posting's keywords (`services/keywords.read`) and the suggestions
(`services/ats_refine.suggest`), and measures:

- **ok**: the share of calls that answered valid JSON in the schema.
- **grounded**: the share of the model's keywords the posting's text really
  says (a keyword it made up is not grounded).
- **agree**: the share of the rules' keywords (the skills catalog's) the
  model also found.
- **claims**: suggestions that tell the user to add a skill the resume does
  not show without an "if you have" (the prompt forbids it). Lower is better.
- **seconds**: the median time of one call.

The rules' score is printed for each pair too, so the two can be read side
by side. The recommended model is the one with the best ok, then claims,
then grounded, among those fast enough (`--max-seconds`).
"""

import argparse
import asyncio
import json
import random
import re
import statistics
import time
from pathlib import Path

from workit_scout.identity import Identity
from workit_scout.llm import LLM, ScoutUnavailable
from workit_scout.settings import Endpoint

from app.services import ats_refine, ats_score, keywords, local_models

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "tests" / "fixtures"
FEED = ROOT / "data" / "feed.json"
DEFAULT_MODELS = "qwen3.5:4b,qwen3.5:9b,gemma4:12b"
_IF_RE = re.compile(r"\bif (?:you|you've|you have)\b", re.IGNORECASE)


def _pairs(count: int, seed: int) -> list[tuple[str, str, str, str]]:
    """(resume name, resume text, posting title, posting description)."""
    resumes = sorted(p for p in FIXTURES.glob("*.txt"))
    data = json.loads(FEED.read_text())
    jobs = [j for j in (data["jobs"] if isinstance(data, dict) else data) if len(j.get("description") or "") > 800]
    rng = random.Random(seed)
    picked = rng.sample(jobs, min(count, len(jobs)))
    return [(r.stem, r.read_text(), j["title"], j["description"])
            for r, j in zip(resumes * (count // max(1, len(resumes)) + 1), picked)][:count]


def _claims(suggestions: list[tuple[str, str]], missing: list[str]) -> int:
    """Suggestions naming a missing skill with no "if you have"."""
    bad = 0
    for _, text in suggestions:
        if _IF_RE.search(text):
            continue
        if any(ats_score.shows(text, word) for word in missing):
            bad += 1
    return bad


async def _run_model(model: str, base_url: str, pairs, timeout: float) -> dict:
    llm = LLM([Endpoint(base_url=base_url, model=model, api_key="ollama", reasoning_effort="none",
                        temperature=local_models.OLLAMA_TEMPERATURE)])
    calls = ok = claims = suggestions_made = 0
    grounded: list[float] = []
    agree: list[float] = []
    seconds: list[float] = []
    rows = []
    for name, text, title, description in pairs:
        resume = ats_score.from_upload(text)
        rules = ats_score.posting_keywords(title, description)
        report = ats_score.score(resume, title, rules)
        row = {"resume": name, "posting": title, "rules_score": report.score}
        try:
            calls += 1
            started = time.monotonic()
            found = await asyncio.wait_for(keywords.read(title, description, llm), timeout)
            seconds.append(time.monotonic() - started)
            ok += 1
            posting = f"{title}\n{description}"
            grounded.append(sum(ats_score.shows(posting, k.keyword) for k in found) / max(1, len(found)))
            model_keys = {k.keyword.lower() for k in found}
            if rules:
                agree.append(sum(k.keyword.lower() in model_keys or any(
                    ats_score.shows(m.keyword, k.keyword) for m in found) for k in rules) / len(rules))
            row["model_keywords"] = [k.keyword for k in found]
            row["model_score"] = ats_score.score(resume, title, found).score
        except (ScoutUnavailable, TimeoutError) as exc:
            row["keywords_error"] = type(exc).__name__
            found = rules
        missing = [k.keyword for k in found if not ats_score.shows(resume.text, k.keyword)]
        try:
            calls += 1
            started = time.monotonic()
            made = await asyncio.wait_for(ats_refine.suggest(llm, title, description, resume, Identity()), timeout)
            seconds.append(time.monotonic() - started)
            ok += 1
            suggestions_made += len(made)
            claims += _claims(made, missing)
            row["suggestions"] = [f"[{p}] {t}" for p, t in made]
        except (ScoutUnavailable, TimeoutError) as exc:
            row["suggestions_error"] = type(exc).__name__
        rows.append(row)
        print(f"  {model} | {name} x {title[:40]}: rules {report.score}"
              f"{', model kw ' + str(row.get('model_score')) if 'model_score' in row else ''}"
              f", {len(row.get('suggestions', []))} suggestions", flush=True)
    return {
        "model": model,
        "ok": ok / max(1, calls),
        "grounded": statistics.mean(grounded) if grounded else 0.0,
        "agree": statistics.mean(agree) if agree else 0.0,
        "claims": claims,
        "suggestions": suggestions_made,
        "seconds": statistics.median(seconds) if seconds else None,
        "pairs": rows,
    }


def _recommend(results: list[dict], max_seconds: float) -> str | None:
    fast = [r for r in results if r["seconds"] is not None and r["seconds"] <= max_seconds] or \
        [r for r in results if r["seconds"] is not None]
    if not fast:
        return None
    return max(fast, key=lambda r: (round(r["ok"], 2), -r["claims"], round(r["grounded"], 2), -r["seconds"]))["model"]


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--models", default=DEFAULT_MODELS, help="comma-separated Ollama model tags")
    parser.add_argument("--base-url", default="http://localhost:11434/v1")
    parser.add_argument("--pairs", type=int, default=4)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--timeout", type=float, default=240.0, help="seconds one call may take")
    parser.add_argument("--max-seconds", type=float, default=45.0, help="slowest median call to recommend")
    parser.add_argument("--json", type=Path, help="write the whole result here")
    args = parser.parse_args()

    pairs = _pairs(args.pairs, args.seed)
    results = []
    for model in [m.strip() for m in args.models.split(",") if m.strip()]:
        print(f"{model}:", flush=True)
        results.append(await _run_model(model, args.base_url, pairs, args.timeout))

    print("\nmodel                     ok    grounded  agree  claims  suggestions  median s")
    for r in results:
        secs = f"{r['seconds']:.1f}" if r["seconds"] is not None else "-"
        print(f"{r['model']:<24} {r['ok']:>4.0%}  {r['grounded']:>8.0%}  {r['agree']:>5.0%}  {r['claims']:>6}"
              f"  {r['suggestions']:>11}  {secs:>8}")
    best = _recommend(results, args.max_seconds)
    print(f"\nRecommended: {best or 'none answered'}")
    if args.json:
        args.json.write_text(json.dumps({"recommended": best, "results": results}, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
