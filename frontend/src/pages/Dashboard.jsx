import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileStack, FolderKanban, MessageSquareText, Search as SearchIcon, Clock } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import RecentDocumentsList from '../components/dashboard/RecentDocumentsList.jsx';
import RecommendedList from '../components/dashboard/RecommendedList.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { useAuth } from '../hooks/useAuth.js';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { getErrorMessage, getRecentDocumentIds } from '../utils/helpers';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
        const [docsRes, categoriesRes] = await Promise.all([
          documentService.list({ page: 1, page_size: 5 }),
          categoryService.list(),
        ]);
        if (cancelled) return;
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
          <h1>Welcome back, {user?.full_name?.split(' ')[0] || 'there'} 👋</h1>
          <p className="page-subtitle">Here's what's happening in your knowledge base today.</p>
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
              placeholder="Search the knowledge base…"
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

          <div className="grid grid-cols-3" style={{ marginBottom: 24 }}>
            <StatCard label="Accessible Documents" value={documentsData.total} icon={FileStack} />
            <StatCard label="Categories" value={categories.length} icon={FolderKanban} />
            <StatCard label="Recently Viewed" value={getRecentDocumentIds().length} icon={Clock} />
          </div>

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
