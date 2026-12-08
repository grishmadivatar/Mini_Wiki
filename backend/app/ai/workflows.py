"""LangGraph-based multi-step RAG workflow: retrieval -> conditional answer generation /
insufficient-context handling -> source validation. This is intentionally the one place
LangGraph is used, since it is the one part of the pipeline with real branching logic."""
from typing import Optional, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from app.ai import llm_provider, retriever
from app.ai.retriever import RetrievedSource
from app.models.user import User


class RagState(TypedDict):
    db: Session
    user: User
    question: str
    sources: list[RetrievedSource]
    has_sufficient_context: bool
    answer: str
    is_fallback: bool


def _retrieve_node(state: RagState) -> RagState:
    sources = retriever.retrieve(state["db"], state["question"], state["user"])
    state["sources"] = sources
    state["has_sufficient_context"] = retriever.has_sufficient_context(sources)
    return state


def _generate_node(state: RagState) -> RagState:
    excerpts = [s.excerpt for s in state["sources"]]
    result = llm_provider.generate_rag_answer(state["question"], excerpts)
    state["answer"] = result.answer
    state["is_fallback"] = result.is_fallback
    return state


def _insufficient_context_node(state: RagState) -> RagState:
    state["answer"] = (
        "The knowledge base does not contain enough information to answer this question confidently."
    )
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


def run_rag_workflow(db: Session, user: User, question: str) -> RagState:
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
