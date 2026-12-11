"""add directory index fields to documents

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-10 21:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "documents",
        sa.Column("source", sa.String(length=32), nullable=False, server_default="upload"),
    )
    op.add_column("documents", sa.Column("file_mtime", sa.Float(), nullable=True))
    op.add_column("documents", sa.Column("content_hash", sa.String(length=64), nullable=True))
    op.create_index(op.f("ix_documents_file_path"), "documents", ["file_path"], unique=False)
    op.create_index(op.f("ix_documents_source"), "documents", ["source"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_documents_source"), table_name="documents")
    op.drop_index(op.f("ix_documents_file_path"), table_name="documents")
    op.drop_column("documents", "content_hash")
    op.drop_column("documents", "file_mtime")
    op.drop_column("documents", "source")
