"""Aggregates all /api/v1 (and /api) routers."""
from fastapi import APIRouter

from app.api.v1 import admin, articles, auth, categories, chat, documents, editor, search, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(articles.router)
api_router.include_router(documents.router)
api_router.include_router(categories.router)
api_router.include_router(search.router)
api_router.include_router(chat.router)
api_router.include_router(editor.router)
api_router.include_router(admin.router)
