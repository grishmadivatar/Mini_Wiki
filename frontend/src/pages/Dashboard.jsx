import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookText, FileStack, FolderKanban, MessageSquareText, Search as SearchIcon, Clock } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import RecentDocumentsList from '../components/dashboard/RecentDocumentsList.jsx';
import RecommendedList from '../components/dashboard/RecommendedList.jsx';
import ArticleCard from '../components/articles/ArticleCard.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { useAuth } from '../hooks/useAuth.js';
import articleService from '../services/articleService';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { getErrorMessage, getRecentDocumentIds } from '../utils/helpers';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [articlesData, setArticlesData] = useState({ items: [], total: 0 });
  const [documentsData, setDocumentsData] = useState({ items: [], total: 0 });
  const [categories, setCategories] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const [artsRes, docsRes, categoriesRes] = await Promise.all([
          articleService.list({ page: 1, page_size: 5 }),
          documentService.list({ page: 1, page_size: 5 }),
          categoryService.list(),
        ]);
        if (cancelled) return;
        setArticlesData(artsRes);
        setDocumentsData(docsRes);
        setCategories(categoriesRes);

        const recentIds = getRecentDocumentIds();
        if (recentIds.length > 0) {
          try {
            const recs = await documentService.recommendations(recentIds[0]);
            if (!cancelled) setRecommendations(recs);
          } catch {
            if (!cancelled) setRecommendations([]);
          }
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load your dashboard.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  }

  if (loading) {
    return <Spinner center label="Loading your dashboard…" />;
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            {user?.full_name ? `Welcome back, ${user.full_name.split(' ')[0]} 👋` : 'Mini Wiki Knowledge Portal 👋'}
          </h1>
          <p className="page-subtitle">
            {user
              ? "Here's what's happening in your knowledge base today."
              : 'Browse and search publicly approved internal knowledge documents and articles.'}
          </p>
        </div>
      </div>

      {error ? (
        <Card className="stack">
          <EmptyState title="Could not load dashboard" message={error} />
        </Card>
      ) : (
        <>
          <form className="row" onSubmit={handleSearchSubmit} style={{ marginBottom: 24 }}>
            <input
              className="input"
              placeholder="Search knowledge directory, PDFs, DOCX, articles…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Button type="submit" icon={SearchIcon}>
              Search
            </Button>
            <Link to="/chat">
              <Button type="button" variant="secondary" icon={MessageSquareText}>
                Ask AI Assistant
              </Button>
            </Link>
          </form>

          <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
            <StatCard label="Wiki Articles" value={articlesData.total} icon={BookText} />
            <StatCard label="Accessible Documents" value={documentsData.total} icon={FileStack} />
            <StatCard label="Categories" value={categories.length} icon={FolderKanban} />
            <StatCard label="Recently Viewed" value={getRecentDocumentIds().length} icon={Clock} />
          </div>

          <Card style={{ marginBottom: 24 }}>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Recent Wiki Articles</h2>
              <Link to="/articles">View all articles →</Link>
            </div>
            {articlesData.items.length === 0 ? (
              <EmptyState title="No articles yet" message="Wiki articles will appear here once created." />
            ) : (
              <div className="stack">
                {articlesData.items.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-2">
            <Card>
              <h2>Recently Uploaded</h2>
              <RecentDocumentsList documents={documentsData.items} />
            </Card>
            <Card>
              <h2>Recommended For You</h2>
              <RecommendedList items={recommendations} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default Dashboard;
