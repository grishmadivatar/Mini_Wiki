"""Data-access helpers for User records."""
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.user import User


def get_by_id(db: Session, user_id: str) -> Optional[User]:
    return db.get(User, user_id)


def get_by_email(db: Session, email: str) -> Optional[User]:
    return db.scalar(select(User).where(func.lower(User.email) == email.strip().lower()))


def create(
    db: Session,
    *,
    email: str,
    full_name: str,
    hashed_password: str,
    role,
    requested_role=None,
    approval_status: str = "approved",
) -> User:
    user = User(
        email=email,
        full_name=full_name,
        hashed_password=hashed_password,
        role=role,
        requested_role=requested_role,
        approval_status=approval_status,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def list_all(db: Session) -> list[User]:
    return list(db.scalars(select(User).order_by(User.created_at.desc())))


def delete(db: Session, user: User) -> None:
    db.delete(user)
    db.commit()
