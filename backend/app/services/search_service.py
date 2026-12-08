"""Keyword and semantic search implementations."""
from typing import Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.ai import retriever
from app.models.document import Document
from app.models.document_tag import DocumentTag
from app.models.user import User
from app.repositories.document_repository import visibility_filter
from app.schemas.search import SearchResultItem


def keyword_search(
    db: Session, *, user: User, q: str, category_id: Optional[str] = None, tags: Optional[list[str]] = None
) -> list[SearchResultItem]:
    query = select(Document).options(joinedload(Document.category), joinedload(Document.tags))
    query = visibility_filter(query, user)

    like = f"%{q}%"
    conditions = [Document.title.ilike(like), Document.content_text.ilike(like), Document.description.ilike(like)]
    if tags:
        tag_doc_ids = select(DocumentTag.document_id).where(DocumentTag.tag.in_(tags))
        conditions.append(Document.id.in_(tag_doc_ids))
    query = query.where(or_(*conditions))

    if category_id:
        query = query.where(Document.category_id == category_id)

    documents = list(db.scalars(query).unique().all())

    results = []
    for doc in documents:
        excerpt = _build_excerpt(doc, q)
        results.append(
            SearchResultItem(
                document_id=doc.id,
                title=doc.title,
                category=doc.category.name if doc.category else None,
                tags=[t.tag for t in doc.tags],
                excerpt=excerpt,
                score=1.0 if q.lower() in doc.title.lower() else 0.6,
            )
        )
    results.sort(key=lambda r: r.score, reverse=True)
    return results


def _build_excerpt(doc: Document, q: str, window: int = 160) -> str:
    text = doc.content_text or doc.description or ""
    lower = text.lower()
    idx = lower.find(q.lower())
    if idx == -1:
        return text[:window]
    start = max(0, idx - window // 2)
    return text[start : start + window]


def semantic_search(db: Session, *, user: User, query: str, top_k: int = 5) -> list[SearchResultItem]:
    sources = retriever.retrieve(db, query, user, top_k=top_k)
    results = []
    seen_documents = set()
    for source in sources:
        if source.document_id in seen_documents:
            continue
        seen_documents.add(source.document_id)
        doc = db.get(Document, source.document_id)
        results.append(
            SearchResultItem(
                document_id=source.document_id,
                title=source.document_title,
                category=doc.category.name if doc and doc.category else None,
                tags=[t.tag for t in doc.tags] if doc else [],
                excerpt=source.excerpt,
                score=source.similarity,
            )
        )
    return results
