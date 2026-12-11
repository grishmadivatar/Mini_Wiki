"""Directory scanner and incremental document indexer for the central knowledge_base folder."""
import hashlib
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai import document_loader, text_splitter, vector_store
from app.ai.embeddings import get_embedding_function
from app.core.config import settings
from app.models.category import Category
from app.models.document import Document, DocumentStatus, DocumentVisibility
from app.repositories import document_repository

logger = logging.getLogger("mini_wiki.indexer")

_ACRONYMS = {"hr", "it", "qa", "ai", "ml", "ui", "ux", "api", "sre", "ops"}


@dataclass
class IndexSyncStats:
    directory: str
    added: int = 0
    updated: int = 0
    deleted: int = 0
    unchanged: int = 0
    failed: int = 0
    skipped_unsupported: int = 0
    total_indexed: int = 0


def _format_category_name(raw: str) -> str:
    clean = raw.replace("_", " ").replace("-", " ").strip()
    if clean.lower() in _ACRONYMS:
        return clean.upper()
    return clean.title()


def _format_title(file_path: Path) -> str:
    stem = file_path.stem.replace("_", " ").replace("-", " ").strip()
    return stem.title() if stem else file_path.name


def _get_or_create_category(db: Session, name: str) -> Category:
    existing = db.scalar(select(Category).where(func.lower(Category.name) == name.lower()))
    if existing:
        return existing
    category = Category(name=name, description=f"Documents from {name} directory")
    db.add(category)
    db.flush()
    return category


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def scan_knowledge_directory(root_dir: Path) -> tuple[list[Path], int]:
    """Recursively discover supported files in root_dir without modifying originals.
    Returns (supported_files, skipped_unsupported_count)."""
    if not root_dir.exists():
        raise FileNotFoundError(f"Knowledge directory does not exist: {root_dir}")
    if not root_dir.is_dir():
        raise NotADirectoryError(f"Knowledge path is not a directory: {root_dir}")

    supported: list[Path] = []
    skipped = 0
    for item in sorted(root_dir.rglob("*")):
        if not item.is_file():
            continue
        # Ignore hidden files or directories (e.g. .git, .DS_Store)
        if any(part.startswith(".") for part in item.relative_to(root_dir).parts):
            continue
        if item.suffix.lower() in document_loader.SUPPORTED_EXTENSIONS:
            supported.append(item)
        else:
            skipped += 1
    return supported, skipped


def sync_knowledge_directory(db: Session, root_dir: Optional[Path] = None) -> IndexSyncStats:
    """Incrementally synchronize the central knowledge directory with the database index.

    - Detects newly added, modified (mtime/size/hash), and deleted files.
    - Avoids duplicate indexing when files are unchanged.
    - Handles empty/unreadable/unsupported files gracefully without crashing.
    - Never modifies or deletes original files on disk.
    """
    target_dir = (root_dir or settings.knowledge_base_path).resolve()
    stats = IndexSyncStats(directory=str(target_dir))

    files, skipped_unsupported = scan_knowledge_directory(target_dir)
    stats.skipped_unsupported = skipped_unsupported

    existing_docs = list(
        db.scalars(select(Document).where(Document.source == "directory")).all()
    )
    by_rel_path: dict[str, Document] = {doc.file_path: doc for doc in existing_docs}
    seen_paths: set[str] = set()

    embedder = get_embedding_function()

    for file_path in files:
        rel_path = file_path.relative_to(target_dir).as_posix()
        seen_paths.add(rel_path)

        try:
            stat = file_path.stat()
            mtime = float(stat.st_mtime)
            size = int(stat.st_size)
        except OSError as exc:
            logger.warning("Cannot stat directory file %s: %s", rel_path, exc)
            stats.failed += 1
            continue

        existing = by_rel_path.get(rel_path)
        try:
            content_hash = _file_sha256(file_path)
        except OSError as exc:
            logger.warning("Cannot read directory file %s: %s", rel_path, exc)
            stats.failed += 1
            continue

        if (
            existing
            and existing.file_mtime == mtime
            and existing.file_size == size
            and existing.content_hash == content_hash
            and existing.status == DocumentStatus.PROCESSED
        ):
            stats.unchanged += 1
            continue

        if existing and existing.content_hash == content_hash and existing.status == DocumentStatus.PROCESSED:
            existing.file_mtime = mtime
            db.commit()
            stats.unchanged += 1
            continue

        # Determine category from top-level folder and extra tags from nested subfolders
        rel_parts = file_path.relative_to(target_dir).parts
        category_id: Optional[str] = None
        tags: list[str] = []
        if len(rel_parts) > 1:
            cat_name = _format_category_name(rel_parts[0])
            category = _get_or_create_category(db, cat_name)
            category_id = category.id
            for sub in rel_parts[1:-1]:
                tags.append(sub.lower())
        tags.append(file_path.suffix.lstrip(".").lower())

        # Load and extract normalized text + page numbers
        try:
            sections = document_loader.load_document(str(file_path), file_path.suffix)
            full_text = document_loader.extract_full_text(sections)
            if not full_text.strip():
                raise ValueError("Document is empty or contains no extractable text")
            chunks = text_splitter.split_document(sections)
            if not chunks:
                raise ValueError("Document produced no searchable chunks")
            embeddings = embedder.embed_documents([c.content for c in chunks])
        except Exception as exc:
            logger.warning("Skipping/marking failed unreadable or empty file %s: %s", rel_path, exc)
            stats.failed += 1
            if existing is not None:
                existing.status = DocumentStatus.FAILED
                existing.processing_error = str(exc)
                existing.content_text = ""
                existing.file_mtime = mtime
                existing.file_size = size
                existing.content_hash = content_hash
                vector_store.delete_chunks_for_document(db, existing.id)
                db.commit()
            continue

        is_new = existing is None
        if is_new:
            doc = Document(
                title=_format_title(file_path),
                description=f"Indexed from knowledge directory ({rel_path})",
                file_name=file_path.name,
                file_path=rel_path,
                file_type=file_path.suffix.lstrip(".").lower(),
                file_size=size,
                content_text=full_text[:200000],
                status=DocumentStatus.PROCESSED,
                processing_error=None,
                visibility=DocumentVisibility.PUBLIC,
                source="directory",
                file_mtime=mtime,
                content_hash=content_hash,
                category_id=category_id,
                uploaded_by=None,
            )
            db.add(doc)
            db.flush()
        else:
            doc = existing
            doc.title = _format_title(file_path)
            doc.description = f"Indexed from knowledge directory ({rel_path})"
            doc.file_name = file_path.name
            doc.file_type = file_path.suffix.lstrip(".").lower()
            doc.file_size = size
            doc.content_text = full_text[:200000]
            doc.status = DocumentStatus.PROCESSED
            doc.processing_error = None
            doc.file_mtime = mtime
            doc.content_hash = content_hash
            doc.category_id = category_id

        document_repository.set_tags(db, doc, tags)
        vector_store.store_chunks(db, doc.id, list(zip(chunks, embeddings)))

        if is_new:
            stats.added += 1
        else:
            stats.updated += 1

    # Remove index entries for files deleted from the directory
    for rel_path, doc in by_rel_path.items():
        if rel_path not in seen_paths:
            db.delete(doc)
            stats.deleted += 1

    db.commit()
    stats.total_indexed = (
        db.scalar(select(func.count(Document.id)).where(Document.source == "directory", Document.status == DocumentStatus.PROCESSED))
        or 0
    )
    return stats
