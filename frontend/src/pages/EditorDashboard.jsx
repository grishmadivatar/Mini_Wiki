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
import { useTranslation } from '../hooks/useTranslation.js';
import api from '../services/api';
import searchService from '../services/searchService';
import { getErrorMessage, formatDate } from '../utils/helpers';

export function EditorDashboard() {
  const toast = useToast();
  const { t } = useTranslation();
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
      setError(getErrorMessage(err, t('editorDash.loadError')));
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
        t('search.refreshedToast', {
          added: stats.added,
          updated: stats.updated,
          deleted: stats.deleted,
          total: stats.total_indexed ?? stats.total ?? '',
        })
      );
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, t('search.refreshError')));
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) return <Spinner center label={t('editorDash.loading')} />;
  if (error || !data) {
    return (
      <div className="page">
        <EmptyState title={t('editorDash.loadError')} message={error} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <FileEdit size={22} /> {t('editorDash.title')}
          </h1>
          <p className="page-subtitle">{t('editorDash.subtitle')}</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={RefreshCw} onClick={handleRefreshIndex} loading={refreshing}>
            {t('search.refreshIndex')}
          </Button>
          <Link to="/articles/new">
            <Button variant="secondary" icon={FilePlus2}>
              {t('articles.newArticle')}
            </Button>
          </Link>
          <Link to="/upload">
            <Button icon={UploadCloud}>{t('kb.uploadBtn')}</Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
        <StatCard label={t('editorDash.totalDocs')} value={data.total_documents} icon={FileStack} />
        <StatCard label={t('editorDash.indexedDocs')} value={data.processed_documents} icon={CheckCircle2} tone="success" />
        <StatCard label={t('editorDash.wikiArticles')} value={data.total_articles} icon={BookText} />
        <StatCard label={t('editorDash.draftArticles')} value={data.draft_articles} icon={FolderKanban} tone="warning" />
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>{t('editorDash.recentDocs')}</h2>
            <Link to="/knowledge-base">{t('editorDash.viewAll')}</Link>
          </div>
          <RecentDocumentsList documents={data.recent_documents} />
        </Card>

        <Card>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>{t('editorDash.recentArticles')}</h2>
            <Link to="/articles">{t('editorDash.viewAll')}</Link>
          </div>
          {data.recent_articles.length === 0 ? (
            <EmptyState title={t('dashboard.noArticlesTitle')} message={t('editorDash.noArticlesMsg')} />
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
        {t('admin.lastUpdated', { date: formatDate(data.generated_at) })}
      </p>
    </div>
  );
}

export default EditorDashboard;
