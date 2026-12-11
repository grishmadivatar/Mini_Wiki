"""STEP 4: Embedding generation.

Supports two configurable providers:
  - "local": sentence-transformers (all-MiniLM-L6-v2 by default), fully offline, no API key.
    If sentence-transformers / torch are not installed in the current environment, falls back
    to a deterministic hashed bag-of-words embedder so the pipeline keeps working end-to-end
    (semantic quality is lower, but nothing silently breaks and nothing is "faked").
  - "openai": any OpenAI-compatible embeddings endpoint (uses LLM_API_BASE + LLM_API_KEY).
"""
import hashlib
import math
import re
from functools import lru_cache
from typing import List, Protocol

import httpx

from app.core.config import settings


class EmbeddingFunction(Protocol):
    def embed_documents(self, texts: List[str]) -> List[List[float]]: ...
    def embed_query(self, text: str) -> List[float]: ...


class SentenceTransformerEmbeddings:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer  # lazy import

        self._model = SentenceTransformer(model_name, local_files_only=True)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._model.encode(list(texts), convert_to_numpy=True, normalize_embeddings=True).tolist()

    def embed_query(self, text: str) -> List[float]:
        return self._model.encode([text], convert_to_numpy=True, normalize_embeddings=True)[0].tolist()


class HashedBagOfWordsEmbeddings:
    """Dependency-free deterministic embedding: hashes tokens into a fixed-size vector and
    L2-normalizes it. Used only when sentence-transformers is unavailable in this environment."""

    def __init__(self, dimensions: int):
        self.dimensions = dimensions

    def _embed_one(self, text: str) -> List[float]:
        vector = [0.0] * self.dimensions
        tokens = re.findall(r"[A-Za-z0-9_]+", text.lower())
        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            index = int.from_bytes(digest[:4], "big") % self.dimensions
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            vector[index] += sign
        norm = math.sqrt(sum(v * v for v in vector)) or 1.0
        return [v / norm for v in vector]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._embed_one(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._embed_one(text)


class OpenAICompatibleEmbeddings:
    def __init__(self, api_base: str, api_key: str, model: str):
        self.api_base = api_base.rstrip("/")
        self.api_key = api_key
        self.model = model

    def _call(self, inputs: List[str]) -> List[List[float]]:
        response = httpx.post(
            f"{self.api_base}/embeddings",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"model": self.model, "input": inputs},
            timeout=60.0,
        )
        response.raise_for_status()
        data = response.json()["data"]
        return [item["embedding"] for item in data]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._call(texts)

    def embed_query(self, text: str) -> List[float]:
        return self._call([text])[0]


@lru_cache
def get_embedding_function() -> EmbeddingFunction:
    if settings.EMBEDDING_PROVIDER == "openai":
        if not settings.LLM_API_KEY:
            raise RuntimeError("EMBEDDING_PROVIDER=openai requires LLM_API_KEY to be configured")
        return OpenAICompatibleEmbeddings(settings.LLM_API_BASE, settings.LLM_API_KEY, settings.EMBEDDING_MODEL)

    try:
        return SentenceTransformerEmbeddings(settings.EMBEDDING_MODEL)
    except Exception:
        # Use the deterministic fallback if optional dependencies or a cached model are unavailable.
        return HashedBagOfWordsEmbeddings(settings.EMBEDDING_DIMENSIONS)
