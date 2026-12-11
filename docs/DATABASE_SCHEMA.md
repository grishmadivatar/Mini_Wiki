# Database Schema

PostgreSQL 16 + pgvector. Schema is managed by Alembic (`backend/alembic/versions/`);
this document describes the result in human terms. All tables have `id` (UUID string),
`created_at`, `updated_at` unless noted.

## `users`
Authentication + role.

| Column           | Notes                                    |
|------------------|-------------------------------------------|
| email            | unique, indexed                            |
| full_name        |                                             |
| hashed_password  | bcrypt hash, never returned by the API     |
| role             | `admin` \| `editor` \| `viewer`             |
| is_active        | disabled accounts cannot authenticate      |

## `categories`
`name` (unique), `description`.

## `documents`
| Column            | Notes |
|-------------------|-------|
| title, description | |
| file_name, file_path, file_type, file_size | `file_path` is server-side only, never exposed for direct download |
| source, file_mtime, content_hash | source/index metadata used for incremental knowledge-directory synchronization |
| content_text       | extracted full text (capped), used for keyword search + summarization |
| status             | `uploaded` → `processing` → `processed` \| `failed` |
| processing_error   | populated when `status = failed` |
| visibility         | `public` \| `restricted` |
| category_id        | FK → `categories.id` (nullable, `ON DELETE SET NULL`) |
| uploaded_by        | FK → `users.id` (nullable, `ON DELETE SET NULL`) |

## `document_tags`
Many-to-one simple tags per document: `document_id` (FK, cascade delete), `tag`.

## `document_permissions`
Explicit per-user grants for `restricted` documents.
`document_id` + `user_id` (FK, cascade delete both ways), `can_view`, unique on
`(document_id, user_id)`.

## `document_chunks`
The RAG index: one row per chunk of a document.

| Column       | Notes |
|--------------|-------|
| document_id  | FK → `documents.id`, cascade delete (deleting a document removes its chunks/embeddings) |
| chunk_index  | order within the document |
| content      | chunk text (used as the retrieved excerpt / LLM context) |
| page_number  | nullable — populated for PDFs, `NULL` for formats without pages |
| embedding    | `vector(384)` via pgvector when `PGVECTOR_ENABLED=true`; otherwise a JSON-encoded float array in the same column (see `app/models/vector_type.py`) — embeddings are always persisted in Postgres, never only in memory |

## `conversations`
A chat session: `user_id` (FK, cascade delete), `title`.

## `chat_messages`
| Column          | Notes |
|-----------------|-------|
| conversation_id | FK → `conversations.id`, cascade delete |
| role            | `user` \| `assistant` |
| content         | message text |
| sources         | JSON array of source citations (assistant messages only) |
| is_fallback     | true when the assistant message is a retrieval-only fallback, not LLM-generated |

## `audit_logs`
Security/admin action trail: `user_id` (FK, nullable), `action`, `resource_type`,
`resource_id`, `details` (JSON). Written on register/login, document CRUD, and admin
user management actions.

## Relationships at a glance

```
users 1-* documents (uploaded_by)
users 1-* conversations 1-* chat_messages
users 1-* document_permissions *-1 documents
categories 1-* documents
documents 1-* document_tags
documents 1-* document_chunks  (embeddings live here)
documents 1-* document_permissions
users 1-* audit_logs
```
