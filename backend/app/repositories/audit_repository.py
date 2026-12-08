"""Data-access helpers for AuditLog records."""
from typing import Optional

from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog


def log(
    db: Session,
    *,
    user_id: Optional[str],
    action: str,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[dict] = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id, action=action, resource_type=resource_type, resource_id=resource_id, details=details
    )
    db.add(entry)
    db.commit()
    return entry
