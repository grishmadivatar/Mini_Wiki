"""Admin dashboard + user management business logic."""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.article import Article, ArticleStatus
from app.models.category import Category
from app.models.document import Document, DocumentStatus
from app.models.user import User, UserRole
from app.repositories import user_repository
from app.schemas.admin import AdminDashboardStats, CategoryStat
from app.schemas.document import DocumentOut


def get_dashboard_stats(db: Session) -> AdminDashboardStats:
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_documents = db.scalar(select(func.count(Document.id))) or 0

    def count_status(status: DocumentStatus) -> int:
        return db.scalar(select(func.count(Document.id)).where(Document.status == status)) or 0

    processed = count_status(DocumentStatus.PROCESSED)
    pending = count_status(DocumentStatus.UPLOADED) + count_status(DocumentStatus.PROCESSING)
    failed = count_status(DocumentStatus.FAILED)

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
    archived_articles = (
        db.scalar(
            select(func.count(Article.id)).where(
                Article.is_deleted.is_(False), Article.status == ArticleStatus.ARCHIVED
            )
        )
        or 0
    )

    category_rows = db.execute(
        select(Category.name, func.count(Document.id))
        .join(Document, Document.category_id == Category.id, isouter=True)
        .group_by(Category.name)
    ).all()
    category_stats = [CategoryStat(category=name, document_count=count) for name, count in category_rows]

    recent_uploads = list(
        db.scalars(
            select(Document)
            .options(joinedload(Document.category), joinedload(Document.uploader), joinedload(Document.tags))
            .order_by(Document.created_at.desc())
            .limit(5)
        ).unique()
    )

    return AdminDashboardStats(
        total_users=total_users,
        total_documents=total_documents,
        processed_documents=processed,
        pending_documents=pending,
        failed_documents=failed,
        total_articles=total_articles,
        published_articles=published_articles,
        draft_articles=draft_articles,
        archived_articles=archived_articles,
        category_stats=category_stats,
        recent_uploads=[DocumentOut.model_validate(doc) for doc in recent_uploads],
        generated_at=datetime.now(timezone.utc),
    )


def update_user(
    db: Session, user: User, *, role: Optional[UserRole], is_active: Optional[bool], full_name: Optional[str]
) -> User:
    if role is not None:
        user.role = role
    if is_active is not None:
        user.is_active = is_active
    if full_name is not None:
        user.full_name = full_name
    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user: User) -> None:
    user_repository.delete(db, user)
