"""Unit tests for the AI pipeline building blocks: document loading, chunking,
embeddings, and vector similarity search/ranking."""
import math

from app.ai import document_loader, text_splitter, vector_store
from app.ai.embeddings import HashedBagOfWordsEmbeddings
from app.models.category import Category
from app.models.document import Document, DocumentStatus
from app.models.user import User, UserRole


def test_load_txt_document(tmp_path):
    file_path = tmp_path / "sample.txt"
    file_path.write_text("Hello knowledge base world.", encoding="utf-8")

    sections = document_loader.load_document(str(file_path), "txt")
    assert len(sections) == 1
    assert "Hello knowledge base" in document_loader.extract_full_text(sections)


def test_load_markdown_document(tmp_path):
    file_path = tmp_path / "sample.md"
    file_path.write_text("# Title\n\nSome **markdown** content and [a link](https://example.com).", encoding="utf-8")

    sections = document_loader.load_document(str(file_path), "md")
    text = document_loader.extract_full_text(sections)
    assert "markdown" in text
    assert "Title" in text
    assert "**" not in text
    assert "https://example.com" not in text


def test_load_document_rejects_unsupported_extension(tmp_path):
    file_path = tmp_path / "sample.exe"
    file_path.write_bytes(b"binary")
    try:
        document_loader.load_document(str(file_path), "exe")
        assert False, "expected DocumentLoadError"
    except document_loader.DocumentLoadError:
        pass


def test_text_splitter_respects_chunk_size():
    long_text = " ".join(f"word{i}" for i in range(500))
    chunks = text_splitter.split_document([(None, long_text)], chunk_size=200, chunk_overlap=20)
    assert len(chunks) > 1
    assert all(len(c.content) <= 220 for c in chunks)  # small slack for separator boundaries
    # chunk_index should be sequential starting at 0
    assert [c.chunk_index for c in chunks] == list(range(len(chunks)))


def test_hashed_embeddings_are_deterministic_and_normalized():
    embedder = HashedBagOfWordsEmbeddings(dimensions=64)
    v1 = embedder.embed_query("employee leave policy")
    v2 = embedder.embed_query("employee leave policy")
    assert v1 == v2  # deterministic for the same input
    norm = math.sqrt(sum(x * x for x in v1))
    assert abs(norm - 1.0) < 1e-6 or norm == 0.0


def test_vector_store_similarity_search_ranks_relevant_chunk_first(db_session):
    user = User(email="ranker@example.com", full_name="Ranker", hashed_password="x", role=UserRole.ADMIN)
    db_session.add(user)
    category = Category(name="General")
    db_session.add(category)
    db_session.commit()

    doc_a = Document(
        title="Leave Policy", file_name="a.txt", file_path="a.txt", file_type="txt", file_size=10,
        status=DocumentStatus.PROCESSED, uploaded_by=user.id,
    )
    doc_b = Document(
        title="Office Snacks", file_name="b.txt", file_path="b.txt", file_type="txt", file_size=10,
        status=DocumentStatus.PROCESSED, uploaded_by=user.id,
    )
    db_session.add_all([doc_a, doc_b])
    db_session.commit()

    from app.ai.text_splitter import Chunk

    vector_store.store_chunks(
        db_session, doc_a.id, [(Chunk(content="Annual leave policy details", page_number=None, chunk_index=0), [1.0, 0.0, 0.0])]
    )
    vector_store.store_chunks(
        db_session, doc_b.id, [(Chunk(content="Snacks are in the kitchen", page_number=None, chunk_index=0), [0.0, 1.0, 0.0])]
    )

    results = vector_store.similarity_search(db_session, query_embedding=[1.0, 0.0, 0.0], user=user, top_k=2)
    assert results[0].chunk.document_id == doc_a.id
    assert results[0].score > results[1].score
