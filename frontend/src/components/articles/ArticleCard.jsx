import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, GitBranch } from 'lucide-react';
import Badge from '../common/Badge.jsx';
import TagList from '../documents/TagList.jsx';
import { formatDate } from '../../utils/helpers';
import { useTranslation } from '../../hooks/useTranslation.js';
import { LAST_SEARCH_KEY } from '../../utils/constants';
import './ArticleCard.css';

export const ARTICLE_STATUS_TONE = {
  published: 'success',
  draft: 'warning',
  archived: 'default',
};

export function ArticleCard({ article, returnTo = '' }) {
  const { language, t } = useTranslation();
  const statusLabel =
    language !== 'en' && ['draft', 'published', 'archived'].includes(article.status)
      ? t(`articles.${article.status}`)
      : article.status;

  function handleOpen() {
    try {
      if (returnTo) {
        sessionStorage.setItem(LAST_SEARCH_KEY, returnTo);
      } else {
        sessionStorage.removeItem(LAST_SEARCH_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  return (
    <Link
      to={`/articles/${article.id}`}
      state={returnTo ? { fromSearch: returnTo } : undefined}
      onClick={handleOpen}
      className="article-card"
    >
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
            <Badge tone={ARTICLE_STATUS_TONE[article.status] || 'default'}>{statusLabel}</Badge>
          </div>
        </div>
        {article.excerpt ? <p className="article-card__excerpt">{article.excerpt}</p> : null}
        <div className="article-card__meta">
          <Badge tone="default">{article.category?.name || t('kb.uncategorized')}</Badge>
          <span className="row text-muted">
            <Clock size={13} />
            {t('articles.updatedAt', { date: formatDate(article.updated_at) })}
          </span>
          {article.author?.full_name ? (
            <span className="text-muted">{t('articles.byAuthor', { name: article.author.full_name })}</span>
          ) : null}
        </div>
        <TagList tags={article.tags} />
      </div>
    </Link>
  );
}

export default ArticleCard;
