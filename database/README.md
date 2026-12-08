# Database Setup

Mini Wiki uses **PostgreSQL 16 with the [pgvector](https://github.com/pgvector/pgvector) extension**
for relational data and document-chunk embeddings.

## Quick start (Docker)

```bash
docker compose up -d
```

This starts a `postgres` container (see `../docker-compose.yml`) using the official
`pgvector/pgvector:pg16` image, which already bundles the `vector` extension. On first
boot it automatically runs `init.sql` (`CREATE EXTENSION IF NOT EXISTS vector;`).

Connection details (also in `backend/.env.example`):

| Setting  | Value               |
|----------|---------------------|
| Host     | localhost           |
| Port     | 5432                |
| Database | mini_wiki           |
| User     | mini_wiki_user      |
| Password | mini_wiki_password  |

## Schema

All tables are created and versioned through **Alembic migrations** in
`backend/alembic/versions/` — this keeps the schema as code and reproducible. After the
database container is up, run from `backend/`:

```bash
alembic upgrade head
```

See `docs/DATABASE_SCHEMA.md` for the full entity/relationship description.

## Running without Docker

If you cannot run Docker, install PostgreSQL 16 directly and build/install the pgvector
extension for your platform (see the pgvector README for OS-specific instructions), then
run `init.sql` against your database before running the Alembic migrations. If the
`vector` extension genuinely cannot be installed in your environment, set
`PGVECTOR_ENABLED=false` in `backend/.env` — the application still persists embeddings in
Postgres (as a JSON column) and falls back to an in-app cosine-similarity search instead
of pgvector's native operators. This is exactly how this project was verified in its own
development sandbox, where no C compiler or Docker was available to build the extension.
