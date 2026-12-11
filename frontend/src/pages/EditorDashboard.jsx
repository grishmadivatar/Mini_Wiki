import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileEdit,
  FilePlus2,
  FileStack,
  BookText,
  FolderKanban,
  UploadCloud,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import RecentDocumentsList from '../components/dashboard/RecentDocumentsList.jsx';
import ArticleCard from '../components/articles/ArticleCard.jsx';
import { useToast } from '../components/common/ToastProvider.jsx';
import api from '../services/api';
import searchService from '../services/searchService';
import { getErrorMessage, formatDate } from '../utils/helpers';

export function EditorDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/editor/dashboard').then((r) => r.data);
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load editor dashboard.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRefreshIndex() {
    setRefreshing(true);
    try {
      const stats = await searchService.refreshIndex();
      toast.success(
        `Knowledge directory refreshed: ${stats.added} added, ${stats.updated} updated, ${stats.deleted} deleted.`
      );
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not refresh knowledge index.'));
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) return <Spinner center label="Loading editor dashboard…" />;
  if (error || !data) {
    return (
      <div className="page">
        <EmptyState title="Could not load editor dashboard" message={error} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <FileEdit size={22} /> Editor Dashboard
          </h1>
          <p className="page-subtitle">Manage documents, create wiki articles, and keep the knowledge index updated.</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={RefreshCw} onClick={handleRefreshIndex} loading={refreshing}>
            Refresh Index
          </Button>
          <Link to="/articles/new">
            <Button variant="secondary" icon={FilePlus2}>
              New Article
            </Button>
          </Link>
          <Link to="/upload">
            <Button icon={UploadCloud}>Upload Document</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
        <StatCard label="Total Documents" value={data.total_documents} icon={FileStack} />
        <StatCard label="Indexed Documents" value={data.processed_documents} icon={CheckCircle2} tone="success" />
        <StatCard label="Wiki Articles" value={data.total_articles} icon={BookText} />
        <StatCard label="Draft Articles" value={data.draft_articles} icon={FolderKanban} tone="warning" />
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Recent Knowledge Documents</h2>
            <Link to="/knowledge-base">View all →</Link>
          </div>
          <RecentDocumentsList documents={data.recent_documents} />
        </Card>

        <Card>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Recent Wiki Articles</h2>
            <Link to="/articles">View all →</Link>
          </div>
          {data.recent_articles.length === 0 ? (
            <EmptyState title="No articles yet" message="Create a wiki article to get started." />
          ) : (
            <div className="stack">
              {data.recent_articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </Card>
      </div>

      <p className="text-muted" style={{ marginTop: 16, fontSize: '0.8rem' }}>
        Last updated {formatDate(data.generated_at)}
      </p>
    </div>
  );
}

export default EditorDashboard;
