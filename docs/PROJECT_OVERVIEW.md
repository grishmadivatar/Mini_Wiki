# Mini Wiki — Project Overview

**Mini Wiki** is an AI-powered internal knowledge base portal: an enterprise knowledge
management application where employees can upload, organize, search, and retrieve
company documentation, and ask an AI assistant questions that are answered using
Retrieval-Augmented Generation (RAG) over the organization's own documents.

## Goals

- Give employees one place to publish and discover internal knowledge (policies,
  runbooks, onboarding guides, etc.).
- Let employees ask natural-language questions and get answers grounded in the
  organization's actual documents, with visible sources — never invented answers.
- Give administrators visibility into usage (dashboard, document status, user
  management) and control over document visibility/permissions.

## Core capabilities

1. **Authentication & authorization** — JWT-based auth, `admin` / `editor` / `viewer` roles,
   backend-enforced permissions on every protected route.
2. **Document management** — upload PDF/DOCX/TXT/Markdown, categorize, tag, track
   processing status (`uploaded` → `processing` → `processed`/`failed`), edit metadata,
   delete, restrict visibility to specific users.
3. **RAG pipeline** — LangChain-based loaders/splitters, configurable embeddings
   (cached local embeddings or deterministic fallback), database-backed storage in
   PostgreSQL, permission-aware semantic retrieval, and a LangGraph workflow that
   generates an answer (or an honest "not enough information" / retrieval-only
   response when no LLM is configured).
4. **AI chatbot** — "Mini Wiki AI Assistant" conversational UI with chat history,
   source citations, and a visible retrieval-only badge when no LLM is configured.
5. **Search** — keyword search (title/content/tags) and semantic search (embeddings),
   both permission-filtered.
6. **Summarization** — AI-generated document summaries with an honest fallback excerpt
   when no LLM is configured.
7. **Recommendations** — related documents by shared category, shared tags, and
   embedding similarity, permission-filtered.
8. **Admin dashboard** — user/document counts, processing status breakdown, category
   stats, recent uploads, user management (role/active-state/delete).

## Honesty principles baked into the AI features

- The assistant answers only from retrieved document excerpts; it is instructed not to
  invent policies or facts.
- If retrieval finds nothing relevant, the API returns `has_sufficient_context: false`
  and a clear "not enough information" message instead of guessing.
- If no LLM provider is configured (or the configured one is unreachable), responses are
  marked `is_fallback: true` and contain retrieved excerpts instead of a fabricated
  "AI-generated" answer.

See `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, and
`LOCAL_SETUP.md` for details on how it's built and how to run it.
