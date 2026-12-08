"""Search schemas."""
from typing import List, Optional

from pydantic import BaseModel, Field


class SearchResultItem(BaseModel):
    document_id: str
    title: str
    category: Optional[str] = None
    tags: List[str] = []
    excerpt: str
    score: float


class SearchResponse(BaseModel):
    query: str
    mode: str  # "keyword" | "semantic"
    results: List[SearchResultItem]


class SemanticSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    top_k: int = Field(default=5, ge=1, le=20)
