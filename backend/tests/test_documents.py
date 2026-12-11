"""Document management: upload (admin-only), listing/visibility, retrieval, update, delete."""
import io

from tests.conftest import auth_headers, make_admin, register_user


def _register_admin(client, db_session, email="admin_doc@example.com"):
    data = register_user(client, email)
    make_admin(db_session, email)
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "TestPass123"})
    return login.json()["access_token"]


def _register_editor(client, db_session, email="editor_doc@example.com"):
    register_user(client, email)
    from app.models.user import User, UserRole

    user = db_session.query(User).filter(User.email == email).one()
    user.role = UserRole.EDITOR
    db_session.commit()
    login = client.post("/api/v1/auth/login", json={"email": email, "password": "TestPass123"})
    return login.json()["access_token"]


def test_employee_cannot_upload_document(client):
    employee = register_user(client, "emp_upload@example.com")
    response = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(employee["access_token"]),
        files={"file": ("note.txt", io.BytesIO(b"hello"), "text/plain")},
        data={"title": "Should fail"},
    )
    assert response.status_code == 403


def test_admin_can_upload_document(client, db_session):
    token = _register_admin(client, db_session)
    response = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(token),
        files={"file": ("note.txt", io.BytesIO(b"Some test content about onboarding."), "text/plain")},
        data={"title": "Onboarding Guide", "tags": "onboarding,guide"},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["title"] == "Onboarding Guide"
    assert body["status"] in ("uploaded", "processing", "processed")
    assert set(body["tags"]) == {"onboarding", "guide"}


def test_upload_rejects_unsupported_file_type(client, db_session):
    token = _register_admin(client, db_session, email="admin_reject@example.com")
    response = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(token),
        files={"file": ("virus.exe", io.BytesIO(b"binary"), "application/octet-stream")},
        data={"title": "Not allowed"},
    )
    assert response.status_code == 400


def test_document_not_found_returns_404(client):
    employee = register_user(client, "emp_404@example.com")
    response = client.get("/api/v1/documents/does-not-exist", headers=auth_headers(employee["access_token"]))
    assert response.status_code == 404


def test_restricted_document_hidden_from_unauthorized_employee(client, db_session):
    token = _register_admin(client, db_session, email="admin_restrict@example.com")
    category = client.post(
        "/api/categories",
        headers=auth_headers(token),
        json={"name": "Confidential Payroll"},
    ).json()
    upload = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(token),
        files={"file": ("secret.txt", io.BytesIO(b"Confidential payroll data."), "text/plain")},
        data={"title": "Payroll", "visibility": "restricted", "category_id": category["id"]},
    )
    document_id = upload.json()["id"]

    outsider = register_user(client, "outsider@example.com")
    forbidden = client.get(f"/api/v1/documents/{document_id}", headers=auth_headers(outsider["access_token"]))
    assert forbidden.status_code == 403

    listing = client.get("/api/v1/documents", headers=auth_headers(outsider["access_token"]))
    assert all(doc["id"] != document_id for doc in listing.json()["items"])
    assert all(
        category["id"] != item["id"]
        for item in client.get("/api/categories").json()
    )

    # Grant explicit access, then the same employee can view it.
    outsider_id = client.get("/api/v1/auth/me", headers=auth_headers(outsider["access_token"])).json()["id"]
    client.put(
        f"/api/v1/documents/{document_id}",
        headers=auth_headers(token),
        json={"permitted_user_ids": [outsider_id]},
    )
    allowed = client.get(f"/api/v1/documents/{document_id}", headers=auth_headers(outsider["access_token"]))
    assert allowed.status_code == 200
    visible_categories = client.get("/api/categories", headers=auth_headers(outsider["access_token"])).json()
    visible_category = next(item for item in visible_categories if item["id"] == category["id"])
    assert visible_category["document_count"] == 1


def test_admin_can_update_and_delete_document(client, db_session):
    token = _register_admin(client, db_session, email="admin_update@example.com")
    upload = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(token),
        files={"file": ("doc.txt", io.BytesIO(b"Original content."), "text/plain")},
        data={"title": "Original Title"},
    )
    document_id = upload.json()["id"]

    updated = client.put(
        f"/api/v1/documents/{document_id}", headers=auth_headers(token), json={"title": "Updated Title"}
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated Title"

    deleted = client.delete(f"/api/v1/documents/{document_id}", headers=auth_headers(token))
    assert deleted.status_code == 204

    missing = client.get(f"/api/v1/documents/{document_id}", headers=auth_headers(token))
    assert missing.status_code == 404


def test_editor_can_only_update_public_document_metadata(client, db_session):
    admin_token = _register_admin(client, db_session, email="admin_editor_limits@example.com")
    public_upload = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(admin_token),
        files={"file": ("public.txt", io.BytesIO(b"Team handbook content."), "text/plain")},
        data={"title": "Team Handbook", "visibility": "public"},
    )
    restricted_upload = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(admin_token),
        files={"file": ("private.txt", io.BytesIO(b"Restricted payroll details."), "text/plain")},
        data={"title": "Payroll Notes", "visibility": "restricted"},
    )
    editor_token = _register_editor(client, db_session)
    rejected_restricted_upload = client.post(
        "/api/v1/documents/upload",
        headers=auth_headers(editor_token),
        files={"file": ("draft.txt", io.BytesIO(b"Editor draft content."), "text/plain")},
        data={"title": "Restricted Draft", "visibility": "restricted"},
    )
    assert rejected_restricted_upload.status_code == 403

    public_id = public_upload.json()["id"]
    restricted_id = restricted_upload.json()["id"]

    updated = client.put(
        f"/api/v1/documents/{public_id}",
        headers=auth_headers(editor_token),
        json={"title": "Updated Team Handbook"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated Team Handbook"

    assert client.put(
        f"/api/v1/documents/{restricted_id}",
        headers=auth_headers(editor_token),
        json={"title": "Exposed Payroll"},
    ).status_code == 403
    assert client.put(
        f"/api/v1/documents/{public_id}",
        headers=auth_headers(editor_token),
        json={"visibility": "restricted"},
    ).status_code == 403
    assert client.put(
        f"/api/v1/documents/{public_id}",
        headers=auth_headers(editor_token),
        json={"permitted_user_ids": []},
    ).status_code == 403
