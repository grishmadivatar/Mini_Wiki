import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, FolderOpen } from 'lucide-react';
import Badge from '../common/Badge.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { LAST_SEARCH_KEY } from '../../utils/constants';
import './SearchResultCard.css';

function highlightText(text, terms = []) {
  if (!text || !terms || terms.length === 0) return text;
  const escaped = terms
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return text;

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const isMatch = new RegExp(`^(?:${escaped.join('|')})$`, 'i');
  const parts = String(text).split(regex);
  return parts.map((part, idx) =>
    isMatch.test(part) ? (
      <mark key={idx} className="search-highlight">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function SearchResultCard({ result, query = '', returnTo = '' }) {
  const { t } = useTranslation();
  const terms =
    result.matched_terms && result.matched_terms.length > 0
      ? result.matched_terms
      : query
          .replace(/"/g, '')
          .split(/\s+/)
          .filter((t) => t.length >= 2);

  function handleOpen() {
    if (!returnTo) return;
    try {
      sessionStorage.setItem(LAST_SEARCH_KEY, returnTo);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <Link
      to={`/knowledge-base/${result.document_id}`}
      state={returnTo ? { fromSearch: returnTo } : undefined}
      onClick={handleOpen}
      className="search-result-card"
    >
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <h3 className="search-result-card__title">{highlightText(result.title, terms)}</h3>
        <div className="row">
          {result.page_number ? (
            <Badge tone="default">{t('search.pageLabel', { page: result.page_number })}</Badge>
          ) : null}
          <Badge tone="info">{t('search.matchLabel', { score: Math.round((result.score || 0) * 100) })}</Badge>
        </div>
      </div>

      <div className="search-result-card__meta">
        {result.category ? <Badge tone="default">{result.category}</Badge> : null}
        {result.file_name ? (
          <span className="row">
            <FileText size={13} /> {result.file_path || result.file_name}
          </span>
        ) : null}
        {result.source === 'directory' ? (
          <span className="row">
            <FolderOpen size={13} /> {t('search.knowledgeDirBadge')}
          </span>
        ) : null}
      </div>

      {result.excerpt ? (
        <p className="search-result-card__excerpt">{highlightText(result.excerpt, terms)}</p>
      ) : null}

      {result.tags && result.tags.length > 0 ? (
        <div className="tag-list">
          {result.tags.map((tag) => (
            <span className="tag-list__item" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="search-result-card__action">{t('kb.openDocument')}</div>
    </Link>
  );
}

export default SearchResultCard;
