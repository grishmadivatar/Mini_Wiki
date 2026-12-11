"""One-off CLI helper to bootstrap or promote an Admin or Editor account.

Usage (from backend/ with the venv active):
    python -m app.utils.seed_admin --email admin@example.com --full-name "Admin User" --password ChangeMe123 --role admin
    python -m app.utils.seed_admin --email editor@example.com --full-name "Editor User" --password ChangeMe123 --role editor

If a user with that email already exists, its role is updated to the requested role.
"""
import argparse

from app.database.connection import session_scope
from app.models.user import UserRole
from app.repositories import user_repository
from app.services.auth_service import register_user


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote an Admin/Editor/Viewer user for Mini Wiki")
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", default="Administrator")
    parser.add_argument("--password", required=True)
    parser.add_argument("--role", default="admin", choices=["admin", "editor", "viewer"])
    args = parser.parse_args()

    target_role = UserRole(args.role.lower())

    with session_scope() as db:
        existing = user_repository.get_by_email(db, args.email)
        if existing:
            existing.role = target_role
            existing.requested_role = None
            existing.approval_status = "approved"
            print(f"Updated existing user '{args.email}' to {target_role.value.upper()}.")
        else:
            register_user(
                db, email=args.email, full_name=args.full_name, password=args.password, role=target_role
            )
            print(f"Created new {target_role.value.upper()} user '{args.email}'.")


if __name__ == "__main__":
    main()
