"""Tests for central knowledge directory indexing, multi-format extraction,
keyword/phrase search, grounded answers, public Viewer access, and Editor/Admin RBAC."""
import io
import os
import time
from pathlib import Path

from docx import Document as DocxDoc

from app.services.knowledge_indexer import sync_knowledge_directory
from tests.conftest import auth_headers


def _build_two_page_pdf(page1_lines: list[str], page2_lines: list[str]) -> bytes:
    objs = []

    def add_obj(body: str) -> int:
        objs.append(body)
        return len(objs)

    font_id = add_obj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    pages_id = add_obj("")
    page_ids = []
    for lines in (page1_lines, page2_lines):
        cmds = ["BT", "/F1 12 Tf", "50 740 Td", "16 TL"]
        for idx, line in enumerate(lines):
            safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            cmds.append(f"({safe}) Tj" if idx == 0 else f"T* ({safe}) Tj")
        cmds.append("ET")
        stream = "\n".join(cmds)
        content_id = add_obj(f"<< /Length {len(stream.encode('latin-1'))} >>\nstream\n{stream}\nendstream")
        page_ids.append(
            add_obj(
                f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>"
            )
        )
    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objs[pages_id - 1] = f"<< /Type /Pages /Kids [ {kids} ] /Count {len(page_ids)} >>"
    catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_id} 0 R >>")

    out = ["%PDF-1.4\n"]
    offsets = []
    pos = len(out[0].encode("latin-1"))
    for i, body in enumerate(objs, start=1):
        entry = f"{i} 0 obj\n{body}\nendobj\n"
        offsets.append(pos)
        out.append(entry)
        pos += len(entry.encode("latin-1"))
    xref_pos = pos
    out.append(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n")
    for off in offsets:
        out.append(f"{off:010d} 00000 n \n")
    out.append(f"trailer\n<< /Size {len(objs) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n")
    return "".join(out).encode("latin-1")


def _populate_test_kb(kb_dir: Path) -> None:
    (kb_dir / "engineering" / "devops").mkdir(parents=True, exist_ok=True)
    (kb_dir / "hr").mkdir(parents=True, exist_ok=True)
    (kb_dir / "security" / "policies").mkdir(parents=True, exist_ok=True)

    # PDF with 2 pages
    pdf_bytes = _build_two_page_pdf(
        ["Architecture Overview", "Kubernetes clusters run stateless FastAPI pods."],
        ["Disaster Recovery", "Nightly PostgreSQL snapshots support point-in-time recovery."],
    )
    (kb_dir / "engineering" / "architecture.pdf").write_bytes(pdf_bytes)

    # DOCX with paragraph + table
    doc = DocxDoc()
    doc.add_paragraph("Every new engineer completes security orientation during onboarding.")
    doc.add_paragraph("New hires work closely with an assigned engineering mentor for thirty days.")
    doc.save(str(kb_dir / "hr" / "onboarding.docx"))

    # Nested TXT
    (kb_dir / "engineering" / "devops" / "runbook.txt").write_text(
        "Rollback Procedure: trigger the emergency rollback pipeline if 5xx errors spike.",
        encoding="utf-8",
    )

    # Markdown
    (kb_dir / "hr" / "remote_policy.md").write_text(
        "# Remote Work Policy\nCore collaboration hours are 10am to 4pm.",
        encoding="utf-8",
    )

    # Nested HTML (with script tag that must be ignored)
    (kb_dir / "security" / "policies" / "access.html").write_text(
        "<html><head><script>secretJsToken='ignore';</script></head>"
        "<body><h1>Access Policy</h1><p>Enforce least privilege RBAC across all portals.</p></body></html>",
        encoding="utf-8",
    )

    # Empty TXT and unsupported binary file (must be handled gracefully)
    (kb_dir / "hr" / "empty.txt").write_text("   ", encoding="utf-8")
    (kb_dir / "hr" / "ignored.bin").write_bytes(b"\x00\x01\x02")


def _create_user_and_login(client, db_session, *, name: str, email: str, role: str, password: str = "Pass12345"):
    res = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": password},
    )
    assert res.status_code == 201, res.text
    from app.models.user import User, UserRole

    user = db_session.query(User).filter(User.email == email).one()
    user.role = UserRole(role.lower())
    db_session.commit()
    login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    return login.json()["access_token"]


def test_directory_indexing_search_and_public_viewer_access(client, db_session, tmp_path, monkeypatch):
    kb_dir = tmp_path / "knowledge_base"
    _populate_test_kb(kb_dir)

    from app.core.config import settings
    monkeypatch.setattr(settings, "KNOWLEDGE_BASE_DIR", str(kb_dir))

    stats = sync_knowledge_directory(db_session, kb_dir)
    assert stats.added == 5
    assert stats.failed == 1  # empty.txt
    assert stats.skipped_unsupported == 1  # ignored.bin

    # Second sync avoids duplicates
    stats2 = sync_knowledge_directory(db_session, kb_dir)
    assert stats2.added == 0
    assert stats2.unchanged == 5

    # 1. Public Viewer opens documents & categories without login
    docs_res = client.get("/api/v1/documents")
    assert docs_res.status_code == 200
    assert docs_res.json()["total"] == 5

    cats_res = client.get("/api/v1/categories")
    assert cats_res.status_code == 200
    assert {c["name"] for c in cats_res.json()} >= {"Engineering", "HR", "Security"}

    # 2. Viewer searches for keyword on Page 2 of PDF
    pdf_search = client.get("/api/v1/search", params={"q": "point-in-time recovery"})
    assert pdf_search.status_code == 200
    body = pdf_search.json()
    assert body["has_results"] is True
    assert body["results"][0]["file_name"] == "architecture.pdf"
    assert body["results"][0]["page_number"] == 2
    assert "point-in-time" in body["answer"].lower()

    # 3. Viewer searches for exact phrase in DOCX
    docx_search = client.get("/api/v1/search", params={"q": '"engineering mentor"'})
    assert docx_search.status_code == 200
    assert docx_search.json()["has_results"] is True
    assert docx_search.json()["results"][0]["file_name"] == "onboarding.docx"

    # 4. Viewer searches nested folder TXT and HTML (and ignores <script> content)
    nested_txt = client.get("/api/v1/search", params={"q": "emergency rollback pipeline"})
    assert nested_txt.status_code == 200
    assert nested_txt.json()["results"][0]["file_path"] == "engineering/devops/runbook.txt"

    nested_html = client.get("/api/v1/search", params={"q": "least privilege RBAC"})
    assert nested_html.status_code == 200
    assert nested_html.json()["results"][0]["file_name"] == "access.html"

    script_noise = client.get("/api/v1/search", params={"q": "secretJsToken"})
    assert script_noise.status_code == 200
    assert script_noise.json()["has_results"] is False
    assert script_noise.json()["answer"] == "No relevant information found in the knowledge directory."

    # 5. Category filter
    hr_only = client.get("/api/v1/search", params={"q": "collaboration", "category": "HR"})
    assert hr_only.status_code == 200
    assert hr_only.json()["total"] == 1
    assert hr_only.json()["results"][0]["category"] == "HR"

    # 6. Unavailable query returns exact no-results message
    missing = client.get("/api/v1/search", params={"q": "quantum teleportation banana"})
    assert missing.status_code == 200
    assert missing.json()["has_results"] is False
    assert missing.json()["results"] == []
    assert missing.json()["answer"] == "No relevant information found in the knowledge directory."
    semantic_missing = client.post(
        "/api/v1/search/semantic",
        json={"query": "lunar teleportation protocol"},
    )
    assert semantic_missing.status_code == 200
    assert semantic_missing.json()["has_results"] is False


def test_viewer_restricted_operations_and_confidential_isolation(client, db_session, tmp_path, monkeypatch):
    kb_dir = tmp_path / "knowledge_base"
    _populate_test_kb(kb_dir)
    sync_knowledge_directory(db_session, kb_dir)

    admin_token = _create_user_and_login(
        client, db_session, name="Admin", email="dir_admin@example.com", role="ADMIN"
    )
    editor_token = _create_user_and_login(
        client, db_session, name="Editor", email="dir_editor@example.com", role="EDITOR"
    )
    viewer_token = _create_user_and_login(
        client, db_session, name="Viewer", email="dir_viewer@example.com", role="VIEWER"
    )

    # Unauthenticated viewer cannot upload, edit, delete, or refresh
    unauth_up = client.post(
        "/api/v1/documents/upload",
        files={"file": ("x.txt", io.BytesIO(b"hello"), "text/plain")},
        data={"title": "Unauth"},
    )
    assert unauth_up.status_code == 401
    assert client.post("/api/v1/search/refresh").status_code == 401

    # Logged-in VIEWER cannot upload, edit, or delete
    viewer_up = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(viewer_token),
        files={"file": ("x.txt", io.BytesIO(b"hello"), "text/plain")},
        data={"title": "Viewer Upload"},
    )
    assert viewer_up.status_code == 403

    # EDITOR can upload & edit, and uploaded doc becomes searchable!
    editor_up = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(editor_token),
        files={"file": ("incident_guide.txt", io.BytesIO(b"Escalate P1 incidents to SRE pager."), "text/plain")},
        data={"title": "Incident Escalation Guide", "visibility": "public"},
    )
    assert editor_up.status_code == 201, editor_up.text
    uploaded_id = editor_up.json()["id"]

    # Public search finds newly uploaded public doc
    pub_search = client.get("/api/v1/search", params={"q": "SRE pager"})
    assert pub_search.status_code == 200
    assert any(r["document_id"] == uploaded_id for r in pub_search.json()["results"])

    # EDITOR can edit document, cannot delete document
    assert (
        client.put(
            f"/api/v1/documents/{uploaded_id}",
            headers=auth_headers(editor_token),
            json={"title": "Incident Escalation Runbook"},
        ).status_code
        == 200
    )
    assert client.delete(f"/api/v1/documents/{uploaded_id}", headers=auth_headers(editor_token)).status_code == 403

    # ADMIN uploads a restricted confidential document -> invisible to unauthenticated Viewer
    secret_up = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(admin_token),
        files={"file": ("board_secrets.txt", io.BytesIO(b"Top secret acquisition merger plan."), "text/plain")},
        data={"title": "Board Merger Plan", "visibility": "restricted"},
    )
    assert secret_up.status_code == 201
    secret_id = secret_up.json()["id"]

    assert client.get(f"/api/v1/documents/{secret_id}").status_code == 401
    assert client.get(f"/api/v1/documents/{secret_id}", headers=auth_headers(viewer_token)).status_code == 403
    assert client.get("/api/v1/search", params={"q": "acquisition merger plan"}).json()["has_results"] is False
    # Admin CAN find it
    admin_secret_search = client.get(
        "/api/v1/search", headers=auth_headers(admin_token), params={"q": "acquisition merger plan"}
    )
    assert admin_secret_search.json()["has_results"] is True

    # ADMIN retains user management & delete access
    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(admin_token)).status_code == 200
    assert client.delete(f"/api/v1/documents/{secret_id}", headers=auth_headers(admin_token)).status_code == 204


def test_incremental_refresh_handles_add_modify_delete(client, db_session, tmp_path, monkeypatch):
    kb_dir = tmp_path / "knowledge_base"
    (kb_dir / "ops").mkdir(parents=True, exist_ok=True)
    note_path = kb_dir / "ops" / "alerts.txt"
    note_path.write_text("Alerting uses Prometheus alertmanager.", encoding="utf-8")

    from app.core.config import settings
    monkeypatch.setattr(settings, "KNOWLEDGE_BASE_DIR", str(kb_dir))

    editor_token = _create_user_and_login(
        client, db_session, name="Ed", email="sync_editor@example.com", role="EDITOR"
    )

    r1 = client.post("/api/v1/search/refresh", headers=auth_headers(editor_token))
    assert r1.status_code == 200
    assert r1.json()["added"] == 1
    assert client.get("/api/v1/search", params={"q": "Prometheus"}).json()["has_results"] is True

    # Modify existing file & add new file
    time.sleep(0.05)
    note_path.write_text("Alerting uses PagerDuty and Grafana OnCall.", encoding="utf-8")
    added_path = kb_dir / "ops" / "metrics.md"
    added_path.write_text("# Metrics\nLatency p99 target is 200ms.", encoding="utf-8")

    r2 = client.post("/api/v1/search/refresh", headers=auth_headers(editor_token))
    assert r2.status_code == 200
    assert r2.json()["updated"] == 1
    assert r2.json()["added"] == 1

    assert client.get("/api/v1/search", params={"q": "Prometheus"}).json()["has_results"] is False
    assert client.get("/api/v1/search", params={"q": "Grafana OnCall"}).json()["has_results"] is True
    assert client.get("/api/v1/search", params={"q": "Latency p99"}).json()["has_results"] is True

    # Content changes with identical size and timestamp must still be detected.
    original_stat = note_path.stat()
    note_path.write_text("Alerting uses VictorOps and Grafana OnCall.", encoding="utf-8")
    os.utime(note_path, ns=(original_stat.st_atime_ns, original_stat.st_mtime_ns))
    same_stat_refresh = client.post("/api/v1/search/refresh", headers=auth_headers(editor_token))
    assert same_stat_refresh.status_code == 200
    assert same_stat_refresh.json()["updated"] == 1
    assert client.get("/api/v1/search", params={"q": "PagerDuty"}).json()["has_results"] is False
    assert client.get("/api/v1/search", params={"q": "VictorOps"}).json()["has_results"] is True

    # Delete file from directory -> removed from index on refresh
    note_path.unlink()
    r3 = client.post("/api/v1/search/refresh", headers=auth_headers(editor_token))
    assert r3.status_code == 200
    assert r3.json()["deleted"] == 1
    assert client.get("/api/v1/search", params={"q": "Grafana OnCall"}).json()["has_results"] is False
    # Remaining file on disk is untouched
    assert added_path.exists()


def test_missing_knowledge_directory_does_not_remove_indexed_documents(db_session, tmp_path):
    kb_dir = tmp_path / "knowledge_base"
    kb_dir.mkdir()
    source = kb_dir / "guide.txt"
    source.write_text("A searchable operations guide.", encoding="utf-8")
    sync_knowledge_directory(db_session, kb_dir)

    missing_dir = tmp_path / "missing_knowledge_base"
    try:
        sync_knowledge_directory(db_session, missing_dir)
        assert False, "expected FileNotFoundError"
    except FileNotFoundError:
        pass

    from sqlalchemy import select
    from app.models.document import Document

    indexed = db_session.scalar(select(Document).where(Document.file_path == "guide.txt"))
    assert indexed is not None
    assert source.exists()


def test_directory_document_delete_requires_source_file_removal(client, db_session, tmp_path):
    kb_dir = tmp_path / "knowledge_base"
    kb_dir.mkdir()
    source = kb_dir / "policy.txt"
    source.write_text("A public directory policy.", encoding="utf-8")
    sync_knowledge_directory(db_session, kb_dir)

    admin_token = _create_user_and_login(
        client, db_session, name="Admin", email="directory_delete_admin@example.com", role="ADMIN"
    )
    document = client.get("/api/v1/documents").json()["items"][0]
    response = client.delete(
        f"/api/v1/documents/{document['id']}",
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 409
    assert source.exists()
