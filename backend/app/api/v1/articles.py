"""Wiki Article CRUD, soft-delete/archival, search, version history, and diff comparison endpoints."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_optional_current_user, require_admin, require_editor_or_admin
from app.database.connection import get_db
from app.models.article import ArticleStatus
from app.models.user import User, UserRole
from app.repositories import article_repository
from app.schemas.article import (
    ArticleCreate,
    ArticleListResponse,
    ArticleOut,
    ArticleSearchResponse,
    ArticleUpdate,
    ArticleVersionCompareResponse,
    ArticleVersionOut,
)
from app.services import article_service

router = APIRouter(prefix="/articles", tags=["articles"])


def _parse_status(raw: Optional[str]) -> Optional[ArticleStatus]:
    if not raw:
        return None
    normalized = raw.strip().lower()
    try:
        return ArticleStatus(normalized)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid article status '{raw}'. Allowed values: draft, published, archived",
        ) from exc


def _can_manage_articles(user: Optional[User]) -> bool:
    return user is not None and user.role in (UserRole.EDITOR, UserRole.ADMIN)


@router.get("/search", response_model=ArticleSearchResponse)
def search_articles_endpoint(
    q: str = Query(default="", description="Keyword across title, content, tags, or category"),
    category: Optional[str] = Query(default=None, description="Category ID or name"),
    category_id: Optional[str] = Query(default=None, description="Category ID alias"),
    tag: Optional[str] = Query(default=None, description="Tag keyword or comma-separated tags"),
    status_param: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    parsed_status = _parse_status(status_param)
    if not _can_manage_articles(current_user):
        parsed_status = ArticleStatus.PUBLISHED
    items = article_repository.search_articles(
        db,
        q=q or None,
        category=category or category_id,
        tag=tag,
        status=parsed_status,
    )
    out_items = [article_service.to_article_out(a, query=q) for a in items]
    return ArticleSearchResponse(query=q, total=len(out_items), items=out_items)


@router.get("", response_model=ArticleListResponse)
def list_articles_endpoint(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category: Optional[str] = Query(default=None),
    category_id: Optional[str] = Query(default=None),
    status_param: Optional[str] = Query(default=None, alias="status"),
    tag: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    include_deleted: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    parsed_status = _parse_status(status_param)
    if not _can_manage_articles(current_user):
        parsed_status = ArticleStatus.PUBLISHED
    allow_deleted = include_deleted and current_user is not None and current_user.role == UserRole.ADMIN
    items, total = article_repository.list_articles(
        db,
        category=category or category_id,
        status=parsed_status,
        tag=tag,
        q=q,
        include_deleted=allow_deleted,
        page=page,
        page_size=page_size,
    )
    return ArticleListResponse(
        items=[article_service.to_article_out(a, query=q) for a in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=ArticleOut, status_code=status.HTTP_201_CREATED)
def create_article_endpoint(
    payload: ArticleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin),
):
    article = article_service.create_article(
        db,
        title=payload.title,
        content=payload.content,
        status=payload.status,
        category_id=payload.category_id,
        category_name=payload.category,
        tags=payload.tags,
        created_by=current_user.id,
        change_summary=payload.change_summary,
    )
    return article_service.to_article_out(article)


@router.get("/{article_id}", response_model=ArticleOut)
def get_article_endpoint(
    article_id: str,
    include_deleted: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    allow_deleted = include_deleted and current_user is not None and current_user.role == UserRole.ADMIN
    article = article_repository.get_by_id(db, article_id, include_deleted=allow_deleted)
    if not article or (not _can_manage_articles(current_user) and article.status != ArticleStatus.PUBLISHED):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    return article_service.to_article_out(article)


@router.put("/{article_id}", response_model=ArticleOut)
def update_article_endpoint(
    article_id: str,
    payload: ArticleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin),
):
    article = article_repository.get_by_id(db, article_id)
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")

    category_id_provided = "category_id" in payload.model_fields_set
    updated = article_service.update_article(
        db,
        article,
        title=payload.title,
        content=payload.content,
        status=payload.status,
        category_id=payload.category_id,
        category_name=payload.category,
        tags=payload.tags,
        updated_by=current_user.id,
        change_summary=payload.change_summary,
        category_id_provided=category_id_provided,
    )
    return article_service.to_article_out(updated)


@router.delete("/{article_id}", response_model=ArticleOut)
def delete_article_endpoint(
    article_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    article = article_repository.get_by_id(db, article_id)
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    archived = article_service.soft_delete_article(db, article, deleted_by=current_user.id)
    return article_service.to_article_out(archived)


@router.post("/{article_id}/restore", response_model=ArticleOut)
def restore_article_endpoint(
    article_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    article = article_repository.get_by_id(db, article_id, include_deleted=True)
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    restored = article_repository.restore(db, article)
    return article_service.to_article_out(article_repository.get_by_id(db, restored.id))


@router.get("/{article_id}/versions", response_model=list[ArticleVersionOut])
def list_article_versions_endpoint(
    article_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    allow_deleted = current_user is not None and current_user.role == UserRole.ADMIN
    article = article_repository.get_by_id(db, article_id, include_deleted=allow_deleted)
    if not article or (not _can_manage_articles(current_user) and article.status != ArticleStatus.PUBLISHED):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    versions = article_repository.list_versions(db, article_id)
    if not _can_manage_articles(current_user):
        versions = [version for version in versions if version.status_snapshot == ArticleStatus.PUBLISHED]
    return [ArticleVersionOut.model_validate(v) for v in versions]


@router.get("/{article_id}/versions/compare", response_model=ArticleVersionCompareResponse)
def compare_article_versions_endpoint(
    article_id: str,
    from_version: str = Query(..., alias="from"),
    to_version: str = Query(..., alias="to"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    allow_deleted = current_user is not None and current_user.role == UserRole.ADMIN
    article = article_repository.get_by_id(db, article_id, include_deleted=allow_deleted)
    if not article or (not _can_manage_articles(current_user) and article.status != ArticleStatus.PUBLISHED):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    comparison = article_service.compare_versions(db, article_id=article_id, from_ref=from_version, to_ref=to_version)
    if not comparison:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requested article version not found")
    if not _can_manage_articles(current_user) and (
        comparison.from_version.status_snapshot != ArticleStatus.PUBLISHED
        or comparison.to_version.status_snapshot != ArticleStatus.PUBLISHED
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requested article version not found")
    return comparison


@router.get("/{article_id}/versions/{version_id}", response_model=ArticleVersionOut)
def get_article_version_endpoint(
    article_id: str,
    version_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    allow_deleted = current_user is not None and current_user.role == UserRole.ADMIN
    article = article_repository.get_by_id(db, article_id, include_deleted=allow_deleted)
    if not article or (not _can_manage_articles(current_user) and article.status != ArticleStatus.PUBLISHED):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
    version = article_repository.get_version(db, article_id, version_id)
    if not version:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article version not found")
    if not _can_manage_articles(current_user) and version.status_snapshot != ArticleStatus.PUBLISHED:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article version not found")
    return ArticleVersionOut.model_validate(version)
