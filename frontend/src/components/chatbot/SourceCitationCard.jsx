import React from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import './SourceCitationCard.css';

export function SourceCitationCard({ source }) {
  return (
    <Link to={`/knowledge-base/${source.document_id}`} className="source-citation">
      <FileText size={14} />
      <div className="source-citation__body">
        <div className="source-citation__title">
          {source.document_title}
          {source.page_number ? <span className="text-muted"> · p.{source.page_number}</span> : null}
        </div>
        {source.excerpt ? <div className="source-citation__excerpt">{source.excerpt}</div> : null}
      </div>
      {typeof source.similarity === 'number' ? (
        <span className="source-citation__score">{Math.round(source.similarity * 100)}%</span>
      ) : null}
    </Link>
  );
}

export default SourceCitationCard;
