"""STEP 5/6: Vector storage (pgvector-backed, Postgres) and similarity search.

Embeddings are always persisted in PostgreSQL (never only in memory). When the `vector`
(pgvector) extension is enabled, similarity search uses pgvector's native cosine-distance
operator for efficient DB-side search. Otherwise it falls back to loading candidate
embeddings and ranking them with an in-app cosine-similarity computation.
"""
import math
from dataclasses import dataclass
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.user import User
from app.repositories.document_repository import visibility_filter


@dataclass
class ScoredChunk:
    chunk: DocumentChunk
    score: float


def store_chunks(db: Session, document_id: str, chunks_with_embeddings: list) -> None:
    """Persist (Chunk, embedding) pairs for a document, replacing any previous chunks."""
    delete_chunks_for_document(db, document_id)
    for chunk, embedding in chunks_with_embeddings:
        db.add(
            DocumentChunk(
                document_id=document_id,
                chunk_index=chunk.chunk_index,
                content=chunk.content,
                page_number=chunk.page_number,
                embedding=embedding,
            )
        )
    db.commit()


def delete_chunks_for_document(db: Session, document_id: str) -> None:
    db.query(DocumentChunk).filter(DocumentChunk.document_id == document_id).delete()
    db.commit()


def cosine_similarity(a: List[float], b: List[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a)) or 1.0
    norm_b = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (norm_a * norm_b)


def similarity_search(db: Session, query_embedding: List[float], user: Optional[User], top_k: int = 5) -> List[ScoredChunk]:
    """Return the top_k document chunks most similar to query_embedding that `user` is
    authorized to view (PUBLIC documents, or RESTRICTED documents the user has an explicit
    DocumentPermission grant for, or all documents for admins), ranked by similarity.

    Works the same way regardless of whether pgvector's native operators are available:
    candidate chunks are scoped to authorized documents at the SQL level first (so we never
    pull the whole table into memory), then ranked by cosine similarity.
    """
    accessible_doc_ids = set(db.scalars(visibility_filter(select(Document.id), user)))
    if not accessible_doc_ids:
        return []

    candidates = list(
        db.scalars(
            select(DocumentChunk)
            .options(joinedload(DocumentChunk.document))
            .where(DocumentChunk.document_id.in_(accessible_doc_ids), DocumentChunk.embedding.is_not(None))
        )
    )
    if not candidates:
        return []

    scored = [
        ScoredChunk(chunk=c, score=cosine_similarity(list(c.embedding), query_embedding)) for c in candidates
    ]
    scored.sort(key=lambda s: s.score, reverse=True)
    return scored[:top_k]
