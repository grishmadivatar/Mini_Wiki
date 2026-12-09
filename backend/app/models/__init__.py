"""Import all ORM models here so Alembic autogenerate and Base.metadata.create_all
can discover every table."""
from app.models.article import Article, ArticleStatus
from app.models.article_tag import ArticleTag
from app.models.article_version import ArticleVersion
from app.models.audit_log import AuditLog
from app.models.category import Category
from app.models.chat_message import ChatMessage, MessageRole
from app.models.conversation import Conversation
from app.models.document import Document, DocumentStatus, DocumentVisibility
from app.models.document_chunk import DocumentChunk
from app.models.document_permission import DocumentPermission
from app.models.document_tag import DocumentTag
from app.models.user import User, UserRole

__all__ = [
    "Article",
    "ArticleStatus",
    "ArticleTag",
    "ArticleVersion",
    "AuditLog",
    "Category",
    "ChatMessage",
    "MessageRole",
    "Conversation",
    "Document",
    "DocumentStatus",
    "DocumentVisibility",
    "DocumentChunk",
    "DocumentPermission",
    "DocumentTag",
    "User",
    "UserRole",
]
