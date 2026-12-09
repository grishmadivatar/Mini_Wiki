"""Data-access helpers for Article, ArticleTag, and ArticleVersion records."""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.article import Article, ArticleStatus
from app.models.article_tag import ArticleTag
from app.models.article_version import ArticleVersion
from app.models.category import Category


def get_by_id(db: Session, article_id: str, *, include_deleted: bool = False) -> Optional[Article]:
    query = (
        select(Article)
        .options(
            joinedload(Article.category),
            joinedload(Article.author),
            joinedload(Article.tags),
            joinedload(Article.versions).joinedload(ArticleVersion.updater),
        )
        .where(Article.id == article_id)
    )
    if not include_deleted:
        query = query.where(Article.is_deleted.is_(False))
    return db.scalar(query)


def _apply_filters(
    query,
    *,
    category: Optional[str] = None,
    status: Optional[ArticleStatus] = None,
    tag: Optional[str] = None,
    q: Optional[str] = None,
    include_deleted: bool = False,
):
    if not include_deleted:
        query = query.where(Article.is_deleted.is_(False))

    if category:
        cat_match_ids = select(Category.id).where(func.lower(Category.name) == category.strip().lower())
        query = query.where(or_(Article.category_id == category, Article.category_id.in_(cat_match_ids)))

    if status:
        query = query.where(Article.status == status)

    if tag:
        tag_terms = [t.strip() for t in tag.split(",") if t.strip()]
        if tag_terms:
            tag_conditions = [ArticleTag.tag.ilike(f"%{t}%") for t in tag_terms]
            tag_article_ids = select(ArticleTag.article_id).where(or_(*tag_conditions))
            query = query.where(Article.id.in_(tag_article_ids))

    if q:
        like = f"%{q.strip()}%"
        tag_match_ids = select(ArticleTag.article_id).where(ArticleTag.tag.ilike(like))
        cat_name_ids = select(Category.id).where(Category.name.ilike(like))
        query = query.where(
            or_(
                Article.title.ilike(like),
                Article.content.ilike(like),
                Article.id.in_(tag_match_ids),
                Article.category_id.in_(cat_name_ids),
            )
        )

    return query


def list_articles(
    db: Session,
    *,
    category: Optional[str] = None,
    status: Optional[ArticleStatus] = None,
    tag: Optional[str] = None,
    q: Optional[str] = None,
    include_deleted: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Article], int]:
    base_query = select(Article).options(
        joinedload(Article.category),
        joinedload(Article.author),
        joinedload(Article.tags),
        joinedload(Article.versions),
    )
    filtered = _apply_filters(
        base_query,
        category=category,
        status=status,
        tag=tag,
        q=q,
        include_deleted=include_deleted,
    )
    all_matching = list(db.scalars(filtered.order_by(Article.updated_at.desc())).unique().all())
    total = len(all_matching)
    start = (page - 1) * page_size
    return all_matching[start : start + page_size], total


def search_articles(
    db: Session,
    *,
    q: Optional[str] = None,
    category: Optional[str] = None,
    tag: Optional[str] = None,
    status: Optional[ArticleStatus] = None,
    include_deleted: bool = False,
) -> list[Article]:
    base_query = select(Article).options(
        joinedload(Article.category),
        joinedload(Article.author),
        joinedload(Article.tags),
        joinedload(Article.versions),
    )
    filtered = _apply_filters(
        base_query,
        category=category,
        status=status,
        tag=tag,
        q=q,
        include_deleted=include_deleted,
    )
    return list(db.scalars(filtered.order_by(Article.updated_at.desc())).unique().all())


def set_tags(db: Session, article: Article, tags: list[str]) -> None:
    article.tags.clear()
    db.flush()
    seen = set()
    for raw in tags:
        clean = raw.strip()
        if clean and clean.lower() not in seen:
            seen.add(clean.lower())
            article.tags.append(ArticleTag(tag=clean))
    db.flush()


def next_version_number(db: Session, article_id: str) -> int:
    current_max = db.scalar(
        select(func.max(ArticleVersion.version_no)).where(ArticleVersion.article_id == article_id)
    )
    return (current_max or 0) + 1


def add_version(
    db: Session,
    *,
    article: Article,
    updated_by: Optional[str],
    change_summary: Optional[str] = None,
) -> ArticleVersion:
    version = ArticleVersion(
        article_id=article.id,
        version_no=next_version_number(db, article.id),
        title_snapshot=article.title,
        content_snapshot=article.content,
        status_snapshot=article.status,
        updated_by=updated_by,
        change_summary=change_summary,
    )
    db.add(version)
    db.flush()
    return version


def list_versions(db: Session, article_id: str) -> list[ArticleVersion]:
    return list(
        db.scalars(
            select(ArticleVersion)
            .options(joinedload(ArticleVersion.updater))
            .where(ArticleVersion.article_id == article_id)
            .order_by(ArticleVersion.version_no.desc())
        ).unique().all()
    )


def get_version(db: Session, article_id: str, version_ref: str) -> Optional[ArticleVersion]:
    version = db.scalar(
        select(ArticleVersion)
        .options(joinedload(ArticleVersion.updater))
        .where(ArticleVersion.article_id == article_id, ArticleVersion.id == version_ref)
    )
    if version is None and version_ref.isdigit():
        version = db.scalar(
            select(ArticleVersion)
            .options(joinedload(ArticleVersion.updater))
            .where(ArticleVersion.article_id == article_id, ArticleVersion.version_no == int(version_ref))
        )
    return version


def soft_delete(db: Session, article: Article) -> Article:
    article.is_deleted = True
    article.deleted_at = datetime.now(timezone.utc)
    article.status = ArticleStatus.ARCHIVED
    db.commit()
    db.refresh(article)
    return article


def restore(db: Session, article: Article) -> Article:
    article.is_deleted = False
    article.deleted_at = None
    if article.status == ArticleStatus.ARCHIVED:
        article.status = ArticleStatus.DRAFT
    db.commit()
    db.refresh(article)
    return article
