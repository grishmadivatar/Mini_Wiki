"""add requested_role and approval_status to users

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-10 23:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "requested_role",
            sa.Enum("ADMIN", "EDITOR", "VIEWER", name="userrole", native_enum=False),
            nullable=True,
        ),
    )
    op.add_column(
        "users",
        sa.Column("approval_status", sa.String(length=20), nullable=False, server_default="approved"),
    )


def downgrade() -> None:
    op.drop_column("users", "approval_status")
    op.drop_column("users", "requested_role")
