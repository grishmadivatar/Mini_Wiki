import React from 'react';
import { Link } from 'react-router-dom';
import Badge from '../common/Badge.jsx';
import './SearchResultCard.css';

export function SearchResultCard({ result }) {
  return (
    <Link to={`/knowledge-base/${result.document_id}`} className="search-result-card">
      <div className="row-between">
        <h3 className="search-result-card__title">{result.title}</h3>
        <Badge tone="info">{Math.round((result.score || 0) * 100)}% match</Badge>
      </div>
      {result.category ? <Badge tone="default">{result.category}</Badge> : null}
      {result.excerpt ? <p className="search-result-card__excerpt">{result.excerpt}</p> : null}
      {result.tags && result.tags.length > 0 ? (
        <div className="tag-list">
          {result.tags.map((tag) => (
            <span className="tag-list__item" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
    </Link>
  );
}

export default SearchResultCard;
