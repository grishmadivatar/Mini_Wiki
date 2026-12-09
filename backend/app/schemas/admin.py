"""Admin dashboard schemas."""
from datetime import datetime
from typing import List

from pydantic import BaseModel

from app.schemas.document import DocumentOut


class CategoryStat(BaseModel):
    category: str
    document_count: int


class AdminDashboardStats(BaseModel):
    total_users: int
    total_documents: int
    processed_documents: int
    pending_documents: int
    failed_documents: int
    total_articles: int = 0
    published_articles: int = 0
    draft_articles: int = 0
    archived_articles: int = 0
    category_stats: List[CategoryStat]
    recent_uploads: List[DocumentOut]
    generated_at: datetime
