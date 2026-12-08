"""STEP 1/2: Document loading + text extraction for PDF, DOCX, TXT, and Markdown files.

Each loader returns a list of (page_number, text) tuples so downstream chunking can keep
track of which page/section a chunk came from when that information is available.
"""
from pathlib import Path
from typing import List, Tuple

import markdown as md_lib
from docx import Document as DocxDocument
from pypdf import PdfReader

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}


class DocumentLoadError(Exception):
    pass


def _load_pdf(path: Path) -> List[Tuple[int, str]]:
    reader = PdfReader(str(path))
    pages = []
    for i, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        if text.strip():
            pages.append((i, text))
    return pages


def _load_docx(path: Path) -> List[Tuple[int, str]]:
    doc = DocxDocument(str(path))
    text = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    return [(None, text)]


def _load_txt(path: Path) -> List[Tuple[int, str]]:
    text = path.read_text(encoding="utf-8", errors="ignore")
    return [(None, text)]


def _load_markdown(path: Path) -> List[Tuple[int, str]]:
    raw = path.read_text(encoding="utf-8", errors="ignore")
    # Convert to HTML then strip tags for plain-text indexing while keeping the raw
    # markdown available too; for RAG purposes we index the raw markdown text, which
    # preserves headings/structure useful for chunk boundaries.
    md_lib.markdown(raw)  # validates the markdown parses without raising
    return [(None, raw)]


_LOADERS = {
    ".pdf": _load_pdf,
    ".docx": _load_docx,
    ".txt": _load_txt,
    ".md": _load_markdown,
}


def load_document(file_path: str, file_type: str) -> List[Tuple[int, str]]:
    """Load a document and return a list of (page_number_or_None, text) sections."""
    ext = file_type.lower() if file_type.startswith(".") else f".{file_type.lower()}"
    if ext not in _LOADERS:
        raise DocumentLoadError(f"Unsupported file type: {ext}")
    path = Path(file_path)
    if not path.exists():
        raise DocumentLoadError(f"File not found: {file_path}")
    try:
        return _LOADERS[ext](path)
    except Exception as exc:  # pragma: no cover - defensive wrapper
        raise DocumentLoadError(f"Failed to parse {path.name}: {exc}") from exc


def extract_full_text(sections: List[Tuple[int, str]]) -> str:
    return "\n\n".join(text for _, text in sections if text)
