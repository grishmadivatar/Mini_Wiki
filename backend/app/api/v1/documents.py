"""Document management endpoints: upload, list, retrieve, update, delete, summarize,
recommendations. Upload/update/delete are admin-only; viewing is permission-filtered."""
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.ai import document_loader
from app.ai.rag_pipeline import ingest_document
from app.core.config import settings
from app.core.dependencies import get_optional_current_user, require_admin, require_editor_or_admin
from app.database.connection import get_db, session_scope
from app.models.document import DocumentVisibility
from app.models.user import User, UserRole
from app.repositories import audit_repository, document_repository
from app.schemas.document import (
    DocumentListResponse,
    DocumentOut,
    DocumentUpdate,
    RecommendationItem,
    SummarizeResponse,
)
from app.services.document_service import InvalidFileError, create_document, delete_document, grant_permissions, save_uploaded_file
from app.services.recommendation_service import recommend_related_documents
from app.services.summarization_service import summarize_document

router = APIRouter(prefix="/documents", tags=["documents"])


def _run_ingestion_job(document_id: str) -> None:
    """Runs in a BackgroundTask: needs its own DB session since the request session
    will already be closed by the time this executes."""
    with session_scope() as db:
        document = document_repository.get_by_id(db, document_id)
        if document is not None:
            ingest_document(db, document)


def _require_access(db: Session, document, user: Optional[User]):
    if not document_repository.can_user_access(db, document, user):
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to view restricted documents",
                headers={"WWW-Authenticate": "Bearer"},
            )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this document")


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(...),
    description: Optional[str] = Form(None),
    category_id: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    visibility: DocumentVisibility = Form(DocumentVisibility.PUBLIC),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin),
):
    if current_user.role == UserRole.EDITOR and visibility != DocumentVisibility.PUBLIC:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Editors can only upload public documents",
        )
    try:
        stored_path, file_type, file_size = save_uploaded_file(file)
    except InvalidFileError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    tag_list = [t.strip() for t in tags.split(",")] if tags else []
    document = create_document(
        db,
        title=title,
        description=description,
        file_name=file.filename,
        file_path=stored_path,
        file_type=file_type,
        file_size=file_size,
        category_id=category_id,
        uploaded_by=current_user.id,
        tags=tag_list,
        visibility=visibility,
    )
    audit_repository.log(
        db, user_id=current_user.id, action="document.upload", resource_type="document", resource_id=document.id
    )
    # Automatically trigger the AI ingestion pipeline for the newly uploaded document.
    background_tasks.add_task(_run_ingestion_job, document.id)
    return DocumentOut.model_validate(document)


@router.get("", response_model=DocumentListResponse)
def list_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category_id: Optional[str] = None,
    q: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    items, total = document_repository.list_documents(
        db, user=current_user, category_id=category_id, q=q, from_date=from_date, to_date=to_date, page=page, page_size=page_size
    )
    return DocumentListResponse(
        items=[DocumentOut.model_validate(d) for d in items], total=total, page=page, page_size=page_size
    )


_MEDIA_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain; charset=utf-8",
    "md": "text/markdown; charset=utf-8",
    "html": "text/html; charset=utf-8",
    "htm": "text/html; charset=utf-8",
}


def _resolve_document_path(document) -> Optional[Path]:
    """Resolve the backing file path on disk without allowing directory traversal."""
    if not getattr(document, "file_path", None):
        return None
    if getattr(document, "source", "upload") == "directory":
        kb_root = settings.knowledge_base_path.resolve()
        candidate = (kb_root / document.file_path).resolve()
        if not candidate.is_relative_to(kb_root):
            return None
        return candidate
    candidate = Path(document.file_path)
    if not candidate.is_absolute():
        candidate = (Path.cwd() / candidate).resolve()
    else:
        candidate = candidate.resolve()
    return candidate


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    _require_access(db, document, current_user)

    out = DocumentOut.model_validate(document)
    resolved = _resolve_document_path(document)
    if resolved and resolved.is_file():
        ext = (document.file_type or resolved.suffix.lstrip(".")).lower()
        if not out.content_text:
            try:
                sections = document_loader.load_document(str(resolved), ext)
                out.content_text = document_loader.extract_full_text(sections)
            except Exception:
                pass
        if ext == "md":
            try:
                out.raw_content = resolved.read_text(encoding="utf-8", errors="replace")
            except OSError:
                pass
    return out


@router.get("/{document_id}/file")
def get_document_file(
    document_id: str,
    download: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    _require_access(db, document, current_user)

    resolved = _resolve_document_path(document)
    if not resolved or not resolved.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document source file not found")

    ext = (document.file_type or resolved.suffix.lstrip(".")).lower()
    media_type = _MEDIA_TYPES.get(ext, "application/octet-stream")
    disposition = "attachment" if download else "inline"
    safe_name = (document.file_name or resolved.name).replace('"', "_")
    return FileResponse(
        path=str(resolved),
        media_type=media_type,
        headers={"Content-Disposition": f'{disposition}; filename="{safe_name}"'},
    )


@router.put("/{document_id}", response_model=DocumentOut)
def update_document_endpoint(
    document_id: str,
    payload: DocumentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_editor_or_admin),
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    if current_user.role == UserRole.EDITOR:
        if document.visibility != DocumentVisibility.PUBLIC:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Editors can only edit public documents")
        if payload.visibility is not None or payload.permitted_user_ids is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admins can change document visibility or permissions",
            )

    document = document_repository.update(
        db,
        document,
        title=payload.title,
        description=payload.description,
        category_id=payload.category_id,
        visibility=payload.visibility,
    )
    if payload.tags is not None:
        document_repository.set_tags(db, document, payload.tags)
    if payload.permitted_user_ids is not None:
        grant_permissions(db, document, payload.permitted_user_ids)

    audit_repository.log(
        db, user_id=current_user.id, action="document.update", resource_type="document", resource_id=document.id
    )
    return DocumentOut.model_validate(document)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document_endpoint(
    document_id: str, db: Session = Depends(get_db), current_user: User = Depends(require_admin)
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    if document.source == "directory":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Remove the source file from the knowledge directory and refresh the index to remove it.",
        )
    audit_repository.log(
        db, user_id=current_user.id, action="document.delete", resource_type="document", resource_id=document.id
    )
    delete_document(db, document)


@router.post("/{document_id}/summarize", response_model=SummarizeResponse)
def summarize_document_endpoint(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    _require_access(db, document, current_user)
    return summarize_document(document)


@router.get("/{document_id}/recommendations", response_model=list[RecommendationItem])
def recommendations_endpoint(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    document = document_repository.get_by_id(db, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    _require_access(db, document, current_user)
    return recommend_related_documents(db, document=document, user=current_user)
