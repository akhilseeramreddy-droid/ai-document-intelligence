# AI Document Intelligence System

Upload PDFs, ask questions across them and get streamed answers with page-level citations. Summarize one document or compare several.

**Stack:** React, TypeScript, Tailwind CSS, FastAPI, ChromaDB, LangChain text splitters, Gemini API (Groq as fallback), SQLite

## Features
- Multi-PDF upload with validation (PDF check, 10 MB and 200-page limits)
- Page-aware chunking, local embeddings (BGE-small) and ChromaDB storage
- Hybrid retrieval: vector search plus BM25, merged with reciprocal rank fusion
- Streamed answers (server-sent events) with citations such as `[1, 3]`, linked to the source page and text
- Refuses to answer when the documents don't contain the answer
- Summaries and multi-document comparison
- Chat history, including each answer's sources, stored in SQLite
- Security: prompt-injection mitigations (document text is marked untrusted), per-IP rate limiting, input validation and provider fallback

```mermaid
flowchart LR
  UI[React] -->|REST / SSE| API[FastAPI]
  API --> ING[Parse and chunk] --> EMB[Local embeddings] --> V[(ChromaDB)]
  API --> RET[Vector + BM25, rank fusion] --> V
  RET --> LLM[Gemini, Groq fallback]
  API --> DB[(SQLite)]
```

## Run locally
You need Python 3.12, Node 22 and a free Gemini API key.

**Terminal 1 (backend):**
```
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env        # then add GOOGLE_API_KEY
uvicorn app.main:app --reload
```

**Terminal 2 (frontend):**
```
cd frontend
npm ci
npm run dev
```
Open http://localhost:5173. The first upload is slower while the embedding model downloads.

**With Docker:**
```
cp .env.example .env           # add GOOGLE_API_KEY
docker compose up --build      # http://localhost:8000
```

## API (interactive docs at /docs)
| Method | Path | Purpose |
|---|---|---|
| GET, POST | /api/documents | List, upload |
| DELETE | /api/documents/{id} | Delete |
| POST | /api/ask | Streamed answer: `token`, `done`, `error` events |
| GET | /api/chats/{id} | Chat history with sources |
| POST | /api/analyze | `summary` or `compare` |

## Tests
`cd backend && python -m pytest` runs the unit and integration tests. They use stand-ins for the LLM and embeddings, so they are repeatable and free. GitHub Actions runs them, the frontend build and the Docker build on every push.

## Evaluation (optional)
`python -m evals.run cases.json your.pdf` reports hit@5, MRR and refusal rate with real models. Create `cases.json` for your own PDF: `[{"question": "...", "page": 3}, {"question": "an unanswerable question", "page": null}]`.

## Limitations
- No user accounts: everyone using an instance sees all documents. Do not host publicly as is.
- English embeddings; scanned PDFs (no OCR) are rejected.
- Summaries of long documents use evenly sampled excerpts.
- Citation checks confirm a source number exists, not that the source supports the claim.
- Rate limiting is in-memory and single-instance.
- Free LLM tiers may use prompts for training, so avoid private files.

## Deploy
Use any Docker host with a persistent disk mounted at `/app/data`, set the variables from `.env.example` and put authentication in front of it.
