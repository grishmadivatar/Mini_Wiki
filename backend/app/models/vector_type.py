"""Cross-dialect vector column type.

Uses pgvector's native `vector` type on PostgreSQL (so similarity search can use
pgvector's indexes/operators), and transparently degrades to a JSON-encoded list
of floats on other dialects (e.g. SQLite) so the same models can be used in
fast, dependency-light unit tests without a real Postgres instance.
"""
import json
from typing import Optional

from pgvector.sqlalchemy import Vector as PgVector
from sqlalchemy.types import Text, TypeDecorator

from app.core.config import settings


class Vector(TypeDecorator):
    impl = Text
    cache_ok = True

    def __init__(self, dim: Optional[int] = None, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.dim = dim

    def _use_native_pgvector(self, dialect) -> bool:
        return dialect.name == "postgresql" and settings.PGVECTOR_ENABLED

    def load_dialect_impl(self, dialect):
        if self._use_native_pgvector(dialect):
            return dialect.type_descriptor(PgVector(self.dim))
        return dialect.type_descriptor(Text())

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        if self._use_native_pgvector(dialect):
            return value
        return json.dumps([float(v) for v in value])

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        if self._use_native_pgvector(dialect):
            return value
        return json.loads(value)
