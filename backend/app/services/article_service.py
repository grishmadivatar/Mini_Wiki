"""Article management & governance business logic (CRUD, soft delete, versioning, diffing)."""
import difflib
from typing import Optional

from sqlalchemy.orm import Session

from app.models.article import Article, ArticleStatus
from app.repositories import article_repository, audit_repository, category_repository
from app.schemas.article import ArticleOut, ArticleVersionCompareResponse, ArticleVersionOut, DiffLine


def _resolve_category_id(db: Session, category_id: Optional[str], category_name: Optional[str]) -> Optional[str]:
    if category_id:
        return category_id
    if category_name:
        cat = category_repository.get_by_name(db, category_name.strip())
        if cat:
            return cat.id
    return None


def to_article_out(article: Article, *, query: Optional[str] = None) -> ArticleOut:
    out = ArticleOut.model_validate(article)
    out.current_version = max((v.version_no for v in article.versions), default=1)
    if query:
        out.excerpt = build_excerpt(article.content, query)
    else:
        out.excerpt = (article.content[:180] + "...") if len(article.content) > 180 else article.content
    return out


def build_excerpt(text: str, q: str, window: int = 180) -> str:
    if not text:
        return ""
    idx = text.lower().find(q.strip().lower()) if q else -1
    if idx == -1:
        return (text[:window] + "...") if len(text) > window else text
    start = max(0, idx - window // 2)
    snippet = text[start : start + window]
    return ("..." if start > 0 else "") + snippet + ("..." if start + window < len(text) else "")


def create_article(
    db: Session,
    *,
    title: str,
    content: str,
    status: ArticleStatus,
    category_id: Optional[str],
    category_name: Optional[str],
    tags: list[str],
    created_by: str,
    change_summary: Optional[str] = None,
) -> Article:
    resolved_cat_id = _resolve_category_id(db, category_id, category_name)
    article = Article(
        title=title,
        content=content,
        status=status,
        category_id=resolved_cat_id,
        created_by=created_by,
    )
    db.add(article)
    db.flush()

    article_repository.set_tags(db, article, tags)
    article_repository.add_version(
        db,
        article=article,
        updated_by=created_by,
        change_summary=change_summary or "Initial version",
    )
    db.commit()
    audit_repository.log(db, user_id=created_by, action="article.create", resource_type="article", resource_id=article.id)
    return article_repository.get_by_id(db, article.id)


def update_article(
    db: Session,
    article: Article,
    *,
    title: Optional[str] = None,
    content: Optional[str] = None,
    status: Optional[ArticleStatus] = None,
    category_id: Optional[str] = None,
    category_name: Optional[str] = None,
    tags: Optional[list[str]] = None,
    updated_by: str,
    change_summary: Optional[str] = None,
    category_id_provided: bool = False,
) -> Article:
    if title is not None:
        article.title = title
    if content is not None:
        article.content = content
    if status is not None:
        article.status = status
    if category_id_provided:
        article.category_id = _resolve_category_id(db, category_id, category_name)
    elif category_name is not None:
        resolved = _resolve_category_id(db, None, category_name)
        if resolved:
            article.category_id = resolved

    if tags is not None:
        article_repository.set_tags(db, article, tags)

    article_repository.add_version(
        db,
        article=article,
        updated_by=updated_by,
        change_summary=change_summary or "Updated article",
    )
    db.commit()
    audit_repository.log(db, user_id=updated_by, action="article.update", resource_type="article", resource_id=article.id)
    return article_repository.get_by_id(db, article.id)


def soft_delete_article(db: Session, article: Article, *, deleted_by: str) -> Article:
    archived = article_repository.soft_delete(db, article)
    audit_repository.log(
        db, user_id=deleted_by, action="article.soft_delete", resource_type="article", resource_id=article.id
    )
    return archived


def compare_versions(
    db: Session, *, article_id: str, from_ref: str, to_ref: str
) -> Optional[ArticleVersionCompareResponse]:
    v_from = article_repository.get_version(db, article_id, from_ref)
    v_to = article_repository.get_version(db, article_id, to_ref)
    if v_from is None or v_to is None:
        return None

    from_lines = v_from.content_snapshot.splitlines()
    to_lines = v_to.content_snapshot.splitlines()
    matcher = difflib.SequenceMatcher(None, from_lines, to_lines)

    diff_lines: list[DiffLine] = []
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                diff_lines.append(
                    DiffLine(
                        type="equal",
                        line=from_lines[i1 + offset],
                        from_line_no=i1 + offset + 1,
                        to_line_no=j1 + offset + 1,
                    )
                )
        elif tag in ("replace", "delete"):
            for idx in range(i1, i2):
                diff_lines.append(DiffLine(type="remove", line=from_lines[idx], from_line_no=idx + 1))
            if tag == "replace":
                for idx in range(j1, j2):
                    diff_lines.append(DiffLine(type="add", line=to_lines[idx], to_line_no=idx + 1))
        elif tag == "insert":
            for idx in range(j1, j2):
                diff_lines.append(DiffLine(type="add", line=to_lines[idx], to_line_no=idx + 1))

    unified = "\n".join(
        difflib.unified_diff(
            from_lines,
            to_lines,
            fromfile=f"v{v_from.version_no}",
            tofile=f"v{v_to.version_no}",
            lineterm="",
        )
    )

    return ArticleVersionCompareResponse(
        article_id=article_id,
        from_version=ArticleVersionOut.model_validate(v_from),
        to_version=ArticleVersionOut.model_validate(v_to),
        diff_lines=diff_lines,
        unified_diff=unified,
    )
