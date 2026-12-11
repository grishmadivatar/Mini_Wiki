"""Comprehensive tests for Mini Wiki requirements:
- User creation & lookup (/api/users, /api/users/{id}) with ADMIN / EDITOR / VIEWER roles
- RBAC enforcement for VIEWER / EDITOR / ADMIN
- Category CRUD + article counts + browsing articles by category
- Article CRUD + status (DRAFT / PUBLISHED / ARCHIVED) + tags + soft delete / archive
- Version history snapshots on create/update + version retrieval + diff compare
- Article search & filtering by keyword, tag, category, and status
"""
from tests.conftest import auth_headers


def _create_and_login_user(
    client, db_session, *, name: str, email: str, role: str, password: str = "Pass12345"
):
    created = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": password},
    )
    assert created.status_code == 201, created.text
    from app.models.user import User, UserRole

    user = db_session.query(User).filter(User.email == email).one()
    user.role = UserRole(role.lower())
    db_session.commit()
    login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    return login.json()["user"], login.json()["access_token"]


def test_user_management_routes_require_admin(client, db_session):
    _, admin_token = _create_and_login_user(
        client, db_session, name="Admin", email="grace_admin@example.com", role="ADMIN"
    )
    assert client.post(
        "/api/users",
        json={"name": "Blocked", "email": "blocked@example.com", "role": "ADMIN"},
    ).status_code == 401
    _, viewer_token = _create_and_login_user(
        client, db_session, name="Viewer", email="grace_viewer@example.com", role="VIEWER"
    )
    assert client.post(
        "/api/users",
        headers=auth_headers(viewer_token),
        json={"name": "Blocked", "email": "blocked@example.com", "role": "ADMIN"},
    ).status_code == 403

    res = client.post(
        "/api/users",
        headers=auth_headers(admin_token),
        json={"name": "Grace Hopper", "email": "grace@example.com", "role": "EDITOR"},
    )
    assert res.status_code == 201, res.text
    user = res.json()
    assert user["name"] == "Grace Hopper"
    assert user["email"] == "grace@example.com"
    assert user["role"] == "editor"

    assert client.get(f"/api/users/{user['id']}").status_code == 401
    assert client.get(
        f"/api/users/{user['id']}", headers=auth_headers(viewer_token)
    ).status_code == 403
    fetched = client.get(f"/api/users/{user['id']}", headers=auth_headers(admin_token))
    assert fetched.status_code == 200
    assert fetched.json()["id"] == user["id"]

    missing = client.get("/api/users/non-existent-id", headers=auth_headers(admin_token))
    assert missing.status_code == 404


def test_role_based_access_for_articles_and_categories(client, db_session):
    _, admin_token = _create_and_login_user(
        client, db_session, name="Admin", email="rbac_admin@example.com", role="ADMIN"
    )
    _, editor_token = _create_and_login_user(
        client, db_session, name="Editor", email="rbac_editor@example.com", role="EDITOR"
    )
    _, viewer_token = _create_and_login_user(
        client, db_session, name="Viewer", email="rbac_viewer@example.com", role="VIEWER"
    )

    # Only ADMIN can manage categories
    assert (
        client.post("/api/categories", headers=auth_headers(viewer_token), json={"name": "Eng"}).status_code == 403
    )
    assert (
        client.post("/api/categories", headers=auth_headers(editor_token), json={"name": "Eng"}).status_code == 403
    )
    cat_res = client.post(
        "/api/categories",
        headers=auth_headers(admin_token),
        json={"name": "Engineering", "description": "Tech docs"},
    )
    assert cat_res.status_code == 201
    cat_id = cat_res.json()["id"]

    # VIEWER cannot create articles; EDITOR and ADMIN can
    assert (
        client.post(
            "/api/articles",
            headers=auth_headers(viewer_token),
            json={"title": "Blocked", "content": "No access"},
        ).status_code
        == 403
    )
    art_res = client.post(
        "/api/articles",
        headers=auth_headers(editor_token),
        json={
            "title": "Git Workflow",
            "content": "Line 1: Use feature branches.",
            "category_id": cat_id,
            "tags": "git, workflow",
            "status": "DRAFT",
        },
    )
    assert art_res.status_code == 201, art_res.text
    article_id = art_res.json()["id"]

    # Viewers only see published articles, even when authenticated.
    assert client.get(f"/api/articles/{article_id}", headers=auth_headers(viewer_token)).status_code == 404
    viewer_search = client.get(
        "/api/articles/search",
        headers=auth_headers(viewer_token),
        params={"q": "Git Workflow", "status": "draft"},
    )
    assert viewer_search.status_code == 200
    assert viewer_search.json()["total"] == 0

    # VIEWER cannot edit; EDITOR can edit
    assert (
        client.put(
            f"/api/articles/{article_id}",
            headers=auth_headers(viewer_token),
            json={"title": "Hacked"},
        ).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/articles/{article_id}",
            headers=auth_headers(editor_token),
            json={"status": "PUBLISHED", "change_summary": "Ready for team"},
        ).status_code
        == 200
    )
    assert client.get(f"/api/articles/{article_id}", headers=auth_headers(viewer_token)).status_code == 200

    # EDITOR and VIEWER cannot soft-delete; ADMIN can
    assert client.delete(f"/api/articles/{article_id}", headers=auth_headers(viewer_token)).status_code == 403
    assert client.delete(f"/api/articles/{article_id}", headers=auth_headers(editor_token)).status_code == 403
    del_res = client.delete(f"/api/articles/{article_id}", headers=auth_headers(admin_token))
    assert del_res.status_code == 200
    assert del_res.json()["is_deleted"] is True
    assert del_res.json()["status"] == "archived"

    # Soft-deleted article is hidden from default GET and list
    assert client.get(f"/api/articles/{article_id}", headers=auth_headers(viewer_token)).status_code == 404
    assert all(a["id"] != article_id for a in client.get("/api/articles", headers=auth_headers(viewer_token)).json()["items"])

    # Admin can still inspect with include_deleted=true and restore it
    assert (
        client.get(
            f"/api/articles/{article_id}?include_deleted=true", headers=auth_headers(admin_token)
        ).status_code
        == 200
    )
    restored = client.post(f"/api/articles/{article_id}/restore", headers=auth_headers(admin_token))
    assert restored.status_code == 200
    assert restored.json()["is_deleted"] is False


def test_version_history_and_compare_diff(client, db_session):
    _, editor_token = _create_and_login_user(
        client, db_session, name="Author", email="ver_author@example.com", role="EDITOR"
    )

    create_res = client.post(
        "/api/articles",
        headers=auth_headers(editor_token),
        json={
            "title": "Onboarding Guide",
            "content": "Step 1: Setup VPN\nStep 2: Install IDE",
            "status": "DRAFT",
            "tags": ["onboarding", "setup"],
        },
    )
    assert create_res.status_code == 201
    article_id = create_res.json()["id"]
    assert create_res.json()["current_version"] == 1

    # Update twice to produce v2 and v3
    client.put(
        f"/api/articles/{article_id}",
        headers=auth_headers(editor_token),
        json={
            "content": "Step 1: Setup VPN\nStep 2: Install VS Code\nStep 3: Clone repo",
            "change_summary": "Specified IDE and added clone step",
        },
    )
    v3_res = client.put(
        f"/api/articles/{article_id}",
        headers=auth_headers(editor_token),
        json={
            "content": "Step 1: Setup WireGuard VPN\nStep 2: Install VS Code\nStep 3: Clone repo",
            "status": "PUBLISHED",
            "change_summary": "Updated VPN instructions and published",
        },
    )
    assert v3_res.status_code == 200
    assert v3_res.json()["current_version"] == 3

    versions = client.get(f"/api/articles/{article_id}/versions", headers=auth_headers(editor_token))
    assert versions.status_code == 200
    v_list = versions.json()
    assert [v["version_no"] for v in v_list] == [3, 2, 1]
    assert v_list[0]["change_summary"] == "Updated VPN instructions and published"
    assert v_list[0]["updater"]["name"] == "Author"

    # Fetch single version by UUID and by version number
    v1_uuid = v_list[-1]["id"]
    by_uuid = client.get(f"/api/articles/{article_id}/versions/{v1_uuid}", headers=auth_headers(editor_token))
    assert by_uuid.status_code == 200
    assert by_uuid.json()["version_no"] == 1

    # Compare v1 -> v3
    compare = client.get(
        f"/api/articles/{article_id}/versions/compare?from=1&to=3",
        headers=auth_headers(editor_token),
    )
    assert compare.status_code == 200
    diff_data = compare.json()
    assert diff_data["from_version"]["version_no"] == 1
    assert diff_data["to_version"]["version_no"] == 3
    line_types = {d["type"] for d in diff_data["diff_lines"]}
    assert "add" in line_types
    assert "remove" in line_types
    assert "WireGuard" in diff_data["unified_diff"]


def test_article_search_and_category_filtering(client, db_session):
    _, admin_token = _create_and_login_user(
        client, db_session, name="Admin", email="search_admin@example.com", role="ADMIN"
    )

    cat_devops = client.post(
        "/api/categories", headers=auth_headers(admin_token), json={"name": "DevOps"}
    ).json()
    cat_hr = client.post(
        "/api/categories", headers=auth_headers(admin_token), json={"name": "HR"}
    ).json()

    client.post(
        "/api/articles",
        headers=auth_headers(admin_token),
        json={
            "title": "Docker Deployment Guide",
            "content": "How to build and deploy containers safely.",
            "category_id": cat_devops["id"],
            "tags": "docker, containers, deploy",
            "status": "PUBLISHED",
        },
    )
    client.post(
        "/api/articles",
        headers=auth_headers(admin_token),
        json={
            "title": "Holiday Calendar",
            "content": "Company holidays for 2026.",
            "category_id": cat_hr["id"],
            "tags": "holidays, benefits",
            "status": "DRAFT",
        },
    )

    # Category counts updated
    cats = client.get("/api/categories", headers=auth_headers(admin_token)).json()
    devops_entry = next(c for c in cats if c["id"] == cat_devops["id"])
    assert devops_entry["article_count"] == 1

    # Search by title keyword + category + tag + status
    s1 = client.get(
        "/api/articles/search",
        headers=auth_headers(admin_token),
        params={"q": "Docker", "category": "DevOps", "tag": "containers", "status": "PUBLISHED"},
    )
    assert s1.status_code == 200
    assert s1.json()["total"] == 1
    assert s1.json()["items"][0]["title"] == "Docker Deployment Guide"

    # Filter list by status=DRAFT
    drafts = client.get("/api/articles", headers=auth_headers(admin_token), params={"status": "DRAFT"})
    assert drafts.status_code == 200
    assert drafts.json()["total"] == 1
    assert drafts.json()["items"][0]["title"] == "Holiday Calendar"

    # Category update and delete
    upd_cat = client.put(
        f"/api/categories/{cat_hr['id']}",
        headers=auth_headers(admin_token),
        json={"name": "People Ops", "description": "HR & Benefits"},
    )
    assert upd_cat.status_code == 200
    assert upd_cat.json()["name"] == "People Ops"

    del_cat = client.delete(f"/api/categories/{cat_hr['id']}", headers=auth_headers(admin_token))
    assert del_cat.status_code == 204
