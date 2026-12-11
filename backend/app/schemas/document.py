"""Document schemas."""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.document import DocumentStatus, DocumentVisibility
from app.schemas.category import CategoryOut


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    category_id: Optional[str] = None
    tags: Optional[List[str]] = None
    visibility: Optional[DocumentVisibility] = None
    permitted_user_ids: Optional[List[str]] = None


class UploaderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: Optional[str] = None
    file_name: str
    file_path: Optional[str] = None
    file_type: str
    file_size: int
    content_text: Optional[str] = None
    raw_content: Optional[str] = None
    source: str = "upload"
    status: DocumentStatus
    processing_error: Optional[str] = None
    visibility: DocumentVisibility
    category: Optional[CategoryOut] = None
    tags: List[str] = []
    uploader: Optional[UploaderOut] = None
    created_at: datetime
    updated_at: datetime

    @field_validator("tags", mode="before")
    @classmethod
    def _extract_tags(cls, value):
        return [item.tag if hasattr(item, "tag") else item for item in value]


class DocumentListResponse(BaseModel):
    items: List[DocumentOut]
    total: int
    page: int
    page_size: int


class SummarizeResponse(BaseModel):
    document_id: str
    summary: str
    is_fallback: bool
    key_points: List[str] = []


class RecommendationItem(BaseModel):
    document_id: str
    title: str
    category: Optional[str] = None
    reason: str
    score: float
