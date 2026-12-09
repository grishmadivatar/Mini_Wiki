import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SearchX } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SearchModeToggle from '../components/search/SearchModeToggle.jsx';
import SearchResultCard from '../components/search/SearchResultCard.jsx';
import ArticleCard from '../components/articles/ArticleCard.jsx';
import { Select } from '../components/common/FormField.jsx';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import searchService from '../services/searchService';
import { getErrorMessage } from '../utils/helpers';

export function Search() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState('articles');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tags, setTags] = useState('');
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState(null);
  const [articleResults, setArticleResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (searchParams.get('q')) {
      handleSearch(searchParams.get('q'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(initialQuery) {
    const q = (initialQuery ?? query).trim();
    if (mode !== 'articles' && !q) return;
    if (mode === 'articles' && !q && !categoryId && !statusFilter && !tags.trim()) return;

    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      if (mode === 'articles') {
        const params = {};
        if (q) params.q = q;
        if (categoryId) params.category = categoryId;
        if (statusFilter) params.status = statusFilter;
        if (tags.trim()) params.tag = tags.trim();
        const res = await articleService.search(params);
        setArticleResults(res);
        setResults(null);
      } else if (mode === 'semantic') {
        const res = await searchService.semantic(q);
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
    } catch (err) {
      setError(getErrorMessage(err, 'Search failed. Please try again.'));
    } finally {
      setLoading(false);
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
            <SearchIcon size={22} /> Search
          </h1>
          <p className="page-subtitle">
            Search Wiki Articles by keyword, tag, category, and status, or search uploaded files.
          </p>
        </div>
        <SearchModeToggle mode={mode} onChange={setMode} />
      </div>

      <form onSubmit={handleSubmit} className="row" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: 2, minWidth: 220 }}
          placeholder={
            mode === 'semantic'
              ? 'Ask a natural-language question…'
              : mode === 'articles'
              ? 'Search articles by title or keyword…'
              : 'Search uploaded documents by keyword…'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {mode !== 'semantic' ? (
          <>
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
            {mode === 'articles' ? (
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
            <input
              className="input"
              style={{ flex: 1, minWidth: 150 }}
              placeholder="Tags (comma-separated)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </>
        ) : null}
        <Button type="submit" icon={SearchIcon} loading={loading}>
          Search
        </Button>
      </form>

      {loading ? (
        <Spinner center label="Searching…" />
      ) : error ? (
        <EmptyState icon={SearchX} title="Search failed" message={error} />
      ) : !hasSearched ? (
        <EmptyState
          icon={SearchIcon}
          title="Search your knowledge base"
          message="Enter a keyword, tag, category, or status above to get started."
        />
      ) : mode === 'articles' && articleResults ? (
        articleResults.items.length === 0 ? (
          <EmptyState icon={SearchX} title="No matching articles" message="Try different keywords or filters." />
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
        <EmptyState icon={SearchX} title="No results found" message="Try a different query or search mode." />
      ) : results ? (
        <div>
          <p className="text-muted">
            {results.results.length} result{results.results.length === 1 ? '' : 's'} for "{results.query}" (
            {results.mode} search)
          </p>
          {results.results.map((result) => (
            <SearchResultCard key={result.document_id} result={result} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default Search;
