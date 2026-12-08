"""Data-access helpers for chat Conversations and ChatMessages."""
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.chat_message import ChatMessage, MessageRole
from app.models.conversation import Conversation


def create_conversation(db: Session, *, user_id: str, title: str = "New conversation") -> Conversation:
    conversation = Conversation(user_id=user_id, title=title)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return conversation


def get_conversation(db: Session, conversation_id: str, user_id: str) -> Optional[Conversation]:
    return db.scalar(
        select(Conversation)
        .options(joinedload(Conversation.messages))
        .where(Conversation.id == conversation_id, Conversation.user_id == user_id)
    )


def list_conversations(db: Session, user_id: str) -> list[Conversation]:
    return list(
        db.scalars(
            select(Conversation).where(Conversation.user_id == user_id).order_by(Conversation.updated_at.desc())
        ).unique()
    )


def delete_conversation(db: Session, conversation: Conversation) -> None:
    db.delete(conversation)
    db.commit()


def add_message(
    db: Session,
    *,
    conversation: Conversation,
    role: MessageRole,
    content: str,
    sources: Optional[list[dict]] = None,
    is_fallback: bool = False,
) -> ChatMessage:
    message = ChatMessage(
        conversation_id=conversation.id, role=role, content=content, sources=sources, is_fallback=is_fallback
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message
