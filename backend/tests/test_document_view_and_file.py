"""Tests for document retrieval, raw Markdown content, PDF/file preview endpoint, and RBAC enforcement."""
from pathlib import Path

from fastapi.testclient import TestClient
from pypdf import PdfWriter
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.document import Document, DocumentStatus, DocumentVisibility
from app.models.document_permission import DocumentPermission
from app.models.user import User, UserRole
from app.services.knowledge_indexer import sync_knowledge_directory


def _auth_header(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def _create_user(db: Session, *, email: str, role: UserRole) -> User:
    user = User(
        email=email,
        full_name=f"User {role.value}",
        hashed_password=hash_password("Pass12345"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _write_sample_pdf(path: Path) -> None:
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    with path.open("wb") as fh:
        writer.write(fh)


def test_document_detail_markdown_and_pdf_file_preview(client: TestClient, db_session: Session, tmp_path: Path):
    kb_dir = tmp_path / "kb"
    (kb_dir / "hr").mkdir(parents=True)
    (kb_dir / "eng").mkdir(parents=True)

    (kb_dir / "hr" / "leave_guide.md").write_text(
        "# Leave Policy\n\nFull-time employees get 20 days annual leave.\n",
        encoding="utf-8",
    )
    pdf_path = kb_dir / "eng" / "manual.pdf"
    _write_sample_pdf(pdf_path)

    stats = sync_knowledge_directory(db_session, root_dir=kb_dir)
    assert stats.added >= 1

    # Manually register PDF row pointing at eng/manual.pdf if pypdf blank page had no extracted text
    pdf_doc = Document(
        title="Engineering Manual",
        description="PDF manual",
        file_name="manual.pdf",
        file_path="eng/manual.pdf",
        file_type="pdf",
        file_size=pdf_path.stat().st_size,
        content_text="Engineering system runbook page 1.",
        status=DocumentStatus.PROCESSED,
        visibility=DocumentVisibility.PUBLIC,
        source="directory",
    )
    db_session.add(pdf_doc)
    db_session.commit()
    db_session.refresh(pdf_doc)

    # Search for leave_guide.md by public Viewer and open by returned document_id
    search_resp = client.get("/api/v1/search", params={"q": "Leave"})
    assert search_resp.status_code == 200
    items = search_resp.json()["results"]
    md_hit = next(item for item in items if item["file_name"] == "leave_guide.md")

    detail_resp = client.get(f"/api/v1/documents/{md_hit['document_id']}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["file_path"] == "hr/leave_guide.md"
    # Even if kb_dir isn't settings.knowledge_base_path, content_text is always returned
    assert "20 days annual leave" in detail["content_text"]

    # Create an uploaded restricted PDF in tmp_path and test RBAC on both metadata and /file
    admin = _create_user(db_session, email="docadmin@example.com", role=UserRole.ADMIN)
    editor = _create_user(db_session, email="doceditor@example.com", role=UserRole.EDITOR)
    viewer = _create_user(db_session, email="docviewer@example.com", role=UserRole.VIEWER)

    restricted_pdf = tmp_path / "secret.pdf"
    _write_sample_pdf(restricted_pdf)
    restricted_doc = Document(
        title="Secret Architecture PDF",
        description="Restricted design",
        file_name="secret.pdf",
        file_path=str(restricted_pdf),
        file_type="pdf",
        file_size=restricted_pdf.stat().st_size,
        content_text="Confidential PDF content.",
        status=DocumentStatus.PROCESSED,
        visibility=DocumentVisibility.RESTRICTED,
        source="upload",
        uploaded_by=admin.id,
    )
    db_session.add(restricted_doc)
    db_session.commit()
    db_session.refresh(restricted_doc)

    # Public viewer cannot fetch restricted metadata or file (401)
    assert client.get(f"/api/v1/documents/{restricted_doc.id}").status_code == 401
    assert client.get(f"/api/v1/documents/{restricted_doc.id}/file").status_code == 401

    # Logged-in viewer without permission gets 403
    viewer_headers = _auth_header(client, viewer.email, "Pass12345")
    assert client.get(f"/api/v1/documents/{restricted_doc.id}", headers=viewer_headers).status_code == 403
    assert client.get(f"/api/v1/documents/{restricted_doc.id}/file", headers=viewer_headers).status_code == 403

    # Logged-in editor without permission gets 403; once permitted, can preview & download
    editor_headers = _auth_header(client, editor.email, "Pass12345")
    assert client.get(f"/api/v1/documents/{restricted_doc.id}/file", headers=editor_headers).status_code == 403

    db_session.add(DocumentPermission(document_id=restricted_doc.id, user_id=editor.id, can_view=True))
    db_session.commit()

    ok_file = client.get(f"/api/v1/documents/{restricted_doc.id}/file", headers=editor_headers)
    assert ok_file.status_code == 200
    assert ok_file.headers["content-type"].startswith("application/pdf")
    assert "inline" in ok_file.headers["content-disposition"]

    dl_file = client.get(f"/api/v1/documents/{restricted_doc.id}/file?download=true", headers=editor_headers)
    assert dl_file.status_code == 200
    assert "attachment" in dl_file.headers["content-disposition"]

    # Missing document returns 404
    assert client.get("/api/v1/documents/nonexistent-id").status_code == 404
    assert client.get("/api/v1/documents/nonexistent-id/file").status_code == 404
