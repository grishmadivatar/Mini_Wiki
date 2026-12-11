"""Data-access helpers for Category records."""
from typing import Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.article import Article, ArticleStatus
from app.models.category import Category
from app.models.document import Document
from app.models.user import User, UserRole
from app.repositories.document_repository import visibility_filter


def get_by_id(db: Session, category_id: str) -> Optional[Category]:
    return db.get(Category, category_id)


def get_by_name(db: Session, name: str) -> Optional[Category]:
    return db.scalar(select(Category).where(Category.name == name))


def list_all(db: Session) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)))


def list_visible(db: Session, user: Optional[User]) -> list[Category]:
    if user is not None and user.role == UserRole.ADMIN:
        return list_all(db)

    visible_documents = visibility_filter(
        select(Document.category_id).where(Document.category_id.is_not(None)),
        user,
    )
    visible_articles = select(Article.category_id).where(
        Article.category_id.is_not(None),
        Article.is_deleted.is_(False),
    )
    if user is None or user.role == UserRole.VIEWER:
        visible_articles = visible_articles.where(Article.status == ArticleStatus.PUBLISHED)

    return list(
        db.scalars(
            select(Category)
            .where(or_(Category.id.in_(visible_documents), Category.id.in_(visible_articles)))
            .order_by(Category.name)
        )
    )


def document_count(db: Session, category_id: str, user: Optional[User]) -> int:
    query = visibility_filter(select(func.count(Document.id)), user).where(Document.category_id == category_id)
    return db.scalar(query) or 0


def article_count(db: Session, category_id: str, user: Optional[User]) -> int:
    query = select(func.count(Article.id)).where(
        Article.category_id == category_id,
        Article.is_deleted.is_(False),
    )
    if user is None or user.role == UserRole.VIEWER:
        query = query.where(Article.status == ArticleStatus.PUBLISHED)
    return db.scalar(query) or 0


def create(db: Session, *, name: str, description: Optional[str]) -> Category:
    category = Category(name=name, description=description)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def update(db: Session, category: Category, **fields) -> Category:
    for key, value in fields.items():
        if value is not None:
            setattr(category, key, value)
    db.commit()
    db.refresh(category)
    return category


def delete(db: Session, category: Category) -> None:
    db.delete(category)
    db.commit()
