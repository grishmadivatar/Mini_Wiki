"""Data-access helpers for Category records."""
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.article import Article
from app.models.category import Category
from app.models.document import Document


def get_by_id(db: Session, category_id: str) -> Optional[Category]:
    return db.get(Category, category_id)


def get_by_name(db: Session, name: str) -> Optional[Category]:
    return db.scalar(select(Category).where(Category.name == name))


def list_all(db: Session) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)))


def document_count(db: Session, category_id: str) -> int:
    return db.scalar(select(func.count(Document.id)).where(Document.category_id == category_id)) or 0


def article_count(db: Session, category_id: str) -> int:
    return (
        db.scalar(
            select(func.count(Article.id)).where(Article.category_id == category_id, Article.is_deleted.is_(False))
        )
        or 0
    )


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
