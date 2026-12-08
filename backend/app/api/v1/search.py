"""Keyword and semantic search endpoints."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.search import SearchResponse, SemanticSearchRequest
from app.services.search_service import keyword_search, semantic_search

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
def keyword_search_endpoint(
    q: str = Query(..., min_length=1),
    category_id: Optional[str] = None,
    tags: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tag_list = [t.strip() for t in tags.split(",")] if tags else None
    results = keyword_search(db, user=current_user, q=q, category_id=category_id, tags=tag_list)
    return SearchResponse(query=q, mode="keyword", results=results)


@router.post("/semantic", response_model=SearchResponse)
def semantic_search_endpoint(
    payload: SemanticSearchRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    results = semantic_search(db, user=current_user, query=payload.query, top_k=payload.top_k)
    return SearchResponse(query=payload.query, mode="semantic", results=results)
