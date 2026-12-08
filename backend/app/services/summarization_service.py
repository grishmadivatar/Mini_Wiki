"""Document summarization business logic."""
import re

from app.ai.llm_provider import generate_summary
from app.models.document import Document
from app.schemas.document import SummarizeResponse


def summarize_document(document: Document) -> SummarizeResponse:
    content = document.content_text or document.description or ""
    if not content.strip():
        return SummarizeResponse(
            document_id=document.id,
            summary="This document has no extracted text yet (it may still be processing).",
            is_fallback=True,
            key_points=[],
        )

    result = generate_summary(document.title, content)
    summary_match = re.search(r"SUMMARY:\s*(.*?)(?:\nKEY_POINTS:|$)", result.answer, re.DOTALL)
    summary_text = summary_match.group(1).strip() if summary_match else result.answer.strip()

    key_points = re.findall(r"^-\s*(.+)$", result.answer, re.MULTILINE)

    return SummarizeResponse(
        document_id=document.id, summary=summary_text, is_fallback=result.is_fallback, key_points=key_points
    )
