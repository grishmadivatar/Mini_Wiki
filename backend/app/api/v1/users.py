"""Current-user profile endpoints."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.user import UserOut

router = APIRouter(prefix="/users", tags=["users"])


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=255)


@router.put("/me", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    current_user.full_name = payload.full_name
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
