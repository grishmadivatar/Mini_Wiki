"""Authentication: registration, login, JWT validation, role-based access."""
from tests.conftest import auth_headers, make_admin, register_user


def test_register_creates_viewer_by_default(client):
    data = register_user(client, "alice@example.com")
    assert data["user"]["role"] == "viewer"
    assert data["user"]["name"] == "Test User"
    assert "access_token" in data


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
