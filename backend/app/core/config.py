"""Centralized application configuration loaded from environment variables / .env file."""
from functools import lru_cache
from pathlib import Path
from typing import List, Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    PROJECT_NAME: str = "Mini Wiki - AI-Powered Internal Knowledge Base Portal"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Security
    SECRET_KEY: str = "insecure-dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Database
    DATABASE_URL: str = "postgresql+psycopg://mini_wiki_user:mini_wiki_password@localhost:5432/mini_wiki"
    SYNC_DATABASE_URL: str = "postgresql+psycopg://mini_wiki_user:mini_wiki_password@localhost:5432/mini_wiki"
    # Whether the Postgres "vector" (pgvector) extension is installed/enabled on the target database.
    # True is the documented/intended deployment (see docker-compose.yml, which uses the pgvector/pgvector
    # image and runs database/init.sql). When False, embeddings are still persisted in Postgres (as a JSON
    # column) and similarity search falls back to an in-app cosine-similarity computation instead of using
    # pgvector's native operators/indexes - useful for environments where the extension cannot be installed.
    PGVECTOR_ENABLED: bool = True

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # File uploads & Central Knowledge Directory
    UPLOAD_DIR: str = "uploads"
    KNOWLEDGE_BASE_DIR: str = "../knowledge_base"
    AUTO_INDEX_KNOWLEDGE_BASE: bool = True
    MAX_UPLOAD_SIZE_MB: int = 25
    ALLOWED_EXTENSIONS: List[str] = [".pdf", ".docx", ".txt", ".md", ".html", ".htm"]

    # LLM provider
    LLM_PROVIDER: Literal["none", "openai", "ollama"] = "none"
    LLM_API_KEY: str = ""
    LLM_API_BASE: str = "https://api.openai.com/v1"
    LLM_MODEL: str = "gpt-4o-mini"

    # Ollama
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.1"

    # Embeddings
    EMBEDDING_PROVIDER: Literal["local", "openai"] = "local"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    EMBEDDING_DIMENSIONS: int = 384

    # RAG tuning
    CHUNK_SIZE: int = 1000
    CHUNK_OVERLAP: int = 150
    RETRIEVAL_TOP_K: int = 5

    @property
    def knowledge_base_path(self) -> Path:
        raw = Path(self.KNOWLEDGE_BASE_DIR)
        if raw.is_absolute():
            return raw
        return (BACKEND_ROOT / raw).resolve()

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def llm_configured(self) -> bool:
        """Whether a real LLM backend is configured (vs. the retrieval-only fallback)."""
        if self.LLM_PROVIDER == "openai":
            return bool(self.LLM_API_KEY)
        if self.LLM_PROVIDER == "ollama":
            return bool(self.OLLAMA_BASE_URL)
        return False


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
