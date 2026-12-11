# Local Setup

## Prerequisites

- Node.js 18+ and npm
- Python 3.11+ (3.14 has been verified to work; a few dependency pins may need
  loosening on brand-new Python versions — see the troubleshooting note at the bottom)
- Docker (recommended, for PostgreSQL + pgvector) **or** a local PostgreSQL 16 install

## 1. Database

**Option A — Docker (recommended):**
```bash
docker compose up -d
```

**Option B — local PostgreSQL install:** install PostgreSQL 16, then build/install the
pgvector extension for your OS, create the role/database, and run `database/init.sql`.
See `database/README.md` for full details, including a documented fallback
(`PGVECTOR_ENABLED=false`) for environments where the pgvector extension cannot be
installed (no Docker, no C compiler) — the app still works end-to-end in that mode with
an in-app cosine-similarity fallback instead of pgvector's native operators.

## 2. Backend

```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # (or: cp .env.example .env) then edit as needed

alembic upgrade head

# Create the first admin user (public registration always creates Viewer accounts):
python -m app.utils.seed_admin --email admin@example.com --full-name "Admin User" --password ChangeMe123

uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API: http://localhost:8000
- Swagger UI: http://localhost:8000/docs
- Health check: http://localhost:8000/health

Run the backend test suite (uses an isolated in-memory SQLite DB and a deterministic
embedding stub, so it needs no network access, no Postgres, and no LLM key):
```bash
pytest
```

## 3. Frontend

```bash
cd frontend
npm install
copy .env.example .env   # (or: cp .env.example .env)
npm run dev
```

- App: http://localhost:5173

Run frontend tests: `npx vitest run`.

## 4. Environment variables you may want to configure

`backend/.env`:
- `LLM_PROVIDER` — `none` (default, retrieval-only fallback), `openai` (any
  OpenAI-compatible Chat Completions API — set `LLM_API_BASE`, `LLM_API_KEY`,
  `LLM_MODEL`), or `ollama` (local model — set `OLLAMA_BASE_URL`, `OLLAMA_MODEL`).
- `KNOWLEDGE_BASE_DIR` — directory scanned recursively for PDF, DOCX, TXT, Markdown,
  and HTML files; defaults to `../knowledge_base` relative to the backend.
- `AUTO_INDEX_KNOWLEDGE_BASE` — incrementally sync the directory at backend startup.
- `EMBEDDING_PROVIDER` — `local` (uses a cached sentence-transformers model only, with
  `local_files_only`; otherwise uses deterministic hashed embeddings) or `openai`.
- `PGVECTOR_ENABLED` — `true` once the `vector` extension is installed on your database.
- `SECRET_KEY` — change this for anything beyond local development.

`frontend/.env`:
- `VITE_API_BASE_URL` — defaults to `http://localhost:8000/api/v1`.

## 5. Offline behavior and troubleshooting

- **No LLM key / no Ollama:** the app is designed to run fully with
  `LLM_PROVIDER=none`. Chat answers, summaries, and the dashboard all work — chat/
  summarize responses are just clearly marked `is_fallback: true` and show retrieved
  excerpts instead of an AI-generated answer.
- **Local embedding model can't be downloaded** (e.g. a restricted network with no
  access to huggingface.co): `app/ai/embeddings.py` automatically falls back to a
  dependency-free deterministic hashed embedding so ingestion/search/chat keep working
  end-to-end, just with lower semantic quality than the real sentence-transformers
  model. No action needed; this was exactly the situation this project was verified in.
- **Very new Python versions:** if `pip install -r requirements.txt` fails to find a
  wheel for an exact pinned version (common right after a new Python release), relax
  that one pin to `>=` and retry — this project's `requirements.txt` already reflects
  the loosened pins needed for Python 3.14.
