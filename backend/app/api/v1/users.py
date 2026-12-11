"""User management and current-user profile endpoints."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database.connection import get_db
from app.models.user import User
from app.repositories import audit_repository, user_repository
from app.schemas.user import UserDirectCreate, UserOut
from app.services.auth_service import EmailAlreadyRegisteredError, register_user

router = APIRouter(prefix="/users", tags=["users"])


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=255)


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserDirectCreate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    password = payload.password or secrets.token_urlsafe(12)
    try:
        user = register_user(
            db,
            email=payload.email,
            full_name=payload.full_name,
            password=password,
            role=payload.role,
        )
    except EmailAlreadyRegisteredError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    audit_repository.log(db, user_id=user.id, action="user.create", resource_type="user", resource_id=user.id)
    return UserOut.model_validate(user)


@router.get("/me", response_model=UserOut)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.put("/me", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    current_user.full_name = payload.full_name
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/{user_id}", response_model=UserOut)
def get_user_by_id(user_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    user = user_repository.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserOut.model_validate(user)
