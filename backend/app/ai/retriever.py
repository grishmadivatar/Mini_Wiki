"""STEP 6 (high level): Convert a question into an embedding, retrieve the most relevant,
permission-filtered document chunks, and shape them into source citations."""
from dataclasses import dataclass
from typing import List

from sqlalchemy.orm import Session

from app.ai import vector_store
from app.ai.embeddings import get_embedding_function
from app.core.config import settings
from app.models.user import User

MIN_RELEVANCE_SCORE = 0.15


@dataclass
class RetrievedSource:
    document_id: str
    document_title: str
    chunk_id: str
    excerpt: str
    page_number: int | None
    similarity: float


def retrieve(db: Session, question: str, user: User, top_k: int | None = None) -> List[RetrievedSource]:
    embedder = get_embedding_function()
    query_embedding = embedder.embed_query(question)

    scored_chunks = vector_store.similarity_search(db, query_embedding, user, top_k=top_k or settings.RETRIEVAL_TOP_K)

    sources: List[RetrievedSource] = []
    for scored in scored_chunks:
        chunk = scored.chunk
        sources.append(
            RetrievedSource(
                document_id=chunk.document_id,
                document_title=chunk.document.title if chunk.document else "Unknown document",
                chunk_id=chunk.id,
                excerpt=chunk.content[:500],
                page_number=chunk.page_number,
                similarity=round(scored.score, 4),
            )
        )
    return sources


def has_sufficient_context(sources: List[RetrievedSource]) -> bool:
    return any(source.similarity >= MIN_RELEVANCE_SCORE for source in sources)
