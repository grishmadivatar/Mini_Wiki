"""Search schemas."""
from typing import List, Optional

from pydantic import BaseModel, Field


class SearchResultItem(BaseModel):
    document_id: str
    title: str
    file_name: Optional[str] = None
    file_path: Optional[str] = None
    file_type: Optional[str] = None
    source: str = "upload"
    category: Optional[str] = None
    tags: List[str] = []
    page_number: Optional[int] = None
    excerpt: str
    matched_terms: List[str] = []
    score: float


class SearchResponse(BaseModel):
    query: str
    mode: str  # "keyword" | "semantic"
    total: int = 0
    has_results: bool = False
    answer: str = ""
    results: List[SearchResultItem]


class SemanticSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    top_k: int = Field(default=5, ge=1, le=20)
    category_id: Optional[str] = None
    category: Optional[str] = None


class IndexRefreshResponse(BaseModel):
    directory: str
    added: int
    updated: int
    deleted: int
    unchanged: int
    failed: int
    skipped_unsupported: int
    total_indexed: int
