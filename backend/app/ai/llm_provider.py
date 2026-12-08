"""STEP 7: LLM response generation.

Supports a configurable OpenAI-compatible provider and an optional local Ollama provider.
If no LLM provider is configured (LLM_PROVIDER=none, the default), `generate_answer` returns
`is_fallback=True` and the caller is expected to use the retrieval-only fallback response
instead of pretending an LLM produced the answer.
"""
from dataclasses import dataclass

import httpx

from app.core.config import settings
from app.ai.prompts import RAG_SYSTEM_PROMPT, RAG_USER_PROMPT_TEMPLATE, build_context_block


@dataclass
class LLMResult:
    answer: str
    is_fallback: bool


def _call_openai_compatible(system_prompt: str, user_prompt: str) -> str:
    response = httpx.post(
        f"{settings.LLM_API_BASE.rstrip('/')}/chat/completions",
        headers={"Authorization": f"Bearer {settings.LLM_API_KEY}"},
        json={
            "model": settings.LLM_MODEL,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.2,
        },
        timeout=60.0,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"].strip()


def _call_ollama(system_prompt: str, user_prompt: str) -> str:
    response = httpx.post(
        f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat",
        json={
            "model": settings.OLLAMA_MODEL,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "stream": False,
        },
        timeout=120.0,
    )
    response.raise_for_status()
    return response.json()["message"]["content"].strip()


def generate_rag_answer(question: str, context_excerpts: list[str]) -> LLMResult:
    """Generate an answer to `question` grounded in `context_excerpts`.

    Returns is_fallback=True (with a retrieval-only response) whenever no LLM provider is
    configured or the configured provider is unreachable, so the caller never has to guess
    whether a response was actually LLM-generated.
    """
    if not context_excerpts:
        return LLMResult(
            answer="The knowledge base does not contain enough information to answer this question.",
            is_fallback=not settings.llm_configured,
        )

    if not settings.llm_configured:
        return LLMResult(answer=_retrieval_only_answer(context_excerpts), is_fallback=True)

    user_prompt = RAG_USER_PROMPT_TEMPLATE.format(context=build_context_block(context_excerpts), question=question)
    try:
        if settings.LLM_PROVIDER == "openai":
            answer = _call_openai_compatible(RAG_SYSTEM_PROMPT, user_prompt)
        elif settings.LLM_PROVIDER == "ollama":
            answer = _call_ollama(RAG_SYSTEM_PROMPT, user_prompt)
        else:
            return LLMResult(answer=_retrieval_only_answer(context_excerpts), is_fallback=True)
        return LLMResult(answer=answer, is_fallback=False)
    except Exception:
        # LLM unreachable/misconfigured at request time: be honest about the fallback.
        return LLMResult(answer=_retrieval_only_answer(context_excerpts), is_fallback=True)


def _retrieval_only_answer(context_excerpts: list[str]) -> str:
    joined = "\n\n".join(f"- {excerpt.strip()}" for excerpt in context_excerpts)
    return (
        "No LLM provider is configured, so here are the most relevant excerpts retrieved from the "
        "knowledge base instead of an AI-generated answer:\n\n" + joined
    )


def generate_summary(title: str, content: str) -> LLMResult:
    from app.ai.prompts import SUMMARIZATION_SYSTEM_PROMPT, SUMMARIZATION_USER_PROMPT_TEMPLATE

    truncated_content = content[:12000]  # keep prompt within a reasonable size for long documents
    if not settings.llm_configured:
        snippet = " ".join(truncated_content.split())[:600]
        return LLMResult(
            answer=f"SUMMARY: Summarization requires a configured LLM provider. Here is an excerpt instead: {snippet}...\nKEY_POINTS:\n- No LLM configured; showing a raw excerpt only.",
            is_fallback=True,
        )

    user_prompt = SUMMARIZATION_USER_PROMPT_TEMPLATE.format(title=title, content=truncated_content)
    try:
        if settings.LLM_PROVIDER == "openai":
            answer = _call_openai_compatible(SUMMARIZATION_SYSTEM_PROMPT, user_prompt)
        elif settings.LLM_PROVIDER == "ollama":
            answer = _call_ollama(SUMMARIZATION_SYSTEM_PROMPT, user_prompt)
        else:
            raise RuntimeError("no provider")
        return LLMResult(answer=answer, is_fallback=False)
    except Exception:
        snippet = " ".join(truncated_content.split())[:600]
        return LLMResult(
            answer=f"SUMMARY: The configured LLM is unavailable. Here is an excerpt instead: {snippet}...\nKEY_POINTS:\n- LLM unavailable; showing a raw excerpt only.",
            is_fallback=True,
        )
