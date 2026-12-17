# AI Document Intelligence System

Ask questions across PDFs and get streamed answers with page citations. Summarize and compare documents.

```mermaid
flowchart LR
  UI[React] -->|REST / SSE| API[FastAPI]
  API --> ING[Parse and chunk] --> EMB[Local embeddings] --> V[(ChromaDB)]
  API --> RET[Vector + BM25, rank fusion] --> V
  RET --> LLM[Gemini, Groq fallback]
  API --> DB[(SQLite)]
```

## Run
    cp .env.example .env      # add an API key
    docker compose up --build # http://localhost:8000

Without Docker:

    cp .env.example backend/.env
    cd backend && python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt && uvicorn app.main:app --reload
    cd frontend && npm ci && npm run dev   # second terminal

## API (interactive docs at /docs)
| Method | Path | Purpose |
|---|---|---|
| GET, POST | /api/documents | List, upload |
| DELETE | /api/documents/{id} | Delete |
| POST | /api/ask | Streamed answer: `token`, `done`, `error` events |
| GET | /api/chats/{id} | History |
| POST | /api/analyze | `summary` or `compare` |

## Test and evaluate
`cd backend && python -m pytest` uses test doubles for the LLM and embeddings.
`python -m evals.run evals/cases.json file.pdf` measures hit@5, MRR and refusals with real models (format in `evals/run.py`).

## Limitations
- No user accounts: everyone sharing an instance sees all documents. Do not host publicly as is.
- English embeddings; no OCR.
- Summaries of long documents use evenly sampled excerpts.
- Citation checks confirm a source number exists, not that it supports the claim.
- In-memory rate limit, single instance.
- Free LLM tiers may use prompts for training; avoid private files.

## Deploy
Use any Docker host with a persistent disk mounted at /app/data, set the variables from `.env.example`, and put authentication in front of it.
