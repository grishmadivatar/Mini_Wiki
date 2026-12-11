"""FastAPI application entrypoint."""
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1 import api_router
from app.core.config import settings
from app.database.base import Base
from app.database.connection import engine, session_scope
import app.models  # noqa: F401
from app.services.knowledge_indexer import sync_knowledge_directory

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mini_wiki")

if settings.DATABASE_URL.startswith("sqlite"):
    Base.metadata.create_all(bind=engine)
    if settings.DATABASE_URL != "sqlite:///:memory:":
        from sqlalchemy import text

        with engine.begin() as conn:
            cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()}
            if "requested_role" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN requested_role VARCHAR(6)"))
            if "approval_status" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN approval_status VARCHAR(20) NOT NULL DEFAULT 'approved'"))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if (
        settings.AUTO_INDEX_KNOWLEDGE_BASE
        and settings.DATABASE_URL != "sqlite:///:memory:"
        and settings.knowledge_base_path.exists()
    ):
        try:
            with session_scope() as db:
                stats = sync_knowledge_directory(db)
                logger.info(
                    "Knowledge directory indexed (%s): added=%d updated=%d deleted=%d unchanged=%d failed=%d",
                    stats.directory,
                    stats.added,
                    stats.updated,
                    stats.deleted,
                    stats.unchanged,
                    stats.failed,
                )
        except Exception as exc:
            logger.warning("Startup knowledge directory indexing skipped: %s", exc)
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        "AI-powered internal knowledge base portal with directory-based document retrieval, "
        "wiki articles, search, and role-based governance."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content={"detail": exc.errors()})


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=exc.headers)


@app.exception_handler(SQLAlchemyError)
async def db_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("Database error while handling %s %s", request.method, request.url)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content={"detail": "A database error occurred"}
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error while handling %s %s", request.method, request.url)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content={"detail": "An unexpected error occurred"}
    )


@app.get("/health", tags=["health"])
def health_check():
    return {
        "status": "ok",
        "environment": settings.ENVIRONMENT,
        "llm_configured": settings.llm_configured,
        "knowledge_base_dir": str(settings.knowledge_base_path),
    }


app.include_router(api_router, prefix=settings.API_V1_PREFIX)
if settings.API_V1_PREFIX != "/api":
    app.include_router(api_router, prefix="/api", include_in_schema=False)
