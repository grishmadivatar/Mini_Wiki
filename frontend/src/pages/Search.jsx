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
import { useToast } from '../components/common/ToastProvider.jsx';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import searchService from '../services/searchService';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Search() {
  const { user } = useAuth();
  const toast = useToast();
  const canManageContent = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;
  const canRefresh = canManageContent;

  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState('keyword');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tags, setTags] = useState('');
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
    if (initialQ) {
      handleSearch(initialQ, 'keyword');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(initialQuery, explicitMode) {
    const activeMode = explicitMode || mode;
    const q = (initialQuery ?? query).trim();
    if (activeMode !== 'articles' && !q) {
      setValidationMsg('Please enter a search keyword or phrase.');
      return;
    }
    if (activeMode === 'articles' && !q && !categoryId && !statusFilter && !tags.trim()) {
      setValidationMsg('Enter a keyword or select a filter to search articles.');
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
      if (q) {
        setSearchParams({ q }, { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Search failed. Please try again.'));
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
        `Index refreshed: ${stats.added} added, ${stats.updated} updated, ${stats.deleted} removed (${stats.total_indexed} total).`
      );
      if (query.trim() && mode !== 'articles') {
        handleSearch(query, mode);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not refresh knowledge index.'));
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
            <SearchIcon size={22} /> Search Knowledge Base
          </h1>
          <p className="page-subtitle">
            Search across PDF, DOCX, TXT, Markdown, and HTML files in the central knowledge directory and wiki articles.
          </p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <SearchModeToggle mode={mode} onChange={handleModeChange} />
          {canRefresh ? (
            <Button variant="secondary" icon={RefreshCw} onClick={handleRefreshIndex} loading={refreshing}>
              Refresh Index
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
              ? 'Search by topic or natural-language query…'
              : mode === 'articles'
              ? 'Search wiki articles by title or keyword…'
              : 'Search keywords or "exact phrase" across documents…'
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (validationMsg) setValidationMsg('');
          }}
        />
        <Select
          aria-label="Category"
          style={{ flex: 1, minWidth: 150 }}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>
        {mode === 'articles' && canManageContent ? (
          <Select
            aria-label="Status"
            style={{ flex: 1, minWidth: 140 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
        ) : null}
        {mode !== 'semantic' ? (
          <input
            className="input"
            style={{ flex: 1, minWidth: 150 }}
            placeholder="Tags (comma-separated)"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        ) : null}
        <Button type="submit" icon={SearchIcon} loading={loading}>
          Search
        </Button>
      </form>

      {validationMsg ? (
        <div className="field-error" style={{ marginBottom: 14 }}>
          {validationMsg}
        </div>
      ) : null}

      {loading ? (
        <Spinner center label="Searching knowledge directory…" />
      ) : error ? (
        <EmptyState icon={SearchX} title="Search failed" message={error} />
      ) : !hasSearched ? (
        <EmptyState
          icon={SearchIcon}
          title="Search your knowledge directory"
          message='Enter a keyword or "exact phrase" (e.g. "remote work" or Kubernetes) to find relevant excerpts and page references.'
        />
      ) : mode === 'articles' && articleResults ? (
        articleResults.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No published articles found."
            message="Try different keywords or filters."
          />
        ) : (
          <div className="stack">
            <p className="text-muted">
              {articleResults.total} article{articleResults.total === 1 ? '' : 's'} found
            </p>
            {articleResults.items.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )
      ) : results && results.results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No relevant information found in the knowledge directory."
          message="Try another keyword, phrase, or clear category filters."
        />
      ) : results ? (
        <div>
          {results.answer ? (
            <Card className="search-answer-card">
              <div className="row" style={{ marginBottom: 8 }}>
                <BookOpenCheck size={18} style={{ color: 'var(--color-accent)' }} />
                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Grounded Answer from Documents</h2>
              </div>
              <div className="search-answer-card__body">{results.answer}</div>
            </Card>
          ) : null}

          <p className="text-muted" style={{ marginBottom: 10 }}>
            {results.results.length} relevant document{results.results.length === 1 ? '' : 's'} for "{results.query}" (
            {results.mode} search)
          </p>
          {results.results.map((result) => (
            <SearchResultCard key={result.document_id} result={result} query={results.query} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default Search;
