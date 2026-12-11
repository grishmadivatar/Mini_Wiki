"""Authentication endpoints: register, login, current-user profile."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_optional_current_user
from app.core.security import create_access_token
from app.database.connection import get_db
from app.models.user import User, UserRole
from app.repositories import audit_repository
from app.schemas.auth import LoginRequest, Token
from app.schemas.user import UserCreate, UserOut
from app.services.auth_service import EmailAlreadyRegisteredError, authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    requested_role: Optional[UserRole] = None
    approval_status = "approved"
    assigned_role = payload.role

    # Admin privileges cannot be self-granted during public registration:
    # an authorized Admin token is required, otherwise the account stays VIEWER
    # with requested_role=ADMIN pending Admin approval.
    if payload.role == UserRole.ADMIN:
        if current_user is not None and current_user.role == UserRole.ADMIN:
            assigned_role = UserRole.ADMIN
        else:
            assigned_role = UserRole.VIEWER
            requested_role = UserRole.ADMIN
            approval_status = "pending"

    try:
        user = register_user(
            db,
            email=payload.email,
            full_name=payload.full_name,
            password=payload.password,
            role=assigned_role,
            requested_role=requested_role,
            approval_status=approval_status,
        )
    except EmailAlreadyRegisteredError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    audit_repository.log(
        db,
        user_id=user.id,
        action="user.register",
        resource_type="user",
        resource_id=user.id,
        details={
            "assigned_role": user.role.value,
            "requested_role": user.requested_role.value if user.requested_role else None,
            "approval_status": user.approval_status,
        },
    )
    token = create_access_token(subject=user.id, extra_claims={"role": user.role.value, "email": user.email})
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = authenticate_user(db, email=payload.email, password=payload.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if payload.role is not None and payload.role != user.role:
        audit_repository.log(
            db,
            user_id=user.id,
            action="user.login_role_mismatch",
            resource_type="user",
            resource_id=user.id,
            details={"requested_role": payload.role.value, "actual_role": user.role.value},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Role mismatch: this account has '{user.role.value.upper()}' role, "
                f"not '{payload.role.value.upper()}'."
            ),
        )

    audit_repository.log(db, user_id=user.id, action="user.login", resource_type="user", resource_id=user.id)
    token = create_access_token(subject=user.id, extra_claims={"role": user.role.value, "email": user.email})
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def read_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
