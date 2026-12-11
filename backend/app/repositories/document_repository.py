"""Data-access helpers for Document records, including permission-aware queries."""
from datetime import date, datetime
from typing import Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.document import Document, DocumentVisibility
from app.models.document_permission import DocumentPermission
from app.models.document_tag import DocumentTag
from app.models.user import User, UserRole


def visibility_filter(query, user: Optional[User]):
    """Restrict a Document query to rows the given user (or public Viewer when None) is authorized to see."""
    if user is None:
        return query.where(Document.visibility == DocumentVisibility.PUBLIC)
    if user.role == UserRole.ADMIN:
        return query
    allowed_doc_ids = select(DocumentPermission.document_id).where(
        DocumentPermission.user_id == user.id, DocumentPermission.can_view.is_(True)
    )
    return query.where(
        or_(
            Document.visibility == DocumentVisibility.PUBLIC,
            Document.id.in_(allowed_doc_ids),
        )
    )


def can_user_access(db: Session, document: Document, user: Optional[User]) -> bool:
    if document.visibility == DocumentVisibility.PUBLIC:
        return True
    if user is None:
        return False
    if user.role == UserRole.ADMIN:
        return True
    return db.scalar(
        select(DocumentPermission).where(
            DocumentPermission.document_id == document.id,
            DocumentPermission.user_id == user.id,
            DocumentPermission.can_view.is_(True),
        )
    ) is not None


def get_by_id(db: Session, document_id: str) -> Optional[Document]:
    return db.scalar(
        select(Document)
        .options(joinedload(Document.category), joinedload(Document.uploader), joinedload(Document.tags))
        .where(Document.id == document_id)
    )


def list_documents(
    db: Session,
    *,
    user: Optional[User],
    category_id: Optional[str] = None,
    q: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Document], int]:
    query = select(Document).options(
        joinedload(Document.category), joinedload(Document.uploader), joinedload(Document.tags)
    )
    query = visibility_filter(query, user)

    if category_id:
        query = query.where(Document.category_id == category_id)
    if q:
        like = f"%{q}%"
        query = query.where(or_(Document.title.ilike(like), Document.content_text.ilike(like)))
    if from_date:
        query = query.where(Document.created_at >= datetime.combine(from_date, datetime.min.time()))
    if to_date:
        query = query.where(Document.created_at <= datetime.combine(to_date, datetime.max.time()))

    total = len(db.scalars(query).unique().all())
    query = query.order_by(Document.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    items = list(db.scalars(query).unique().all())
    return items, total


def create(db: Session, **fields) -> Document:
    document = Document(**fields)
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


def set_tags(db: Session, document: Document, tags: list[str]) -> None:
    document.tags.clear()
    db.flush()
    for tag in tags:
        tag = tag.strip()
        if tag:
            document.tags.append(DocumentTag(tag=tag))
    db.commit()
    db.refresh(document)


def update(db: Session, document: Document, **fields) -> Document:
    for key, value in fields.items():
        if value is not None:
            setattr(document, key, value)
    db.commit()
    db.refresh(document)
    return document


def delete(db: Session, document: Document) -> None:
    db.delete(document)
    db.commit()


def recently_uploaded(db: Session, user: Optional[User], limit: int = 5) -> list[Document]:
    query = select(Document).options(joinedload(Document.category))
    query = visibility_filter(query, user).order_by(Document.created_at.desc()).limit(limit)
    return list(db.scalars(query).unique().all())
