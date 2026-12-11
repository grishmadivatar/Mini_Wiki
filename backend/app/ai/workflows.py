"""LangGraph-based multi-step RAG / local QA workflow:
retrieval -> conditional answer generation (LLM or local extractive QA) -> source validation.
"""
from typing import Optional, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.ai import llm_provider, retriever
from app.ai.retriever import RetrievedSource
from app.core.config import settings
from app.models.user import User

NO_INFO_ANSWER = "I could not find relevant information in the available knowledge documents. Please try another question."


class RagState(TypedDict):
    db: Session
    user: Optional[User]
    question: str
    sources: list[RetrievedSource]
    has_sufficient_context: bool
    answer: str
    is_fallback: bool


def _build_local_extractive_answer(question: str, sources: list[RetrievedSource]) -> str:
    from app.services import search_service

    parsed = search_service._parse_query(question)
    sections: list[str] = []

    for idx, src in enumerate(sources[:3], start=1):
        sentences = search_service._extract_relevant_sentences(src.excerpt, parsed, max_sentences=3)
        body = " ".join(sentences).strip() if sentences else src.excerpt.strip()
        if not body:
            continue
        meta_parts: list[str] = []
        if src.category:
            meta_parts.append(src.category)
        if src.page_number is not None:
            meta_parts.append(f"Page {src.page_number}")
        meta = f" ({', '.join(meta_parts)})" if meta_parts else ""
        sections.append(f"{idx}. {src.document_title}{meta}\n{body}")

    if not sections:
        return NO_INFO_ANSWER

    return "Based on the knowledge base documents:\n\n" + "\n\n".join(sections)


def _retrieve_node(state: RagState) -> RagState:
    sources = retriever.retrieve(state["db"], state["question"], state["user"])
    state["sources"] = sources
    state["has_sufficient_context"] = retriever.has_sufficient_context(sources)
    return state


def _generate_node(state: RagState) -> RagState:
    if not settings.llm_configured:
        state["answer"] = _build_local_extractive_answer(state["question"], state["sources"])
        state["is_fallback"] = True
        return state

    excerpts = [s.excerpt for s in state["sources"]]
    result = llm_provider.generate_rag_answer(state["question"], excerpts)
    state["answer"] = (
        _build_local_extractive_answer(state["question"], state["sources"])
        if result.is_fallback
        else result.answer
    )
    state["is_fallback"] = result.is_fallback
    return state


def _insufficient_context_node(state: RagState) -> RagState:
    state["answer"] = NO_INFO_ANSWER
    state["is_fallback"] = True
    state["sources"] = []
    return state


def _validate_sources_node(state: RagState) -> RagState:
    # Never surface a citation we aren't actually grounding the answer on.
    state["sources"] = [s for s in state["sources"] if s.similarity > 0]
    return state


def _route_after_retrieve(state: RagState) -> str:
    return "generate" if state["has_sufficient_context"] else "insufficient_context"


def _build_workflow():
    graph = StateGraph(RagState)
    graph.add_node("retrieve", _retrieve_node)
    graph.add_node("generate", _generate_node)
    graph.add_node("insufficient_context", _insufficient_context_node)
    graph.add_node("validate_sources", _validate_sources_node)

    graph.set_entry_point("retrieve")
    graph.add_conditional_edges(
        "retrieve", _route_after_retrieve, {"generate": "generate", "insufficient_context": "insufficient_context"}
    )
    graph.add_edge("generate", "validate_sources")
    graph.add_edge("insufficient_context", "validate_sources")
    graph.add_edge("validate_sources", END)
    return graph.compile()


_compiled_workflow = None


def _get_workflow():
    global _compiled_workflow
    if _compiled_workflow is None:
        _compiled_workflow = _build_workflow()
    return _compiled_workflow


def run_rag_workflow(db: Session, user: Optional[User], question: str) -> RagState:
    workflow = _get_workflow()
    initial_state: RagState = {
        "db": db,
        "user": user,
        "question": question,
        "sources": [],
        "has_sufficient_context": False,
        "answer": "",
        "is_fallback": False,
    }
    return workflow.invoke(initial_state)
