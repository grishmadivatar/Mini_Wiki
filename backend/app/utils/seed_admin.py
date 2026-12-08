"""One-off CLI helper to bootstrap the first admin account.

Usage (from backend/ with the venv active):
    python -m app.utils.seed_admin --email admin@example.com --full-name "Admin User" --password ChangeMe123

If a user with that email already exists, it is promoted to the ADMIN role instead of
creating a duplicate account.
"""
import argparse

from app.database.connection import session_scope
from app.models.user import UserRole
from app.repositories import user_repository
from app.services.auth_service import register_user


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote an admin user for Mini Wiki")
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", default="Administrator")
    parser.add_argument("--password", required=True)
    args = parser.parse_args()

    with session_scope() as db:
        existing = user_repository.get_by_email(db, args.email)
        if existing:
            existing.role = UserRole.ADMIN
            print(f"Promoted existing user '{args.email}' to ADMIN.")
        else:
            register_user(
                db, email=args.email, full_name=args.full_name, password=args.password, role=UserRole.ADMIN
            )
            print(f"Created new ADMIN user '{args.email}'.")


if __name__ == "__main__":
    main()
