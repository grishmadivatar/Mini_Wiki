"""Article and ArticleVersion schemas."""
from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from app.models.article import ArticleStatus
from app.schemas.category import CategoryOut


def _normalize_status(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _normalize_tags(value: Any) -> Optional[List[str]]:
    if value is None:
        return None
    if isinstance(value, str):
        return [t.strip() for t in value.split(",") if t.strip()]
    if isinstance(value, list):
        return [str(t.tag if hasattr(t, "tag") else t).strip() for t in value if str(t.tag if hasattr(t, "tag") else t).strip()]
    return value


class ArticleAuthorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str

    @computed_field
    @property
    def name(self) -> str:
        return self.full_name


class ArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1)
    category_id: Optional[str] = None
    category: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    status: ArticleStatus = ArticleStatus.DRAFT
    change_summary: Optional[str] = Field(default=None, max_length=500)

    @field_validator("status", mode="before")
    @classmethod
    def _norm_status(cls, value: Any) -> Any:
        return _normalize_status(value)

    @field_validator("tags", mode="before")
    @classmethod
    def _norm_tags(cls, value: Any) -> List[str]:
        return _normalize_tags(value) or []


class ArticleUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    content: Optional[str] = Field(default=None, min_length=1)
    category_id: Optional[str] = None
    category: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[ArticleStatus] = None
    change_summary: Optional[str] = Field(default=None, max_length=500)

    @field_validator("status", mode="before")
    @classmethod
    def _norm_status(cls, value: Any) -> Any:
        return _normalize_status(value)

    @field_validator("tags", mode="before")
    @classmethod
    def _norm_tags(cls, value: Any) -> Optional[List[str]]:
        return _normalize_tags(value)


class ArticleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    content: str
    status: ArticleStatus
    category_id: Optional[str] = None
    category: Optional[CategoryOut] = None
    tags: List[str] = []
    created_by: Optional[str] = None
    author: Optional[ArticleAuthorOut] = None
    created_at: datetime
    updated_at: datetime
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    current_version: int = 1
    excerpt: Optional[str] = None

    @field_validator("tags", mode="before")
    @classmethod
    def _extract_tags(cls, value):
        return [item.tag if hasattr(item, "tag") else item for item in (value or [])]


class ArticleListResponse(BaseModel):
    items: List[ArticleOut]
    total: int
    page: int
    page_size: int


class ArticleSearchResponse(BaseModel):
    query: str
    total: int
    items: List[ArticleOut]


class ArticleVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    article_id: str
    version_no: int
    title_snapshot: str
    content_snapshot: str
    status_snapshot: ArticleStatus
    updated_by: Optional[str] = None
    updater: Optional[ArticleAuthorOut] = None
    updated_at: datetime
    change_summary: Optional[str] = None


class DiffLine(BaseModel):
    type: str  # "equal" | "add" | "remove"
    line: str
    from_line_no: Optional[int] = None
    to_line_no: Optional[int] = None


class ArticleVersionCompareResponse(BaseModel):
    article_id: str
    from_version: ArticleVersionOut
    to_version: ArticleVersionOut
    diff_lines: List[DiffLine]
    unified_diff: str
