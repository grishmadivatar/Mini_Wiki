"""STEP 3: Text chunking using a configurable recursive character splitter."""
from dataclasses import dataclass
from typing import List, Optional, Tuple

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings


@dataclass
class Chunk:
    content: str
    page_number: Optional[int]
    chunk_index: int


def split_document(sections: List[Tuple[Optional[int], str]], chunk_size: Optional[int] = None, chunk_overlap: Optional[int] = None) -> List[Chunk]:
    """Split loaded document sections into overlapping chunks suitable for embedding.

    `sections` is a list of (page_number, text) as produced by document_loader.load_document.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size or settings.CHUNK_SIZE,
        chunk_overlap=chunk_overlap or settings.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: List[Chunk] = []
    index = 0
    for page_number, text in sections:
        if not text or not text.strip():
            continue
        for piece in splitter.split_text(text):
            if piece.strip():
                chunks.append(Chunk(content=piece.strip(), page_number=page_number, chunk_index=index))
                index += 1
    return chunks
