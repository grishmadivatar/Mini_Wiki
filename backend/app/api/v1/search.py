"""Keyword search, semantic search, and knowledge directory index refresh endpoints."""
from dataclasses import asdict
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_optional_current_user, require_editor_or_admin
from app.database.connection import get_db
from app.models.user import User
from app.schemas.search import IndexRefreshResponse, SearchResponse, SemanticSearchRequest
from app.services.knowledge_indexer import sync_knowledge_directory
from app.services.search_service import keyword_search, semantic_search

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
def keyword_search_endpoint(
    q: str = Query(..., min_length=1),
    category_id: Optional[str] = None,
    category: Optional[str] = None,
    tags: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    tag_list = [t.strip() for t in tags.split(",")] if tags else None
    return keyword_search(
        db,
        user=current_user,
        q=q,
        category_id=category_id,
        category=category,
        tags=tag_list,
    )


@router.post("/semantic", response_model=SearchResponse)
def semantic_search_endpoint(
    payload: SemanticSearchRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    return semantic_search(
        db,
        user=current_user,
        query=payload.query,
        top_k=payload.top_k,
        category_id=payload.category_id,
        category=payload.category,
    )


@router.post("/refresh", response_model=IndexRefreshResponse)
def refresh_knowledge_index(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin),
):
    stats = sync_knowledge_directory(db)
    return IndexRefreshResponse(**asdict(stats))
