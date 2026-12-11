import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookText, FilePlus2, FileX, Search } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { Select } from '../components/common/FormField.jsx';
import ArticleCard from '../components/articles/ArticleCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

const PAGE_SIZE = 10;

export function Articles() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;
  const isAdmin = user?.role === ROLES.ADMIN;

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    category: searchParams.get('category_id') || searchParams.get('category') || '',
    status: searchParams.get('status') || '',
    tag: searchParams.get('tag') || '',
    include_deleted: false,
  });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, page_size: PAGE_SIZE });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const paramCat = searchParams.get('category_id') || searchParams.get('category') || '';
    if (paramCat !== filters.category) {
      setFilters((prev) => ({ ...prev, category: paramCat }));
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const params = { page, page_size: PAGE_SIZE };
        if (filters.q.trim()) params.q = filters.q.trim();
        if (filters.category) params.category = filters.category;
        if (filters.status) params.status = filters.status;
        if (filters.tag.trim()) params.tag = filters.tag.trim();
        if (isAdmin && filters.include_deleted) params.include_deleted = true;
        const res = await articleService.list(params);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('articles.loadError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timeout = setTimeout(load, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [filters, page, isAdmin, t]);

  function updateFilter(key, value) {
    const next = { ...filters, [key]: value };
    setFilters(next);
    setPage(1);
    if (key === 'category') {
      const nextParams = new URLSearchParams(searchParams);
      if (value) nextParams.set('category_id', value);
      else nextParams.delete('category_id');
      setSearchParams(nextParams, { replace: true });
    }
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <BookText size={22} /> {t('articles.title')}
          </h1>
          <p className="page-subtitle">
            {t('articles.subtitle')}
          </p>
        </div>
        {canEdit ? (
          <Link to="/articles/new">
            <Button icon={FilePlus2}>{t('articles.newArticle')}</Button>
          </Link>
        ) : null}
      </div>

      <div className="document-filter-bar" style={{ flexWrap: 'wrap' }}>
        <div className="document-filter-bar__search">
          <Search size={16} />
          <input
            className="input"
            placeholder={t('articles.searchPlaceholder')}
            value={filters.q}
            onChange={(e) => updateFilter('q', e.target.value)}
          />
        </div>
        <Select
          aria-label={t('kb.category')}
          value={filters.category}
          onChange={(e) => updateFilter('category', e.target.value)}
        >
          <option value="">{t('search.allCategories')}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label={t('kb.status')}
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
        >
          <option value="">{t('search.allStatuses')}</option>
          <option value="draft">{t('articles.draft')}</option>
          <option value="published">{t('articles.published')}</option>
          <option value="archived">{t('articles.archived')}</option>
        </Select>
        <input
          className="input"
          style={{ minWidth: 160 }}
          placeholder={t('articles.tagPlaceholder')}
          value={filters.tag}
          onChange={(e) => updateFilter('tag', e.target.value)}
        />
        {isAdmin ? (
          <label className="row" style={{ fontSize: '0.88rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={filters.include_deleted}
              onChange={(e) => updateFilter('include_deleted', e.target.checked)}
            />
            {t('articles.showDeleted')}
          </label>
        ) : null}
      </div>

      {loading ? (
        <Spinner center label={t('articles.loading')} />
      ) : error ? (
        <EmptyState icon={FileX} title={t('app.somethingWrong')} message={error} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={FileX}
          title={t('articles.noArticlesTitle')}
          message={canEdit ? t('articles.noArticlesEditorMsg') : t('articles.noArticlesViewerMsg')}
        />
      ) : (
        <>
          <div className="stack">
            {data.items.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="pagination">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('app.previous')}
              </Button>
              <span className="text-muted">
                {t('app.pageOf', { page, total: totalPages })}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t('app.next')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default Articles;
