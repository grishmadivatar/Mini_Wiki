import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SearchX } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import SearchModeToggle from '../components/search/SearchModeToggle.jsx';
import SearchResultCard from '../components/search/SearchResultCard.jsx';
import { Select } from '../components/common/FormField.jsx';
import categoryService from '../services/categoryService';
import searchService from '../services/searchService';
import { getErrorMessage } from '../utils/helpers';

export function Search() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState('keyword');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState('');
  const [tags, setTags] = useState('');
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState(null);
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
    if (!q) return;
    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      let res;
      if (mode === 'semantic') {
        res = await searchService.semantic(q);
      } else {
        const params = { q };
        if (categoryId) params.category_id = categoryId;
        if (tags.trim()) params.tags = tags.trim();
        res = await searchService.keyword(params);
      }
      setResults(res);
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
          <p className="page-subtitle">Find documents using keyword or AI-powered semantic search.</p>
        </div>
        <SearchModeToggle mode={mode} onChange={setMode} />
      </div>

      <form onSubmit={handleSubmit} className="row" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: 2, minWidth: 220 }}
          placeholder={mode === 'semantic' ? 'Ask a natural-language question…' : 'Search by keyword…'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {mode === 'keyword' ? (
          <>
            <Select
              style={{ flex: 1, minWidth: 160 }}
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
            <input
              className="input"
              style={{ flex: 1, minWidth: 160 }}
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
          message="Enter a keyword or question above to get started."
        />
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
