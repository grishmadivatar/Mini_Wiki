import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Search as SearchIcon, SearchX, BookOpenCheck } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SearchModeToggle from '../components/search/SearchModeToggle.jsx';
import SearchResultCard from '../components/search/SearchResultCard.jsx';
import ArticleCard from '../components/articles/ArticleCard.jsx';
import { Select } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import searchService from '../services/searchService';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Search() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const canManageContent = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;
  const canRefresh = canManageContent;

  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode');
  const [mode, setMode] = useState(
    initialMode === 'semantic' || initialMode === 'articles' ? initialMode : 'keyword'
  );
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category_id') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [tags, setTags] = useState(searchParams.get('tags') || '');
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState(null);
  const [articleResults, setArticleResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [validationMsg, setValidationMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const initialQ = searchParams.get('q');
    const urlMode = searchParams.get('mode');
    const resolvedMode =
      urlMode === 'semantic' || urlMode === 'articles' ? urlMode : 'keyword';
    const hasArticleFilters =
      resolvedMode === 'articles' &&
      Boolean(searchParams.get('category_id') || searchParams.get('status') || searchParams.get('tags'));
    if (initialQ || hasArticleFilters) {
      handleSearch(initialQ || '', resolvedMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function buildSearchParams({ q, activeMode, category, status, tagText }) {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (activeMode && activeMode !== 'keyword') next.set('mode', activeMode);
    if (category) next.set('category_id', category);
    if (activeMode === 'articles' && status) next.set('status', status);
    if (activeMode !== 'semantic' && tagText) next.set('tags', tagText);
    return next;
  }

  async function handleSearch(initialQuery, explicitMode) {
    const activeMode = explicitMode || mode;
    const q = (initialQuery ?? query).trim();
    if (activeMode !== 'articles' && !q) {
      setValidationMsg(t('search.enterKeyword'));
      return;
    }
    if (activeMode === 'articles' && !q && !categoryId && !statusFilter && !tags.trim()) {
      setValidationMsg(t('search.enterArticleFilter'));
      return;
    }

    setValidationMsg('');
    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      if (activeMode === 'articles') {
        const params = {};
        if (q) params.q = q;
        if (categoryId) params.category = categoryId;
        if (statusFilter) params.status = statusFilter;
        if (tags.trim()) params.tag = tags.trim();
        const res = await articleService.search(params);
        setArticleResults(res);
        setResults(null);
      } else if (activeMode === 'semantic') {
        const res = await searchService.semantic(q, 8, categoryId || undefined);
        setResults(res);
        setArticleResults(null);
      } else {
        const params = { q };
        if (categoryId) params.category_id = categoryId;
        if (tags.trim()) params.tags = tags.trim();
        const res = await searchService.keyword(params);
        setResults(res);
        setArticleResults(null);
      }
      const nextParams = buildSearchParams({
        q,
        activeMode,
        category: categoryId,
        status: statusFilter,
        tagText: tags.trim(),
      });
      setSearchParams(nextParams, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, t('search.failedMsg')));
    } finally {
      setLoading(false);
    }
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setValidationMsg('');
    if (query.trim()) {
      handleSearch(query, nextMode);
    }
  }

  async function handleRefreshIndex() {
    setRefreshing(true);
    try {
      const stats = await searchService.refreshIndex();
      toast.success(
        t('search.refreshedToast', {
          added: stats.added,
          updated: stats.updated,
          deleted: stats.deleted,
          total: stats.total_indexed,
        })
      );
      if (query.trim() && mode !== 'articles') {
        handleSearch(query, mode);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t('search.refreshError')));
    } finally {
      setRefreshing(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    handleSearch();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <SearchIcon size={22} /> {t('search.title')}
          </h1>
          <p className="page-subtitle">
            {t('search.subtitle')}
          </p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <SearchModeToggle mode={mode} onChange={handleModeChange} />
          {canRefresh ? (
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefreshIndex} loading={refreshing}>
              {t('search.refreshIndex')}
            </Button>
          ) : null}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: 2, minWidth: 240 }}
          placeholder={
            mode === 'semantic'
              ? t('search.placeholderSemantic')
              : mode === 'articles'
              ? t('search.placeholderArticles')
              : t('search.placeholderKeyword')
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (validationMsg) setValidationMsg('');
          }}
        />
        <Select
          aria-label={t('kb.category')}
          style={{ flex: 1, minWidth: 150 }}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">{t('search.allCategories')}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
        {mode === 'articles' && canManageContent ? (
          <Select
            aria-label={t('kb.status')}
            style={{ flex: 1, minWidth: 140 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">{t('search.allStatuses')}</option>
            <option value="draft">{t('articles.draft')}</option>
            <option value="published">{t('articles.published')}</option>
            <option value="archived">{t('articles.archived')}</option>
          </Select>
        ) : null}
        {mode !== 'semantic' ? (
          <input
            className="input"
            style={{ flex: 1, minWidth: 150 }}
            placeholder={t('search.tagsPlaceholder')}
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        ) : null}
        <Button type="submit" icon={SearchIcon} loading={loading}>
          {t('app.search')}
        </Button>
      </form>

      {validationMsg ? (
        <div className="field-error" style={{ marginBottom: 14 }}>
          {validationMsg}
        </div>
      ) : null}

      {loading ? (
        <Spinner center label={t('search.searching')} />
      ) : error ? (
        <EmptyState icon={SearchX} title={t('search.failedTitle')} message={error} />
      ) : !hasSearched ? (
        <EmptyState
          icon={SearchIcon}
          title={t('search.emptyTitle')}
          message={t('search.emptyMsg')}
        />
      ) : mode === 'articles' && articleResults ? (
        articleResults.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={t('search.noResultsTitle')}
            message={t('search.noResultsMsg')}
          />
        ) : (
          <div className="stack">
            <p className="text-muted">
              {t(articleResults.total === 1 ? 'search.articleFound' : 'search.articlesFound', {
                count: articleResults.total,
              })}
            </p>
            {articleResults.items.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                returnTo={`/search?${buildSearchParams({
                  q: query.trim(),
                  activeMode: mode,
                  category: categoryId,
                  status: statusFilter,
                  tagText: tags.trim(),
                }).toString()}`}
              />
            ))}
          </div>
        )
      ) : results && results.results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t('search.noResultsTitle')}
          message={t('search.noResultsMsg')}
        />
      ) : results ? (
        <div>
          {results.answer ? (
            <Card className="search-answer-card">
              <div className="row" style={{ marginBottom: 8 }}>
                <BookOpenCheck size={18} style={{ color: 'var(--color-accent)' }} />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{t('search.groundedAnswer')}</h2>
              </div>
              <div className="search-answer-card__body">{results.answer}</div>
            </Card>
          ) : null}

          <p className="text-muted" style={{ marginBottom: 10 }}>
            {t(results.results.length === 1 ? 'search.docFound' : 'search.docsFound', {
              count: results.results.length,
              query: results.query,
              mode: results.mode,
            })}
          </p>
          {results.results.map((result) => (
            <SearchResultCard
              key={result.document_id}
              result={result}
              query={results.query}
              returnTo={`/search?${buildSearchParams({
                q: (results.query || query).trim(),
                activeMode: mode,
                category: categoryId,
                status: statusFilter,
                tagText: tags.trim(),
              }).toString()}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default Search;
