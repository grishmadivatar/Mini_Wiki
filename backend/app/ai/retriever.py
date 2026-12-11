"""STEP 6: Unified document retrieval for the AI Assistant.

Reuses the existing Search engine (keyword + phrase + BM25/TF-IDF ranking over the
central knowledge directory and uploaded documents) as well as vector similarity search
when embeddings are available, returning ranked passages with page numbers.
"""
from dataclasses import dataclass
from typing import List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import vector_store
from app.ai.embeddings import get_embedding_function
from app.core.config import settings
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.user import User

MIN_RELEVANCE_SCORE = 0.05


@dataclass
class RetrievedSource:
    document_id: str
    document_title: str
    chunk_id: str
    excerpt: str
    page_number: int | None
    similarity: float
    category: str | None = None
    file_path: str | None = None


def retrieve(db: Session, question: str, user: Optional[User], top_k: int | None = None) -> List[RetrievedSource]:
    from app.services import search_service

    limit = top_k or settings.RETRIEVAL_TOP_K
    parsed_q = search_service._parse_query(question)
    lexical = search_service.keyword_search(db, user=user, q=question)

    sources: List[RetrievedSource] = []
    seen_doc_ids: set[str] = set()

    for item in lexical.results[:limit]:
        # Avoid weak single-word false positives on multi-word questions (e.g. matching only "policy")
        if len(parsed_q.terms) >= 3:
            coverage = len(item.matched_terms) / len(parsed_q.terms)
            if len(item.matched_terms) < 2 and coverage < 0.4:
                continue
        seen_doc_ids.add(item.document_id)
        doc_chunks = list(
            db.scalars(
                select(DocumentChunk)
                .where(DocumentChunk.document_id == item.document_id)
                .order_by(DocumentChunk.chunk_index)
            ).all()
        )
        chosen_chunk = None
        if doc_chunks:
            if item.page_number is not None:
                chosen_chunk = next((c for c in doc_chunks if c.page_number == item.page_number), None)
            if chosen_chunk is None:
                parsed = search_service._parse_query(question)
                best_hits = -1
                for c in doc_chunks:
                    low = c.content.lower()
                    hits = sum(1 for t in parsed.terms if t in low)
                    if hits > best_hits:
                        best_hits = hits
                        chosen_chunk = c
        if chosen_chunk is not None:
            passage = chosen_chunk.content[:900]
            chunk_id = chosen_chunk.id
            page_num = chosen_chunk.page_number if chosen_chunk.page_number is not None else item.page_number
        else:
            doc = db.get(Document, item.document_id)
            passage = (doc.content_text[:900] if doc and doc.content_text else item.excerpt) or item.excerpt
            chunk_id = f"{item.document_id}-content"
            page_num = item.page_number

        sources.append(
            RetrievedSource(
                document_id=item.document_id,
                document_title=item.title,
                chunk_id=chunk_id,
                excerpt=passage,
                page_number=page_num,
                similarity=round(item.score, 4),
                category=item.category,
                file_path=item.file_path,
            )
        )

    # Supplement with vector similarity hits if lexical returned fewer than limit
    if len(sources) < limit:
        embedder = get_embedding_function()
        query_embedding = embedder.embed_query(question)
        scored_chunks = vector_store.similarity_search(db, query_embedding, user, top_k=limit)
        for scored in scored_chunks:
            chunk = scored.chunk
            if scored.score < 0.35 or chunk.document_id in seen_doc_ids:
                continue
            if len(parsed_q.terms) >= 3:
                hay = f"{chunk.document.title if chunk.document else ''} {chunk.content}".lower()
                hits = sum(1 for t in parsed_q.terms if t in hay)
                if hits < 2 and (hits / len(parsed_q.terms)) < 0.4:
                    continue
            seen_doc_ids.add(chunk.document_id)
            sources.append(
                RetrievedSource(
                    document_id=chunk.document_id,
                    document_title=chunk.document.title if chunk.document else "Unknown document",
                    chunk_id=chunk.id,
                    excerpt=chunk.content[:900],
                    page_number=chunk.page_number,
                    similarity=round(scored.score, 4),
                    category=chunk.document.category.name if chunk.document and chunk.document.category else None,
                )
            )
            if len(sources) >= limit:
                break

    return sources


def has_sufficient_context(sources: List[RetrievedSource]) -> bool:
    return any(source.similarity >= MIN_RELEVANCE_SCORE for source in sources)
