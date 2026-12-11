"""User model: authentication, roles, profile."""
import enum
import uuid
from typing import Optional

from sqlalchemy import Boolean, Enum, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    EDITOR = "editor"
    VIEWER = "viewer"


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, native_enum=False), default=UserRole.VIEWER, nullable=False)
    requested_role: Mapped[Optional[UserRole]] = mapped_column(
        Enum(UserRole, native_enum=False), nullable=True
    )
    approval_status: Mapped[str] = mapped_column(String(20), default="approved", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    documents = relationship("Document", back_populates="uploader", foreign_keys="Document.uploaded_by")
    articles = relationship("Article", back_populates="author", foreign_keys="Article.created_by")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user")
    permissions = relationship("DocumentPermission", back_populates="user", cascade="all, delete-orphan")

    @property
    def name(self) -> str:
        return self.full_name

    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role})>"
