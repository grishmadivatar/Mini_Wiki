"""Chat / AI assistant business logic: conversation management + local QA orchestration."""
from typing import Optional

from sqlalchemy.orm import Session

from app.ai.rag_pipeline import answer_question
from app.models.chat_message import MessageRole
from app.models.user import User
from app.repositories import chat_repository


class ConversationNotFoundError(Exception):
    pass


class EmptyQuestionError(Exception):
    pass


def ask(db: Session, *, user: Optional[User], question: str, conversation_id: str | None) -> dict:
    clean_question = (question or "").strip()
    if not clean_question:
        raise EmptyQuestionError("Question cannot be empty")

    conversation = None
    if user is not None:
        if conversation_id and conversation_id != "public":
            conversation = chat_repository.get_conversation(db, conversation_id, user.id)
            if conversation is None:
                raise ConversationNotFoundError("Conversation not found")
        else:
            title = clean_question[:60] + ("..." if len(clean_question) > 60 else "")
            conversation = chat_repository.create_conversation(
                db, user_id=user.id, title=title or "New conversation"
            )
        chat_repository.add_message(db, conversation=conversation, role=MessageRole.USER, content=clean_question)

    result = answer_question(db, user, clean_question)
    sources_payload = [
        {
            "document_id": s.document_id,
            "document_title": s.document_title,
            "chunk_id": s.chunk_id,
            "excerpt": s.excerpt[:500],
            "page_number": s.page_number,
            "similarity": s.similarity,
        }
        for s in result.sources
    ]

    if conversation is not None:
        chat_repository.add_message(
            db,
            conversation=conversation,
            role=MessageRole.ASSISTANT,
            content=result.answer,
            sources=sources_payload,
            is_fallback=result.is_fallback,
        )

    return {
        "conversation_id": conversation.id if conversation is not None else "public",
        "answer": result.answer,
        "sources": sources_payload,
        "is_fallback": result.is_fallback,
        "has_sufficient_context": result.has_sufficient_context,
    }
