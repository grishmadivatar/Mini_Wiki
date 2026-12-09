"""Shared pytest fixtures: an isolated in-memory SQLite database (via our cross-dialect
Vector column), a TestClient with dependency overrides, and a fast deterministic embedding
stub so tests never depend on network access or a real LLM."""
import os

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SYNC_DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("PGVECTOR_ENABLED", "false")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models import *  # noqa: F401,F403 (register all models with Base.metadata)


@pytest.fixture()
def test_engine():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)


@pytest.fixture()
def TestingSessionLocal(test_engine):
    return sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture()
def db_session(TestingSessionLocal):
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(TestingSessionLocal, monkeypatch):
    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.database.connection.SessionLocal", TestingSessionLocal)

    # Avoid any network access / heavy ML deps in tests: use a tiny deterministic embedder.
    from app.ai import embeddings as embeddings_module

    class DeterministicEmbeddings:
        def embed_documents(self, texts):
            return [self._embed(t) for t in texts]

        def embed_query(self, text):
            return self._embed(text)

        @staticmethod
        def _embed(text: str):
            words = set(text.lower().split())
            vocab = [
                "leave", "policy", "vacation", "sick", "parental", "onboarding",
                "workflow", "environment", "technical", "issue", "time", "off",
            ]
            return [1.0 if word in words else 0.0 for word in vocab]

    monkeypatch.setattr(embeddings_module, "get_embedding_function", lambda: DeterministicEmbeddings())

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def register_user(client: TestClient, email: str, password: str = "TestPass123", full_name: str = "Test User") -> dict:
    response = client.post(
        "/api/v1/auth/register", json={"email": email, "full_name": full_name, "password": password}
    )
    assert response.status_code == 201, response.text
    return response.json()


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def make_admin(db_session, email: str) -> None:
    from app.models.user import User, UserRole

    user = db_session.query(User).filter(User.email == email).one()
    user.role = UserRole.ADMIN
    db_session.commit()
