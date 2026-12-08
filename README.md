# Mini Wiki — AI-Powered Internal Knowledge Base Portal

An enterprise internal knowledge base where employees upload, organize, and search
company documents, and ask an AI assistant questions answered via Retrieval-Augmented
Generation (RAG) over the organization's own documents — with honest source citations
and a clearly labeled retrieval-only fallback when no LLM is configured.

## Stack

- **Frontend:** React 18 + Vite, React Router DOM, Axios, lucide-react
- **Backend:** FastAPI, Pydantic, SQLAlchemy, Alembic, JWT auth (python-jose), Passlib/bcrypt
- **Database:** PostgreSQL + pgvector
- **AI:** LangChain (loaders/splitters), configurable embeddings (local
  sentence-transformers or OpenAI-compatible), pgvector similarity search, an
  OpenAI-compatible LLM provider (+ optional Ollama), and a LangGraph workflow for the
  retrieve → generate → validate-sources RAG flow

## Project layout

```
mini-wiki-portal/
├── frontend/     React + Vite SPA
├── backend/      FastAPI app, AI/RAG pipeline, Alembic migrations, pytest suite
├── database/     init.sql + database docs
├── docs/         PROJECT_OVERVIEW, ARCHITECTURE, DATABASE_SCHEMA, API_DOCUMENTATION, LOCAL_SETUP
└── docker-compose.yml   PostgreSQL + pgvector (the frontend/backend run natively, not in Docker)
```

## Quick start

```bash
docker compose up -d                 # PostgreSQL + pgvector

cd backend
python -m venv venv && .\venv\Scripts\activate   # (or source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env
alembic upgrade head
python -m app.utils.seed_admin --email admin@example.com --full-name "Admin User" --password ChangeMe123
uvicorn app.main:app --reload --port 8000

# in a second terminal
cd frontend
npm install
copy .env.example .env
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- Swagger: http://localhost:8000/docs

Full instructions, environment variables, and troubleshooting: **[docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md)**.

## Documentation

- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — what the app does and why
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how it's built, including the RAG pipeline
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — tables and relationships
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — REST API reference
- [docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md) — exact run instructions + env vars
- [database/README.md](database/README.md) — PostgreSQL/pgvector setup details

## Testing

- Backend: `cd backend && pytest` (24 tests — auth, roles, document CRUD, permission
  filtering, document loading/chunking, embeddings, vector similarity ranking, the
  full ingest → retrieve → chat/search/summarize RAG flow). No network, Postgres, or
  LLM key required — mocked embeddings and the built-in retrieval-only fallback make
  the suite fully self-contained.
- Frontend: `cd frontend && npx vitest run` (AuthContext, ProtectedRoute, and key
  component rendering tests).

## AI behavior you can rely on

- Answers are generated only from retrieved document excerpts — the system prompt
  explicitly forbids inventing policies or facts.
- If nothing relevant is found, the API reports `has_sufficient_context: false` instead
  of guessing.
- If no LLM is configured (`LLM_PROVIDER=none`, the default) or the configured one is
  unreachable, every chat/summarize response is marked `is_fallback: true` and shows
  retrieved excerpts rather than a fabricated AI answer.
