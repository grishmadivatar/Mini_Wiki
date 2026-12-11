"""End-to-end tests for Admin/Editor/Viewer authentication, JWT role validation,
and local document-based AI Assistant Q&A over the central knowledge directory."""
import io

from app.core.security import create_access_token
from app.services.knowledge_indexer import sync_knowledge_directory
from tests.conftest import auth_headers, make_admin, register_user
from tests.test_knowledge_directory_and_search import _populate_test_kb


def _bootstrap_admin(client, db_session, *, email: str = "bootstrap_adm@example.com", password: str = "Pass12345"):
    reg = register_user(client, email, password=password, full_name="Alice Admin")
    make_admin(db_session, email)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password, "role": "ADMIN"},
    )
    assert login.status_code == 200, login.text
    return login.json()


def _create_user_as_admin(client, admin_token: str, *, name: str, email: str, role: str, password: str = "Pass12345"):
    res = client.post(
        "/api/v1/users",
        headers=auth_headers(admin_token),
        json={"name": name, "email": email, "role": role, "password": password},
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_admin_editor_viewer_login_and_role_mismatch_rejection(client, db_session):
    adm_login = _bootstrap_admin(client, db_session, email="alice_adm@example.com")
    admin = adm_login["user"]
    assert admin["role"] == "admin"
    adm_token = adm_login["access_token"]

    editor = _create_user_as_admin(client, adm_token, name="Bob Editor", email="bob_ed@example.com", role="EDITOR")
    viewer = _create_user_as_admin(client, adm_token, name="Cara Viewer", email="cara_vw@example.com", role="VIEWER")

    # 1. Valid Editor login (with explicit EDITOR role and without role)
    ed_login = client.post(
        "/api/v1/auth/login",
        json={"email": "bob_ed@example.com", "password": "Pass12345", "role": "EDITOR"},
    )
    assert ed_login.status_code == 200
    assert ed_login.json()["user"]["role"] == "editor"
    assert ed_login.json()["user"]["id"] == editor["id"]
    ed_token = ed_login.json()["access_token"]

    ed_auto = client.post(
        "/api/v1/auth/login",
        json={"email": "bob_ed@example.com", "password": "Pass12345"},
    )
    assert ed_auto.status_code == 200
    assert ed_auto.json()["user"]["role"] == "editor"

    # 2. Selecting Admin while using Editor or Viewer credentials must be rejected (403)
    mismatch_ed = client.post(
        "/api/v1/auth/login",
        json={"email": "bob_ed@example.com", "password": "Pass12345", "role": "ADMIN"},
    )
    assert mismatch_ed.status_code == 403
    assert "Role mismatch" in mismatch_ed.json()["detail"]

    mismatch_vw = client.post(
        "/api/v1/auth/login",
        json={"email": "cara_vw@example.com", "password": "Pass12345", "role": "EDITOR"},
    )
    assert mismatch_vw.status_code == 403

    # 3. Invalid credentials rejected (401)
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "alice_adm@example.com", "password": "WrongPassword", "role": "ADMIN"},
    )
    assert bad_pw.status_code == 401

    # 4. RBAC enforcement across Admin, Editor, Viewer, and Unauthenticated
    vw_login = client.post(
        "/api/v1/auth/login",
        json={"email": "cara_vw@example.com", "password": "Pass12345"},
    )
    vw_token = vw_login.json()["access_token"]

    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(adm_token)).status_code == 200
    assert client.get("/api/v1/editor/dashboard", headers=auth_headers(adm_token)).status_code == 200

    assert client.get("/api/v1/editor/dashboard", headers=auth_headers(ed_token)).status_code == 200
    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(ed_token)).status_code == 403

    assert client.get("/api/v1/editor/dashboard", headers=auth_headers(vw_token)).status_code == 403
    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(vw_token)).status_code == 403
    assert client.get("/api/v1/editor/dashboard").status_code == 401
    assert client.get("/api/v1/admin/dashboard").status_code == 401

    # 5. Tampered JWT with escalated role claim is rejected against DB role
    forged_token = create_access_token(subject=viewer["id"], extra_claims={"role": "admin"})
    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(forged_token)).status_code == 401


def test_ai_assistant_local_qa_over_knowledge_directory(client, db_session, tmp_path):
    kb_dir = tmp_path / "knowledge_base"
    _populate_test_kb(kb_dir)
    sync_knowledge_directory(db_session, kb_dir)

    # 1. Public Viewer asks a question answered in Page 2 of PDF (no login required)
    pdf_q = client.post(
        "/api/v1/chat/ask",
        json={"question": "How does point-in-time recovery work?"},
    )
    assert pdf_q.status_code == 200, pdf_q.text
    pdf_body = pdf_q.json()
    assert pdf_body["is_fallback"] is True
    assert pdf_body["has_sufficient_context"] is True
    assert "snapshots" in pdf_body["answer"].lower()
    assert len(pdf_body["sources"]) >= 1
    assert pdf_body["sources"][0]["document_title"] == "Architecture"
    assert pdf_body["sources"][0]["page_number"] == 2

    # 2. Question answered in DOCX
    docx_q = client.post(
        "/api/v1/chat/ask",
        json={"question": "What support do new hires receive from an engineering mentor?"},
    )
    assert docx_q.status_code == 200
    docx_body = docx_q.json()
    assert docx_body["has_sufficient_context"] is True
    assert "thirty days" in docx_body["answer"].lower()
    assert docx_body["sources"][0]["document_title"] == "Onboarding"

    # 3. Question answered in nested subdirectory TXT
    nested_q = client.post(
        "/api/v1/chat/ask",
        json={"question": "What is the emergency rollback pipeline procedure?"},
    )
    assert nested_q.status_code == 200
    nested_body = nested_q.json()
    assert nested_body["has_sufficient_context"] is True
    assert "5xx errors" in nested_body["answer"].lower()
    assert nested_body["sources"][0]["document_title"] == "Runbook"

    # 4. Question with no answer returns exact no-information message
    no_q = client.post(
        "/api/v1/chat/ask",
        json={"question": "What is the cafeteria pizza menu for Mars colony?"},
    )
    assert no_q.status_code == 200
    no_body = no_q.json()
    assert no_body["has_sufficient_context"] is False
    assert no_body["sources"] == []
    assert (
        no_body["answer"]
        == "I could not find relevant information in the available knowledge documents. Please try another question."
    )

    # 5. Empty question rejected
    empty_q = client.post("/api/v1/chat/ask", json={"question": "   "})
    assert empty_q.status_code == 422

    # 6. Confidential restricted document is NEVER leaked to unauthenticated Viewer in AI Assistant
    adm_token = _bootstrap_admin(client, db_session, email="qa_adm@example.com")["access_token"]

    client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(adm_token),
        files={"file": ("secret_budget.txt", io.BytesIO(b"Confidential FY27 budget is 99 million."), "text/plain")},
        data={"title": "FY27 Budget", "visibility": "restricted"},
    )

    viewer_secret = client.post("/api/v1/chat/ask", json={"question": "What is the FY27 budget?"})
    assert viewer_secret.status_code == 200
    assert viewer_secret.json()["has_sufficient_context"] is False

    # Authenticated Admin DOES receive the answer and persists conversation history
    admin_secret = client.post(
        "/api/v1/chat/ask",
        headers=auth_headers(adm_token),
        json={"question": "What is the FY27 budget?"},
    )
    assert admin_secret.status_code == 200
    assert admin_secret.json()["has_sufficient_context"] is True
    assert "99 million" in admin_secret.json()["answer"]
    conv_id = admin_secret.json()["conversation_id"]

    # Follow-up question in same conversation works and preserves message history
    follow_up = client.post(
        "/api/v1/chat/ask",
        headers=auth_headers(adm_token),
        json={"question": "What is the remote work policy?", "conversation_id": conv_id},
    )
    assert follow_up.status_code == 200
    assert "10am to 4pm" in follow_up.json()["answer"].lower()

    history = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=auth_headers(adm_token))
    assert history.status_code == 200
    assert [m["role"] for m in history.json()["messages"]] == ["user", "assistant", "user", "assistant"]
