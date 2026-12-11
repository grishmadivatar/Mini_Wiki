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
import { useTranslation } from '../hooks/useTranslation.js';
import articleService from '../services/articleService';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { getErrorMessage, getRecentDocumentIds } from '../utils/helpers';

export function Dashboard() {
  const { user } = useAuth();
  const { t } = useTranslation();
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
        if (!cancelled) setError(getErrorMessage(err, t('dashboard.loadError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  }

  if (loading) {
    return <Spinner center label={t('dashboard.loading')} />;
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            {user?.full_name
              ? t('dashboard.welcomeBack', { name: user.full_name.split(' ')[0] })
              : t('dashboard.publicWelcome')}
          </h1>
          <p className="page-subtitle">
            {user ? t('dashboard.authSubtitle') : t('dashboard.publicSubtitle')}
          </p>
        </div>
      </div>

      {error ? (
        <Card className="stack">
          <EmptyState title={t('dashboard.loadErrorTitle')} message={error} />
        </Card>
      ) : (
        <>
          <form className="row" onSubmit={handleSearchSubmit} style={{ marginBottom: 24 }}>
            <input
              className="input"
              placeholder={t('dashboard.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Button type="submit" icon={SearchIcon}>
              {t('app.search')}
            </Button>
            <Link to="/chat">
              <Button type="button" variant="secondary" icon={MessageSquareText}>
                {t('dashboard.askAssistant')}
              </Button>
            </Link>
          </form>

          <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
            <StatCard label={t('dashboard.wikiArticles')} value={articlesData.total} icon={BookText} />
            <StatCard label={t('dashboard.accessibleDocuments')} value={documentsData.total} icon={FileStack} />
            <StatCard label={t('dashboard.categories')} value={categories.length} icon={FolderKanban} />
            <StatCard label={t('dashboard.recentlyViewed')} value={getRecentDocumentIds().length} icon={Clock} />
          </div>

          <Card style={{ marginBottom: 24 }}>
            <div className="row-between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{t('dashboard.recentArticles')}</h2>
              <Link to="/articles">{t('dashboard.viewAllArticles')}</Link>
            </div>
            {articlesData.items.length === 0 ? (
              <EmptyState title={t('dashboard.noArticlesTitle')} message={t('dashboard.noArticlesMsg')} />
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
              <h2>{t('dashboard.recentlyUploaded')}</h2>
              <RecentDocumentsList documents={documentsData.items} />
            </Card>
            <Card>
              <h2>{t('dashboard.recommended')}</h2>
              <RecommendedList items={recommendations} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default Dashboard;
