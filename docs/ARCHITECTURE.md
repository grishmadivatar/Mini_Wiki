# Architecture

## High-level diagram

```
┌─────────────────────┐        HTTPS/JSON         ┌───────────────────────────┐
│   React + Vite SPA   │ ───────────────────────▶ │   FastAPI backend (REST)  │
│   (localhost:5173)   │ ◀─────────────────────── │   (localhost:8000)        │
└─────────────────────┘        JWT Bearer          └─────────────┬─────────────┘
                                                                  │
                                      ┌───────────────────────────┼───────────────────────────┐
                                      ▼                           ▼                           ▼
                             ┌─────────────────┐        ┌──────────────────┐        ┌──────────────────┐
                             │ SQLAlchemy ORM   │        │  AI / RAG module  │        │  Local filesystem │
                             │ (repositories)    │        │  (app/ai/*)        │        │  (backend/uploads)│
                             └────────┬──────────┘        └─────────┬────────┘        └──────────────────┘
                                      ▼                             ▼
                        ┌───────────────────────────────────────────────────┐
                        │  PostgreSQL + pgvector (users, documents, chunks,  │
                        │  embeddings, conversations, audit_logs, ...)       │
                        └───────────────────────────────────────────────────┘
```

## Backend layering (`backend/app/`)

- **`api/v1/`** — FastAPI routers. Thin: parse/validate input, call services, map
  exceptions to HTTP status codes. No business logic here.
- **`services/`** — business logic (auth, documents, categories, search, chat,
  summarization, recommendations, admin). Framework-agnostic; callable from routers,
  background tasks, or the CLI seed script.
- **`repositories/`** — SQLAlchemy query logic per aggregate (users, categories,
  documents, chat). Keeps ORM/query concerns out of services.
- **`models/`** — SQLAlchemy ORM models + the cross-dialect `Vector` column type.
- **`schemas/`** — Pydantic request/response models (the API contract).
- **`ai/`** — the RAG pipeline, one responsibility per file:
  - `document_loader.py` — PDF/DOCX/TXT/MD/HTML → raw text (per page when available).
  - `text_splitter.py` — recursive character splitting into overlapping chunks.
  - `embeddings.py` — optional cached local embeddings with `local_files_only`; a
    deterministic hashed embedding fallback keeps indexing available without model
    downloads. External providers are optional and are not required for keyword search.
  - `vector_store.py` — persists embeddings in the configured SQL database and ranks
    candidate chunks with in-app cosine similarity.
  - `retriever.py` — embeds the question, runs a permission-aware similarity search,
    shapes results into source citations, and flags "insufficient context".
  - `llm_provider.py` — OpenAI-compatible / Ollama chat completions, with an explicit,
    clearly-labeled retrieval-only fallback when no LLM is configured or reachable.
  - `prompts.py` — system/user prompt templates for RAG answers and summarization.
  - `workflows.py` — the one LangGraph `StateGraph`: retrieve → (generate | insufficient
    context) → validate sources → end. This is where the actual multi-step branching
    logic lives.
  - `rag_pipeline.py` — top-level orchestration: `ingest_document()` (load → split →
    embed → store) and `answer_question()` (runs the LangGraph workflow).
- **`core/`** — settings (`config.py`), JWT/password hashing (`security.py`), FastAPI
  auth dependencies (`dependencies.py`).
- **`database/`** — SQLAlchemy engine/session (`connection.py`) and declarative base
  (`base.py`).

## Frontend layering (`frontend/src/`)

- **`pages/`** — one component per route/screen.
- **`components/`** — reusable building blocks grouped by feature area (`common`,
  `layout`, `dashboard`, `documents`, `chatbot`, `search`).
- **`services/`** — one Axios-based module per backend resource; `api.js` centralizes
  the base URL, JWT attachment, and 401 handling.
- **`context/AuthContext.jsx`** — authentication state, shared via React Context.
- **`routes/ProtectedRoute.jsx`** — route guard (auth required / admin-only).

## Why LangGraph only in `workflows.py`

The rest of the pipeline (loading, chunking, embedding, storage) is a straight-line
sequence with no branching, so plain Python functions are the simplest, most readable
choice. The *question-answering* step genuinely branches (enough context vs. not; LLM
configured vs. fallback; validate sources before returning), so that's the one place a
LangGraph `StateGraph` adds real value instead of incidental complexity.

## Permission model

- `Document.visibility` is `public` (available to unauthenticated Viewers) or
  `restricted` (only admins and users with a `DocumentPermission` row can see it).
- Every read path that returns documents or document-derived data (listing, search,
  semantic retrieval, recommendations, chat sources) is filtered through the same
  `visibility_filter()` helper, so a restricted document's content can never leak
  through a side channel like search or the AI assistant.
- Upload and public-document metadata updates require an authenticated Editor or Admin.
  Editors cannot edit restricted documents or change visibility/grants; only Admins can
  manage those settings and delete documents. User creation and role assignment are
  Admin-only, while public registration always creates a Viewer.
