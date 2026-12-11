import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Lock, Globe2 } from 'lucide-react';
import Badge from '../common/Badge.jsx';
import TagList from './TagList.jsx';
import { formatDate } from '../../utils/helpers';
import { LAST_SEARCH_KEY } from '../../utils/constants';
import './DocumentCard.css';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

export function DocumentCard({ document }) {
  function clearSearchOrigin() {
    try {
      sessionStorage.removeItem(LAST_SEARCH_KEY);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <Link to={`/knowledge-base/${document.id}`} onClick={clearSearchOrigin} className="document-card">
      <div className="document-card__icon">
        <FileText size={20} />
      </div>
      <div className="document-card__body">
        <div className="row-between">
          <h3 className="document-card__title">{document.title}</h3>
          <Badge tone={STATUS_TONE[document.status] || 'default'}>{document.status}</Badge>
        </div>
        {document.description ? (
          <p className="document-card__description">{document.description}</p>
        ) : null}
        <div className="document-card__meta">
          {document.category ? <Badge tone="default">{document.category.name}</Badge> : null}
          <span className="row text-muted">
            {document.visibility === 'restricted' ? <Lock size={13} /> : <Globe2 size={13} />}
            {document.visibility}
          </span>
          <span className="text-muted">{formatDate(document.created_at)}</span>
        </div>
        <TagList tags={document.tags} />
      </div>
    </Link>
  );
}

export default DocumentCard;
