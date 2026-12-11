"""Authentication: registration, login, JWT validation, role-based access."""
from tests.conftest import auth_headers, make_admin, register_user


def test_register_creates_viewer_by_default(client):
    data = register_user(client, "alice@example.com")
    assert data["user"]["role"] == "viewer"
    assert data["user"]["name"] == "Test User"
    assert "access_token" in data


def test_registration_cannot_assign_privileged_role(client):
    data = client.post(
        "/api/v1/auth/register",
        json={
            "email": "self_promoted@example.com",
            "full_name": "Self Promoted",
            "password": "StrongPass123",
            "role": "ADMIN",
        },
    )
    assert data.status_code == 201
    user = data.json()["user"]
    assert user["role"] == "viewer"
    assert user["requested_role"] == "admin"
    assert user["approval_status"] == "pending"
    assert client.get(
        "/api/v1/admin/dashboard",
        headers=auth_headers(data.json()["access_token"]),
    ).status_code == 403


def test_register_editor_saves_role_and_works_on_login(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "new_editor@example.com",
            "full_name": "New Editor",
            "password": "EditorPass123",
            "role": "EDITOR",
        },
    )
    assert res.status_code == 201, res.text
    assert res.json()["user"]["role"] == "editor"
    assert res.json()["user"]["approval_status"] == "approved"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "new_editor@example.com", "password": "EditorPass123", "role": "EDITOR"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "editor"
    ed_token = login.json()["access_token"]
    assert client.get("/api/v1/editor/dashboard", headers=auth_headers(ed_token)).status_code == 200
    assert client.get("/api/v1/admin/dashboard", headers=auth_headers(ed_token)).status_code == 403


def test_pending_admin_registration_requires_admin_approval(client, db_session):
    # Public signup requesting ADMIN stays VIEWER until an authorized Admin approves
    pending = client.post(
        "/api/v1/auth/register",
        json={
            "email": "pending_admin@example.com",
            "full_name": "Pending Admin",
            "password": "StrongPass123",
            "role": "ADMIN",
        },
    )
    assert pending.status_code == 201
    pending_user = pending.json()["user"]
    assert pending_user["role"] == "viewer"
    assert pending_user["requested_role"] == "admin"
    assert pending_user["approval_status"] == "pending"

    # Cannot log in as ADMIN while unapproved
    blocked_login = client.post(
        "/api/v1/auth/login",
        json={"email": "pending_admin@example.com", "password": "StrongPass123", "role": "ADMIN"},
    )
    assert blocked_login.status_code == 403

    # Bootstrap an authorized Admin
    register_user(client, "root_admin@example.com", password="RootPass123")
    make_admin(db_session, "root_admin@example.com")
    root_login = client.post(
        "/api/v1/auth/login",
        json={"email": "root_admin@example.com", "password": "RootPass123", "role": "ADMIN"},
    ).json()
    root_token = root_login["access_token"]

    # Non-admin cannot approve
    assert (
        client.post(
            f"/api/v1/admin/users/{pending_user['id']}/approve",
            headers=auth_headers(pending.json()["access_token"]),
        ).status_code
        == 403
    )

    # Authorized Admin approves
    approved = client.post(
        f"/api/v1/admin/users/{pending_user['id']}/approve",
        headers=auth_headers(root_token),
    )
    assert approved.status_code == 200
    assert approved.json()["role"] == "admin"
    assert approved.json()["approval_status"] == "approved"
    assert approved.json()["requested_role"] is None

    # Approved user can now log in as ADMIN and access /admin/dashboard
    adm_login = client.post(
        "/api/v1/auth/login",
        json={"email": "pending_admin@example.com", "password": "StrongPass123", "role": "ADMIN"},
    )
    assert adm_login.status_code == 200
    assert adm_login.json()["user"]["role"] == "admin"
    assert (
        client.get("/api/v1/admin/dashboard", headers=auth_headers(adm_login.json()["access_token"])).status_code
        == 200
    )

    # Authorized Admin can also register another Admin directly; rejection keeps user as VIEWER
    rejected_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "rejected_admin@example.com",
            "full_name": "Rejected Admin",
            "password": "StrongPass123",
            "role": "ADMIN",
        },
    ).json()["user"]
    rejected = client.post(
        f"/api/v1/admin/users/{rejected_reg['id']}/reject",
        headers=auth_headers(root_token),
    )
    assert rejected.status_code == 200
    assert rejected.json()["role"] == "viewer"
    assert rejected.json()["approval_status"] == "rejected"

    direct_adm = client.post(
        "/api/v1/auth/register",
        headers=auth_headers(root_token),
        json={
            "email": "direct_admin@example.com",
            "full_name": "Direct Admin",
            "password": "StrongPass123",
            "role": "ADMIN",
        },
    )
    assert direct_adm.status_code == 201
    assert direct_adm.json()["user"]["role"] == "admin"
    assert direct_adm.json()["user"]["approval_status"] == "approved"


def test_register_duplicate_email_rejected(client):
    register_user(client, "bob@example.com")
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "bob@example.com", "full_name": "Bob Two", "password": "AnotherPass123"},
    )
    assert response.status_code == 409


def test_login_success_and_failure(client):
    register_user(client, "carol@example.com", password="CorrectPass123")

    ok = client.post("/api/v1/auth/login", json={"email": "carol@example.com", "password": "CorrectPass123"})
    assert ok.status_code == 200

    bad = client.post("/api/v1/auth/login", json={"email": "carol@example.com", "password": "WrongPass"})
    assert bad.status_code == 401


def test_me_requires_valid_token(client):
    data = register_user(client, "dave@example.com")
    token = data["access_token"]

    ok = client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert ok.status_code == 200
    assert ok.json()["email"] == "dave@example.com"

    unauthenticated = client.get("/api/v1/auth/me")
    assert unauthenticated.status_code == 401

    bad_token = client.get("/api/v1/auth/me", headers=auth_headers("not-a-real-token"))
    assert bad_token.status_code == 401


def test_admin_only_endpoint_rejects_employee(client, db_session):
    employee = register_user(client, "erin@example.com")
    register_user(client, "frank_admin@example.com")
    make_admin(db_session, "frank_admin@example.com")

    forbidden = client.get("/api/v1/admin/dashboard", headers=auth_headers(employee["access_token"]))
    assert forbidden.status_code == 403

    admin_login = client.post(
        "/api/v1/auth/login", json={"email": "frank_admin@example.com", "password": "TestPass123"}
    )
    allowed = client.get("/api/v1/admin/dashboard", headers=auth_headers(admin_login.json()["access_token"]))
    assert allowed.status_code == 200
