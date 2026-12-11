"""Authentication business logic: registration + credential verification."""
from typing import Optional

from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories import user_repository


class EmailAlreadyRegisteredError(Exception):
    pass


def register_user(
    db: Session,
    *,
    email: str,
    full_name: str,
    password: str,
    role: UserRole = UserRole.VIEWER,
    requested_role: Optional[UserRole] = None,
    approval_status: str = "approved",
) -> User:
    if user_repository.get_by_email(db, email):
        raise EmailAlreadyRegisteredError(f"An account with email '{email}' already exists")
    return user_repository.create(
        db,
        email=email,
        full_name=full_name,
        hashed_password=hash_password(password),
        role=role,
        requested_role=requested_role,
        approval_status=approval_status,
    )


def authenticate_user(db: Session, *, email: str, password: str) -> Optional[User]:
    user = user_repository.get_by_email(db, email)
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user
