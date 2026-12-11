"""STEP 1/2: Document loading, text extraction, and text normalization for PDF, DOCX, TXT, Markdown, and HTML files.

Each loader returns a list of (page_number, text) tuples so downstream chunking and search
can track which page/section a chunk came from when page information is available.
"""
import re
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from typing import List, Optional, Tuple

import markdown as md_lib
from docx import Document as DocxDocument
from pypdf import PdfReader

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".html", ".htm"}


class DocumentLoadError(Exception):
    pass


class _HTMLTextExtractor(HTMLParser):
    """Extracts readable text from HTML while ignoring scripts, styles, and hidden blocks."""

    _SKIP_TAGS = {"script", "style", "noscript", "svg", "template"}
    _BLOCK_TAGS = {
        "p", "div", "section", "article", "header", "footer", "main",
        "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr", "br", "hr",
        "blockquote", "pre", "table", "thead", "tbody",
    }

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._parts: list[str] = []

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in self._SKIP_TAGS:
            self._skip_depth += 1
        elif self._skip_depth == 0 and t in self._BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in self._SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
        elif self._skip_depth == 0 and t in self._BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data):
        if self._skip_depth == 0 and data:
            self._parts.append(data)

    def get_text(self) -> str:
        return "".join(self._parts)


def normalize_text(text: str) -> str:
    """Normalize Unicode, strip control characters, and tidy whitespace while preserving paragraphs."""
    if not text:
        return ""
    cleaned = unicodedata.normalize("NFKC", text)
    cleaned = cleaned.replace("\r\n", "\n").replace("\r", "\n")
    # Remove non-printable control chars except newline and tab
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", cleaned)
    # Collapse horizontal whitespace on each line
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.split("\n")]
    # Collapse runs of multiple blank lines into a single blank line
    out_lines: list[str] = []
    blank_count = 0
    for line in lines:
        if not line:
            blank_count += 1
            if blank_count <= 1 and out_lines:
                out_lines.append("")
        else:
            blank_count = 0
            out_lines.append(line)
    return "\n".join(out_lines).strip()


def _read_text_with_fallback(path: Path) -> str:
    for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="ignore")


def _load_pdf(path: Path) -> List[Tuple[Optional[int], str]]:
    reader = PdfReader(str(path))
    pages: List[Tuple[Optional[int], str]] = []
    for i, page in enumerate(reader.pages, start=1):
        text = normalize_text(page.extract_text() or "")
        if text:
            pages.append((i, text))
    return pages


def _load_docx(path: Path) -> List[Tuple[Optional[int], str]]:
    doc = DocxDocument(str(path))
    parts = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text and cell.text.strip()]
            if row_cells:
                parts.append(" | ".join(row_cells))
    text = normalize_text("\n".join(parts))
    return [(None, text)] if text else []


def _load_txt(path: Path) -> List[Tuple[Optional[int], str]]:
    text = normalize_text(_read_text_with_fallback(path))
    return [(None, text)] if text else []


def _load_markdown(path: Path) -> List[Tuple[Optional[int], str]]:
    raw = _read_text_with_fallback(path)
    rendered = md_lib.markdown(raw)
    parser = _HTMLTextExtractor()
    parser.feed(rendered)
    parser.close()
    text = normalize_text(parser.get_text())
    return [(None, text)] if text else []


def _load_html(path: Path) -> List[Tuple[Optional[int], str]]:
    raw = _read_text_with_fallback(path)
    parser = _HTMLTextExtractor()
    parser.feed(raw)
    parser.close()
    text = normalize_text(parser.get_text())
    return [(None, text)] if text else []


_LOADERS = {
    ".pdf": _load_pdf,
    ".docx": _load_docx,
    ".txt": _load_txt,
    ".md": _load_markdown,
    ".html": _load_html,
    ".htm": _load_html,
}


def load_document(file_path: str, file_type: str) -> List[Tuple[Optional[int], str]]:
    """Load a document and return a list of (page_number_or_None, normalized_text) sections."""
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


def extract_full_text(sections: List[Tuple[Optional[int], str]]) -> str:
    return "\n\n".join(text for _, text in sections if text)
