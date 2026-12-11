"""Editor dashboard endpoints (accessible to Editor and Admin)."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import require_editor_or_admin
from app.database.connection import get_db
from app.models.article import Article, ArticleStatus
from app.models.category import Category
from app.models.document import Document, DocumentStatus
from app.schemas.article import ArticleOut
from app.schemas.document import DocumentOut
from app.services import article_service

router = APIRouter(prefix="/editor", tags=["editor"])


class EditorDashboardStats(BaseModel):
    total_documents: int
    processed_documents: int
    total_categories: int
    total_articles: int
    published_articles: int
    draft_articles: int
    recent_documents: list[DocumentOut]
    recent_articles: list[ArticleOut]
    generated_at: datetime


@router.get("/dashboard", response_model=EditorDashboardStats)
def editor_dashboard(db: Session = Depends(get_db), _=Depends(require_editor_or_admin)):
    total_documents = db.scalar(select(func.count(Document.id))) or 0
    processed_documents = (
        db.scalar(select(func.count(Document.id)).where(Document.status == DocumentStatus.PROCESSED)) or 0
    )
    total_categories = db.scalar(select(func.count(Category.id))) or 0
    total_articles = db.scalar(select(func.count(Article.id)).where(Article.is_deleted.is_(False))) or 0
    published_articles = (
        db.scalar(
            select(func.count(Article.id)).where(
                Article.is_deleted.is_(False), Article.status == ArticleStatus.PUBLISHED
            )
        )
        or 0
    )
    draft_articles = (
        db.scalar(
            select(func.count(Article.id)).where(Article.is_deleted.is_(False), Article.status == ArticleStatus.DRAFT)
        )
        or 0
    )

    recent_docs = list(
        db.scalars(
            select(Document)
            .options(joinedload(Document.category), joinedload(Document.uploader), joinedload(Document.tags))
            .order_by(Document.updated_at.desc())
            .limit(5)
        ).unique()
    )
    recent_arts = list(
        db.scalars(
            select(Article)
            .options(
                joinedload(Article.category),
                joinedload(Article.author),
                joinedload(Article.tags),
                joinedload(Article.versions),
            )
            .where(Article.is_deleted.is_(False))
            .order_by(Article.updated_at.desc())
            .limit(5)
        ).unique()
    )

    return EditorDashboardStats(
        total_documents=total_documents,
        processed_documents=processed_documents,
        total_categories=total_categories,
        total_articles=total_articles,
        published_articles=published_articles,
        draft_articles=draft_articles,
        recent_documents=[DocumentOut.model_validate(d) for d in recent_docs],
        recent_articles=[article_service.to_article_out(a) for a in recent_arts],
        generated_at=datetime.now(timezone.utc),
    )
