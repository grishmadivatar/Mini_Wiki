"""Category management endpoints."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database.connection import get_db
from app.repositories import category_repository
from app.schemas.category import CategoryCreate, CategoryOut, CategoryUpdate
from app.services.category_service import DuplicateCategoryError, create_category, update_category

router = APIRouter(prefix="/categories", tags=["categories"])


def _to_out(db: Session, category) -> CategoryOut:
    out = CategoryOut.model_validate(category)
    out.document_count = category_repository.document_count(db, category.id)
    out.article_count = category_repository.article_count(db, category.id)
    return out


@router.get("", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db), _=Depends(get_current_user)):
    categories = category_repository.list_all(db)
    return [_to_out(db, c) for c in categories]


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category_endpoint(payload: CategoryCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    try:
        category = create_category(db, name=payload.name, description=payload.description)
    except DuplicateCategoryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return _to_out(db, category)


@router.put("/{category_id}", response_model=CategoryOut)
def update_category_endpoint(
    category_id: str, payload: CategoryUpdate, db: Session = Depends(get_db), _=Depends(require_admin)
):
    category = category_repository.get_by_id(db, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    try:
        category = update_category(db, category, name=payload.name, description=payload.description)
    except DuplicateCategoryError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return _to_out(db, category)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category_endpoint(category_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    category = category_repository.get_by_id(db, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    category_repository.delete(db, category)
