"""Authentication request/response schemas."""
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.user import UserRole
from app.schemas.user import UserOut


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)
    role: Optional[UserRole] = None

    @field_validator("role", mode="before")
    @classmethod
    def _normalize_optional_role(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            trimmed = value.strip().lower()
            return trimmed if trimmed else None
        return value


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
