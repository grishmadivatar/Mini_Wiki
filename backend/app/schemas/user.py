"""Shared user schemas."""
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator, model_validator

from app.models.user import UserRole


def _normalize_role(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _coalesce_name(data: Any) -> Any:
    if isinstance(data, dict) and "full_name" not in data and "name" in data:
        data = dict(data)
        data["full_name"] = data["name"]
    return data


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=255)


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.VIEWER

    @model_validator(mode="before")
    @classmethod
    def _accept_name_alias(cls, data: Any) -> Any:
        return _coalesce_name(data)

    @field_validator("role", mode="before")
    @classmethod
    def _normalize_role_value(cls, value: Any) -> Any:
        return _normalize_role(value)


class UserDirectCreate(UserBase):
    """Schema for POST /api/users: captures name/full_name, email, role, and optional password."""

    role: UserRole = UserRole.VIEWER
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)

    @model_validator(mode="before")
    @classmethod
    def _accept_name_alias(cls, data: Any) -> Any:
        return _coalesce_name(data)

    @field_validator("role", mode="before")
    @classmethod
    def _normalize_role_value(cls, value: Any) -> Any:
        return _normalize_role(value)


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    role: UserRole
    requested_role: Optional[UserRole] = None
    approval_status: str = "approved"
    is_active: bool
    created_at: datetime

    @computed_field
    @property
    def name(self) -> str:
        return self.full_name


class UserAdminUpdate(BaseModel):
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=255)

    @model_validator(mode="before")
    @classmethod
    def _accept_name_alias(cls, data: Any) -> Any:
        return _coalesce_name(data)

    @field_validator("role", mode="before")
    @classmethod
    def _normalize_role_value(cls, value: Any) -> Any:
        return _normalize_role(value)
