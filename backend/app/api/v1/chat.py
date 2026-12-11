"""AI chat assistant endpoints: ask questions over the knowledge base and manage conversation history."""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_optional_current_user
from app.database.connection import get_db
from app.models.user import User
from app.repositories import chat_repository
from app.schemas.chat import (
    ChatAskRequest,
    ChatAskResponse,
    ConversationCreateRequest,
    ConversationDetailOut,
    ConversationOut,
)
from app.services.chat_service import ConversationNotFoundError, EmptyQuestionError, ask

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/ask", response_model=ChatAskResponse)
def ask_endpoint(
    payload: ChatAskRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    try:
        result = ask(db, user=current_user, question=payload.question, conversation_id=payload.conversation_id)
    except EmptyQuestionError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except ConversationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return ChatAskResponse(**result)


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return chat_repository.list_conversations(db, current_user.id)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailOut)
def get_conversation(
    conversation_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    conversation = chat_repository.get_conversation(db, conversation_id, current_user.id)
    if not conversation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conversation


@router.post("/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreateRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    return chat_repository.create_conversation(db, user_id=current_user.id, title=payload.title or "New conversation")


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    conversation = chat_repository.get_conversation(db, conversation_id, current_user.id)
    if not conversation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    chat_repository.delete_conversation(db, conversation)
