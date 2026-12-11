import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import EmptyState from '../common/EmptyState.jsx';
import Badge from '../common/Badge.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import './RecommendedList.css';

export function RecommendedList({ items }) {
  const { t } = useTranslation();
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title={t('dashboard.noRecommendationsTitle')}
        message={t('dashboard.noRecommendationsMsg')}
      />
    );
  }
  return (
    <div className="stack">
      {items.map((item) => (
        <Link key={item.document_id} to={`/knowledge-base/${item.document_id}`} className="recommended-item">
          <div className="row-between">
            <span className="recommended-item__title">{item.title}</span>
            <Badge tone="info">{Math.round((item.score || 0) * 100)}%</Badge>
          </div>
          <div className="text-muted recommended-item__reason">{item.reason}</div>
          {item.category ? <Badge tone="default">{item.category}</Badge> : null}
        </Link>
      ))}
    </div>
  );
}

export default RecommendedList;
