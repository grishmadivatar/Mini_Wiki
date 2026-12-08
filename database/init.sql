-- Mini Wiki database initialization.
-- Runs automatically inside the postgres container on first start (see docker-compose.yml),
-- or can be run manually: psql -U mini_wiki_user -d mini_wiki -f database/init.sql
--
-- Enables the pgvector extension used to store and search document-chunk embeddings.
-- All application tables themselves are created/managed by Alembic migrations
-- (backend/alembic/versions) — this file only needs to prepare the extension.

CREATE EXTENSION IF NOT EXISTS vector;
