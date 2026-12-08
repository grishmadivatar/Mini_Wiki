"""Integration tests for the end-to-end RAG pipeline: ingestion -> retrieval -> chat answer
with source attribution, plus search and summarization behavior in retrieval-only mode
(no LLM configured, which is how CI/tests always run)."""
from app.ai.rag_pipeline import ingest_document
from app.models.category import Category
from app.models.document import Document, DocumentStatus
from app.models.user import User, UserRole
from tests.conftest import auth_headers, register_user


def _ingest_sample_document(db_session, tmp_path, user_id: str) -> Document:
    file_path = tmp_path / "leave_policy.txt"
    file_path.write_text(
        "Employee Leave Policy. Employees accrue annual leave and sick leave each year. "
        "Submit time off requests through the HR portal.",
        encoding="utf-8",
    )
    category = Category(name="HR")
    db_session.add(category)
    db_session.commit()

    document = Document(
        title="Employee Leave Policy",
        description="Leave and time off policy",
        file_name="leave_policy.txt",
        file_path=str(file_path),
        file_type="txt",
        file_size=file_path.stat().st_size,
        status=DocumentStatus.UPLOADED,
        uploaded_by=user_id,
        category_id=category.id,
    )
    db_session.add(document)
    db_session.commit()

    ingest_document(db_session, document)
    db_session.refresh(document)
    return document


def test_ingestion_produces_chunks_and_marks_processed(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_admin@example.com")
    document = _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    assert document.status == DocumentStatus.PROCESSED
    assert document.content_text and "Leave Policy" in document.content_text
    assert len(document.chunks) > 0
    assert all(chunk.embedding is not None for chunk in document.chunks)


def test_chat_ask_returns_grounded_answer_with_sources(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_chat_admin@example.com")
    _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    response = client.post(
        "/api/v1/chat/ask",
        headers=auth_headers(admin_data["access_token"]),
        json={"question": "What is the leave policy?"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["is_fallback"] is True  # no LLM configured in tests
    assert body["has_sufficient_context"] is True
    assert len(body["sources"]) >= 1
    assert body["sources"][0]["document_title"] == "Employee Leave Policy"
    assert "conversation_id" in body


def test_chat_ask_with_no_matching_documents_reports_insufficient_context(client):
    data = register_user(client, "lonely_user@example.com")
    response = client.post(
        "/api/v1/chat/ask",
        headers=auth_headers(data["access_token"]),
        json={"question": "What is the meaning of life?"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["has_sufficient_context"] is False
    assert body["sources"] == []


def test_conversation_history_persists_messages(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_history_admin@example.com")
    _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    ask = client.post(
        "/api/v1/chat/ask",
        headers=auth_headers(admin_data["access_token"]),
        json={"question": "How do I request leave?"},
    )
    conversation_id = ask.json()["conversation_id"]

    detail = client.get(
        f"/api/v1/chat/conversations/{conversation_id}", headers=auth_headers(admin_data["access_token"])
    )
    assert detail.status_code == 200
    roles = [m["role"] for m in detail.json()["messages"]]
    assert roles == ["user", "assistant"]


def test_semantic_search_finds_relevant_document(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_search_admin@example.com")
    _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    response = client.post(
        "/api/v1/search/semantic",
        headers=auth_headers(admin_data["access_token"]),
        json={"query": "leave time off", "top_k": 3},
    )
    assert response.status_code == 200
    results = response.json()["results"]
    assert any(r["title"] == "Employee Leave Policy" for r in results)


def test_keyword_search_finds_relevant_document(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_keyword_admin@example.com")
    _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    response = client.get(
        "/api/v1/search", headers=auth_headers(admin_data["access_token"]), params={"q": "Leave Policy"}
    )
    assert response.status_code == 200
    results = response.json()["results"]
    assert any(r["title"] == "Employee Leave Policy" for r in results)


def test_summarize_reports_fallback_when_no_llm_configured(client, db_session, tmp_path):
    admin_data = register_user(client, "rag_summarize_admin@example.com")
    document = _ingest_sample_document(db_session, tmp_path, admin_data["user"]["id"])

    response = client.post(
        f"/api/v1/documents/{document.id}/summarize", headers=auth_headers(admin_data["access_token"])
    )
    assert response.status_code == 200
    body = response.json()
    assert body["is_fallback"] is True
    assert body["summary"]
