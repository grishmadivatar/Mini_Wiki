import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, GitBranch } from 'lucide-react';
import Badge from '../common/Badge.jsx';
import TagList from '../documents/TagList.jsx';
import { formatDate } from '../../utils/helpers';
import './ArticleCard.css';

export const ARTICLE_STATUS_TONE = {
  published: 'success',
  draft: 'warning',
  archived: 'default',
};

export function ArticleCard({ article }) {
  return (
    <Link to={`/articles/${article.id}`} className="article-card">
      <div className="article-card__icon">
        <FileText size={20} />
      </div>
      <div className="article-card__body">
        <div className="row-between">
          <h3 className="article-card__title">{article.title}</h3>
          <div className="row">
            <Badge tone="info">
              <GitBranch size={11} /> v{article.current_version || 1}
            </Badge>
            <Badge tone={ARTICLE_STATUS_TONE[article.status] || 'default'}>{article.status}</Badge>
          </div>
        </div>
        {article.excerpt ? <p className="article-card__excerpt">{article.excerpt}</p> : null}
        <div className="article-card__meta">
          <Badge tone="default">{article.category?.name || 'Uncategorized'}</Badge>
          <span className="row text-muted">
            <Clock size={13} />
            Updated {formatDate(article.updated_at)}
          </span>
          {article.author?.full_name ? (
            <span className="text-muted">By {article.author.full_name}</span>
          ) : null}
        </div>
        <TagList tags={article.tags} />
      </div>
    </Link>
  );
}

export default ArticleCard;
