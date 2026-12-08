"""Chat / RAG schemas."""
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.chat_message import MessageRole


class SourceCitation(BaseModel):
    document_id: str
    document_title: str
    chunk_id: str
    excerpt: str
    page_number: Optional[int] = None
    similarity: float


class ChatAskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    conversation_id: Optional[str] = None


class ChatAskResponse(BaseModel):
    conversation_id: str
    answer: str
    sources: List[SourceCitation] = []
    is_fallback: bool
    has_sufficient_context: bool


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    role: MessageRole
    content: str
    sources: Optional[List[SourceCitation]] = None
    is_fallback: bool
    created_at: datetime


class ConversationCreateRequest(BaseModel):
    title: Optional[str] = None


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class ConversationDetailOut(ConversationOut):
    messages: List[ChatMessageOut] = []
