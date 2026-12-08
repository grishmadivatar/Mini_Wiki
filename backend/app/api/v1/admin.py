"""Admin-only endpoints: dashboard analytics and user management."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_admin
from app.database.connection import get_db
from app.models.user import User
from app.repositories import audit_repository, user_repository
from app.schemas.admin import AdminDashboardStats
from app.schemas.user import UserAdminUpdate, UserOut
from app.services.admin_service import delete_user, get_dashboard_stats, update_user

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard", response_model=AdminDashboardStats)
def dashboard(db: Session = Depends(get_db), _=Depends(require_admin)):
    return get_dashboard_stats(db)


@router.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _=Depends(require_admin)):
    return user_repository.list_all(db)


@router.put("/users/{user_id}", response_model=UserOut)
def update_user_endpoint(
    user_id: str, payload: UserAdminUpdate, db: Session = Depends(get_db), current_admin: User = Depends(require_admin)
):
    user = user_repository.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user = update_user(db, user, role=payload.role, is_active=payload.is_active, full_name=payload.full_name)
    audit_repository.log(
        db, user_id=current_admin.id, action="user.admin_update", resource_type="user", resource_id=user.id
    )
    return user


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_endpoint(user_id: str, db: Session = Depends(get_db), current_admin: User = Depends(require_admin)):
    user = user_repository.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if user.id == current_admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot delete your own account")
    audit_repository.log(
        db, user_id=current_admin.id, action="user.delete", resource_type="user", resource_id=user.id
    )
    delete_user(db, user)
