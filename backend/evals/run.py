"""Live evaluation. Usage: python -m evals.run evals/cases.json file1.pdf ...
cases.json: [{"question": "...", "page": 3}, {"question": "unanswerable one", "page": null}]"""
import json
import sys
import time
from pathlib import Path

from app import llm, rag

cases = json.loads(Path(sys.argv[1]).read_text())
ids = [rag.ingest(Path(p).name, Path(p).read_bytes())["id"] for p in sys.argv[2:]]
ranks, refused, unanswerable = [], 0, 0
for case in cases:
    chunks, _ = rag.search(case["question"], ids)
    if case["page"] is None:
        unanswerable += 1
        reply = "".join(llm.stream(rag.SYSTEM, f"{rag.context(chunks)}\n\nQuestion: {case['question']}"))
        refused += "could not find" in reply.lower()
        time.sleep(5)  # free-tier pacing
    else:
        ranks.append(next((n for n, c in enumerate(chunks, 1) if c["page"] == case["page"]), 0))
if ranks:
    print(f"answerable={len(ranks)} hit@5={sum(r > 0 for r in ranks) / len(ranks):.2f} "
          f"MRR={sum(1 / r for r in ranks if r) / len(ranks):.2f}")
if unanswerable:
    print(f"correct refusals={refused}/{unanswerable}")
