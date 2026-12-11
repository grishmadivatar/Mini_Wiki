"""rag_pipeline.py: top-level orchestration for (a) ingesting a document (load -> split ->
embed -> store) and (b) answering a question end-to-end via the LangGraph workflow."""
from dataclasses import dataclass
from typing import Optional

from sqlalchemy.orm import Session

from app.ai import document_loader, text_splitter, vector_store
from app.ai.embeddings import get_embedding_function
from app.ai.workflows import run_rag_workflow
from app.models.document import Document, DocumentStatus
from app.models.user import User


class IngestionError(Exception):
    pass


def ingest_document(db: Session, document: Document) -> None:
    """Run the full ingestion pipeline for a newly uploaded document:
    load text -> chunk -> embed -> store in Postgres. Updates the document's status/content
    in place. Safe to re-run (replaces any existing chunks for the document)."""
    document.status = DocumentStatus.PROCESSING
    document.processing_error = None
    db.commit()

    try:
        sections = document_loader.load_document(document.file_path, document.file_type)
        full_text = document_loader.extract_full_text(sections)
        if not full_text.strip():
            raise IngestionError("No extractable text found in document")

        chunks = text_splitter.split_document(sections)
        if not chunks:
            raise IngestionError("Document produced no chunks to index")

        embedder = get_embedding_function()
        embeddings = embedder.embed_documents([c.content for c in chunks])

        vector_store.store_chunks(db, document.id, list(zip(chunks, embeddings)))

        document.content_text = full_text[:200000]  # cap stored raw text to a sane size
        document.status = DocumentStatus.PROCESSED
        document.processing_error = None
    except Exception as exc:
        document.status = DocumentStatus.FAILED
        document.processing_error = str(exc)
    finally:
        db.commit()


@dataclass
class RagAnswer:
    answer: str
    is_fallback: bool
    has_sufficient_context: bool
    sources: list


def answer_question(db: Session, user: Optional[User], question: str) -> RagAnswer:
    result = run_rag_workflow(db, user, question)
    return RagAnswer(
        answer=result["answer"],
        is_fallback=result["is_fallback"],
        has_sufficient_context=result["has_sufficient_context"],
        sources=result["sources"],
    )
