"""Smart document recommendations: shared category, shared tags, and semantic similarity."""
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.ai.vector_store import cosine_similarity
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.user import User
from app.repositories.document_repository import visibility_filter
from app.schemas.document import RecommendationItem


def recommend_related_documents(
    db: Session, *, document: Document, user: Optional[User], limit: int = 5
) -> list[RecommendationItem]:
    candidates_query = visibility_filter(
        select(Document).options(joinedload(Document.category), joinedload(Document.tags)), user
    ).where(Document.id != document.id)
    candidates = list(db.scalars(candidates_query).unique().all())
    if not candidates:
        return []

    own_tags = {t.tag for t in document.tags}
    own_chunk = db.scalar(
        select(DocumentChunk).where(DocumentChunk.document_id == document.id, DocumentChunk.embedding.is_not(None))
    )

    scored: list[tuple[Document, float, str]] = []
    for candidate in candidates:
        score = 0.0
        reason = "Related document"

        if document.category_id and candidate.category_id == document.category_id:
            score += 0.4
            reason = f"Same category: {candidate.category.name if candidate.category else ''}"

        shared_tags = own_tags.intersection({t.tag for t in candidate.tags})
        if shared_tags:
            score += 0.3 * min(len(shared_tags), 3) / 3
            reason = f"Shares tags: {', '.join(sorted(shared_tags))}"

        if own_chunk is not None:
            candidate_chunk = db.scalar(
                select(DocumentChunk).where(
                    DocumentChunk.document_id == candidate.id, DocumentChunk.embedding.is_not(None)
                )
            )
            if candidate_chunk is not None:
                similarity = cosine_similarity(list(own_chunk.embedding), list(candidate_chunk.embedding))
                score += 0.3 * max(similarity, 0)
                if similarity > 0.5:
                    reason = "Semantically similar content"

        if score > 0:
            scored.append((candidate, score, reason))

    scored.sort(key=lambda item: item[1], reverse=True)
    return [
        RecommendationItem(
            document_id=doc.id,
            title=doc.title,
            category=doc.category.name if doc.category else None,
            reason=reason,
            score=round(score, 4),
        )
        for doc, score, reason in scored[:limit]
    ]
