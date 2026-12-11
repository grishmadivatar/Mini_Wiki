"""Local keyword, phrase, relevance-ranked search and extractive answer generation."""
import math
import re
from dataclasses import dataclass
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.ai import retriever
from app.ai.retriever import MIN_RELEVANCE_SCORE
from app.ai.document_loader import normalize_text
from app.models.document import Document, DocumentStatus
from app.models.document_chunk import DocumentChunk
from app.models.user import User
from app.repositories.document_repository import visibility_filter
from app.schemas.search import SearchResponse, SearchResultItem

NO_RESULTS_MESSAGE = "No relevant information found in the knowledge directory."

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
    "how", "in", "is", "it", "of", "on", "or", "that", "the", "this",
    "to", "was", "what", "when", "where", "which", "who", "why", "with",
}


@dataclass
class _ParsedQuery:
    raw: str
    phrases: list[str]
    terms: list[str]


def _parse_query(raw_query: str) -> _ParsedQuery:
    cleaned = normalize_text(raw_query)
    quoted = [m.strip() for m in re.findall(r'"([^"]+)"', cleaned) if m.strip()]
    remainder = re.sub(r'"[^"]+"', " ", cleaned)
    raw_tokens = re.findall(r"[A-Za-z0-9_.-]+", remainder.lower())
    meaningful = [t for t in raw_tokens if len(t) >= 2 and t not in _STOPWORDS]
    if not meaningful:
        meaningful = [t for t in raw_tokens if len(t) >= 1]

    # Deduplicate while preserving order
    terms = list(dict.fromkeys(meaningful))
    phrases = [p.lower() for p in quoted]
    # Also reward exact multi-word phrase match when user types 2+ unquoted words
    if not phrases and len(raw_tokens) >= 2:
        phrases.append(" ".join(raw_tokens))
    return _ParsedQuery(raw=cleaned, phrases=phrases, terms=terms)


def _collapse_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _count_phrase_hits(haystack_lower: str, phrase: str) -> int:
    if not phrase or not haystack_lower:
        return 0
    return len(re.findall(re.escape(phrase), haystack_lower))


def _tokenize_lower(text: str) -> list[str]:
    return re.findall(r"[A-Za-z0-9_.-]+", (text or "").lower())


def _build_best_excerpt(text: str, parsed: _ParsedQuery, window: int = 280) -> str:
    clean = normalize_text(text)
    if not clean:
        return ""
    lower = clean.lower()

    match_pos = -1
    for phrase in parsed.phrases:
        idx = _collapse_ws(lower).find(phrase)
        if idx != -1:
            # Find first word of phrase in original text
            first_word = phrase.split()[0]
            pos = lower.find(first_word)
            if pos != -1:
                match_pos = pos
                break

    if match_pos == -1:
        for term in parsed.terms:
            m = re.search(rf"\b{re.escape(term)}", lower)
            if m:
                match_pos = m.start()
                break

    if match_pos == -1:
        snippet = clean[:window]
        return snippet + ("..." if len(clean) > window else "")

    start = max(0, match_pos - window // 3)
    end = min(len(clean), start + window)
    if start > 0:
        space = clean.rfind(" ", 0, start + 15)
        if space > 0:
            start = space + 1
    if end < len(clean):
        space = clean.find(" ", end - 15)
        if space != -1 and space - start <= window + 40:
            end = space

    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(clean) else ""
    return f"{prefix}{clean[start:end].strip()}{suffix}"


def _extract_relevant_sentences(text: str, parsed: _ParsedQuery, max_sentences: int = 2) -> list[str]:
    clean = _collapse_ws(text)
    if not clean:
        return []
    sentences = re.split(r"(?<=[.!?])\s+", clean)
    scored: list[tuple[float, str]] = []
    for sent in sentences:
        if len(sent) < 12:
            continue
        low = sent.lower()
        score = 0.0
        for p in parsed.phrases:
            if p in low:
                score += 5.0
        for t in parsed.terms:
            if re.search(rf"\b{re.escape(t)}\b", low):
                score += 2.0
            elif t in low:
                score += 1.0
        if score > 0:
            scored.append((score, sent))
    scored.sort(key=lambda item: item[0], reverse=True)
    return [s for _, s in scored[:max_sentences]]


def _synthesize_grounded_answer(results: list[SearchResultItem], parsed: _ParsedQuery) -> str:
    if not results:
        return NO_RESULTS_MESSAGE

    parts: list[str] = []
    for item in results[:3]:
        sentences = _extract_relevant_sentences(item.excerpt, parsed, max_sentences=2)
        snippet = " ".join(sentences) if sentences else item.excerpt
        loc = f"Page {item.page_number}" if item.page_number else (item.category or "Knowledge Directory")
        parts.append(f"From {item.title} ({loc}): {snippet}")
    return "\n\n".join(parts)


def _filter_by_category(docs: list[Document], category_id: Optional[str], category_name: Optional[str]) -> list[Document]:
    if not category_id and not category_name:
        return docs
    cat_filter = (category_id or category_name or "").strip()
    return [
        d
        for d in docs
        if d.category_id == cat_filter
        or (d.category and d.category.name.lower() == cat_filter.lower())
    ]


def keyword_search(
    db: Session,
    *,
    user: Optional[User],
    q: str,
    category_id: Optional[str] = None,
    category: Optional[str] = None,
    tags: Optional[list[str]] = None,
) -> SearchResponse:
    parsed = _parse_query(q)
    if not parsed.terms and not parsed.phrases:
        return SearchResponse(query=q, mode="keyword", total=0, has_results=False, answer=NO_RESULTS_MESSAGE, results=[])

    stmt = (
        select(Document)
        .options(
            joinedload(Document.category),
            joinedload(Document.tags),
            joinedload(Document.chunks),
        )
        .where(Document.status != DocumentStatus.FAILED)
    )
    stmt = visibility_filter(stmt, user)
    docs = list(db.scalars(stmt).unique().all())
    docs = _filter_by_category(docs, category_id, category)

    if tags:
        wanted = {t.strip().lower() for t in tags if t.strip()}
        if wanted:
            docs = [d for d in docs if wanted.intersection({dt.tag.lower() for dt in d.tags})]

    if not docs:
        return SearchResponse(query=q, mode="keyword", total=0, has_results=False, answer=NO_RESULTS_MESSAGE, results=[])

    # Compute document frequency for IDF weighting
    num_docs = len(docs)
    df: dict[str, int] = {t: 0 for t in parsed.terms}
    doc_blobs: dict[str, str] = {}
    for doc in docs:
        blob = " ".join(
            [
                doc.title or "",
                doc.file_name or "",
                doc.category.name if doc.category else "",
                " ".join(t.tag for t in doc.tags),
                doc.content_text or "",
            ]
        ).lower()
        doc_blobs[doc.id] = blob
        for t in parsed.terms:
            if t in blob:
                df[t] += 1

    idf: dict[str, float] = {
        t: math.log(1.0 + (num_docs - df[t] + 0.5) / (df[t] + 0.5))
        for t in parsed.terms
    }

    scored_items: list[tuple[float, SearchResultItem]] = []

    for doc in docs:
        title_norm = _collapse_ws(f"{doc.title} {doc.file_name}").lower()
        meta_norm = _collapse_ws(
            f"{doc.category.name if doc.category else ''} {' '.join(t.tag for t in doc.tags)}"
        ).lower()

        chunks: list[DocumentChunk] = sorted(doc.chunks, key=lambda c: c.chunk_index) if doc.chunks else []
        best_chunk: Optional[DocumentChunk] = None
        best_chunk_score = -1.0

        # Evaluate each chunk independently so we surface the exact best page_number and excerpt
        candidate_blocks: list[tuple[Optional[DocumentChunk], str]] = (
            [(c, c.content) for c in chunks]
            if chunks
            else [(None, doc.content_text or doc.description or "")]
        )

        doc_matched_terms: set[str] = set()
        for t in parsed.terms:
            if t in doc_blobs[doc.id]:
                doc_matched_terms.add(t)

        if not doc_matched_terms and not any(_count_phrase_hits(_collapse_ws(doc_blobs[doc.id]), p) for p in parsed.phrases):
            continue

        for chunk_obj, block_text in candidate_blocks:
            block_norm = _collapse_ws(block_text).lower()
            block_tokens = _tokenize_lower(block_norm)
            c_score = 0.0
            for phrase in parsed.phrases:
                hits = _count_phrase_hits(block_norm, phrase)
                if hits:
                    c_score += 8.0 + min(hits, 3) * 2.0
            for t in parsed.terms:
                exact_hits = sum(1 for tok in block_tokens if tok == t)
                substr_hits = block_norm.count(t) if exact_hits == 0 else 0
                tf = exact_hits + 0.4 * substr_hits
                if tf > 0:
                    c_score += idf[t] * (tf / (tf + 1.2)) * 3.0
            if c_score > best_chunk_score:
                best_chunk_score = c_score
                best_chunk = chunk_obj

        # Title, filename, and metadata boosts
        title_score = 0.0
        for phrase in parsed.phrases:
            if phrase in title_norm:
                title_score += 10.0
        for t in parsed.terms:
            if t in title_norm:
                title_score += 3.5 * idf[t]
            if t in meta_norm:
                title_score += 2.0 * idf[t]

        coverage = len(doc_matched_terms) / max(len(parsed.terms), 1)
        raw_score = max(best_chunk_score, 0.0) + title_score + coverage * 3.0
        if raw_score <= 0:
            continue

        excerpt_source = best_chunk.content if best_chunk else (doc.content_text or doc.description or doc.title)
        excerpt = _build_best_excerpt(excerpt_source, parsed)
        if not excerpt:
            excerpt = doc.description or doc.title

        # Ensure quoted phrase queries require at least one phrase match when quotes were explicitly used
        has_explicit_quote = '"' in q
        if has_explicit_quote:
            full_norm = _collapse_ws(f"{title_norm} {doc_blobs[doc.id]}")
            if not any(p in full_norm for p in parsed.phrases):
                continue

        scored_items.append(
            (
                raw_score,
                SearchResultItem(
                    document_id=doc.id,
                    title=doc.title,
                    file_name=doc.file_name,
                    file_path=doc.file_path if doc.source == "directory" else None,
                    file_type=doc.file_type,
                    source=doc.source,
                    category=doc.category.name if doc.category else None,
                    tags=[t.tag for t in doc.tags],
                    page_number=best_chunk.page_number if best_chunk else None,
                    excerpt=excerpt,
                    matched_terms=sorted(doc_matched_terms),
                    score=raw_score,
                ),
            )
        )

    scored_items.sort(key=lambda pair: pair[0], reverse=True)
    if not scored_items:
        return SearchResponse(query=q, mode="keyword", total=0, has_results=False, answer=NO_RESULTS_MESSAGE, results=[])

    top_raw = scored_items[0][0] or 1.0
    results: list[SearchResultItem] = []
    for raw_score, item in scored_items:
        item.score = round(min(1.0, max(0.05, raw_score / max(top_raw, 10.0))), 4)
        results.append(item)

    answer = _synthesize_grounded_answer(results, parsed)
    return SearchResponse(
        query=q,
        mode="keyword",
        total=len(results),
        has_results=True,
        answer=answer,
        results=results,
    )


def semantic_search(
    db: Session,
    *,
    user: Optional[User],
    query: str,
    top_k: int = 5,
    category_id: Optional[str] = None,
    category: Optional[str] = None,
) -> SearchResponse:
    parsed = _parse_query(query)
    sources = retriever.retrieve(db, query, user, top_k=max(top_k * 2, 10))
    results: list[SearchResultItem] = []
    seen_documents: set[str] = set()
    cat_filter = (category_id or category or "").strip().lower()

    for source in sources:
        if source.document_id in seen_documents:
            continue
        if source.similarity < MIN_RELEVANCE_SCORE:
            continue
        doc = db.scalar(
            select(Document)
            .options(joinedload(Document.category), joinedload(Document.tags))
            .where(Document.id == source.document_id)
        )
        if not doc:
            continue
        if cat_filter and doc.category_id != (category_id or category) and (
            not doc.category or doc.category.name.lower() != cat_filter
        ):
            continue
        seen_documents.add(source.document_id)
        results.append(
            SearchResultItem(
                document_id=source.document_id,
                title=source.document_title,
                file_name=doc.file_name,
                file_path=doc.file_path if doc.source == "directory" else None,
                file_type=doc.file_type,
                source=doc.source,
                category=doc.category.name if doc.category else None,
                tags=[t.tag for t in doc.tags],
                page_number=source.page_number,
                excerpt=normalize_text(source.excerpt),
                matched_terms=[t for t in parsed.terms if t in (source.excerpt or "").lower()],
                score=source.similarity,
            )
        )
        if len(results) >= top_k:
            break

    # Fall back to lexical keyword search if vector similarity returned no confident hits
    if not results:
        kw = keyword_search(db, user=user, q=query, category_id=category_id, category=category)
        return SearchResponse(
            query=query,
            mode="semantic",
            total=kw.total,
            has_results=kw.has_results,
            answer=kw.answer,
            results=kw.results[:top_k],
        )

    answer = _synthesize_grounded_answer(results, parsed)
    return SearchResponse(
        query=query,
        mode="semantic",
        total=len(results),
        has_results=True,
        answer=answer,
        results=results,
    )
