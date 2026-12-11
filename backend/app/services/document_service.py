"""Document management business logic: upload validation, storage, metadata, and deletion."""
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.document import Document, DocumentStatus, DocumentVisibility
from app.models.document_permission import DocumentPermission
from app.repositories import document_repository


class InvalidFileError(Exception):
    pass


def _validate_file(upload: UploadFile, size_bytes: int) -> str:
    suffix = Path(upload.filename or "").suffix.lower()
    if suffix not in settings.ALLOWED_EXTENSIONS:
        raise InvalidFileError(
            f"Unsupported file type '{suffix}'. Allowed types: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if size_bytes > max_bytes:
        raise InvalidFileError(f"File exceeds the maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB")
    return suffix


def save_uploaded_file(upload: UploadFile) -> tuple[str, str, int]:
    """Persist the uploaded file under UPLOAD_DIR with a collision-proof name.
    Returns (stored_path, file_extension, file_size_bytes)."""
    upload.file.seek(0, 2)
    size_bytes = upload.file.tell()
    upload.file.seek(0)

    suffix = _validate_file(upload, size_bytes)

    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4()}{suffix}"
    destination = upload_dir / stored_name
    with destination.open("wb") as buffer:
        shutil.copyfileobj(upload.file, buffer)
    return str(destination), suffix.lstrip("."), size_bytes


def create_document(
    db: Session,
    *,
    title: str,
    description: Optional[str],
    file_name: str,
    file_path: str,
    file_type: str,
    file_size: int,
    category_id: Optional[str],
    uploaded_by: str,
    tags: list[str],
    visibility: DocumentVisibility,
) -> Document:
    document = document_repository.create(
        db,
        title=title,
        description=description,
        file_name=file_name,
        file_path=file_path,
        file_type=file_type,
        file_size=file_size,
        category_id=category_id,
        uploaded_by=uploaded_by,
        visibility=visibility,
        status=DocumentStatus.UPLOADED,
    )
    document_repository.set_tags(db, document, tags)
    return document


def grant_permissions(db: Session, document: Document, user_ids: list[str]) -> None:
    db.query(DocumentPermission).filter(DocumentPermission.document_id == document.id).delete()
    for user_id in user_ids:
        db.add(DocumentPermission(document_id=document.id, user_id=user_id, can_view=True))
    db.commit()


def delete_document(db: Session, document: Document) -> None:
    file_path = Path(document.file_path)
    is_directory_doc = getattr(document, "source", "upload") == "directory"
    document_repository.delete(db, document)
    # Never delete or modify original files in the central knowledge directory.
    if not is_directory_doc and file_path.exists():
        file_path.unlink(missing_ok=True)
