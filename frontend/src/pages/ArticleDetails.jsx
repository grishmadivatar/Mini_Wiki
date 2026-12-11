import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Archive,
  Clock,
  FileX,
  GitBranch,
  GitCompare,
  History,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal, { ConfirmDialog } from '../components/common/Modal.jsx';
import { Select } from '../components/common/FormField.jsx';
import TagList from '../components/documents/TagList.jsx';
import MarkdownViewer from '../components/articles/MarkdownViewer.jsx';
import { ARTICLE_STATUS_TONE } from '../components/articles/ArticleCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import articleService from '../services/articleService';
import { formatDate, getErrorMessage } from '../utils/helpers';
import { LAST_SEARCH_KEY, ROLES } from '../utils/constants';

function getSavedSearchUrl() {
  try {
    const val = sessionStorage.getItem(LAST_SEARCH_KEY);
    return val && val.startsWith('/search') ? val : '';
  } catch {
    return '';
  }
}

export function ArticleDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const fromSearch =
    (typeof location.state?.fromSearch === 'string' && location.state.fromSearch.startsWith('/search')
      ? location.state.fromSearch
      : '') || getSavedSearchUrl();

  const canEdit = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;
  const isAdmin = user?.role === ROLES.ADMIN;

  const [article, setArticle] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [fromVersion, setFromVersion] = useState('');
  const [toVersion, setToVersion] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const [art, vers] = await Promise.all([
          articleService.get(id, isAdmin ? { include_deleted: true } : {}),
          articleService.listVersions(id),
        ]);
        if (cancelled) return;
        setArticle(art);
        setVersions(vers);
        if (vers.length >= 2) {
          setToVersion(String(vers[0].version_no));
          setFromVersion(String(vers[1].version_no));
        } else if (vers.length === 1) {
          setToVersion(String(vers[0].version_no));
          setFromVersion(String(vers[0].version_no));
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('articles.loadError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, isAdmin, t]);

  async function handleSoftDelete() {
    setDeleting(true);
    try {
      await articleService.remove(id);
      toast.success(t('articles.archivedToast'));
      navigate('/articles');
    } catch (err) {
      toast.error(getErrorMessage(err, t('articles.archiveError')));
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  async function handleRestore() {
    try {
      const restored = await articleService.restore(id);
      setArticle(restored);
      toast.success(t('articles.restoredToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('articles.restoreError')));
    }
  }

  async function handleViewSnapshot(version) {
    try {
      const full = await articleService.getVersion(id, version.id);
      setSelectedVersion(full);
    } catch (err) {
      toast.error(getErrorMessage(err, t('articles.snapshotError')));
    }
  }

  function handleCompare() {
    if (!fromVersion || !toVersion) return;
    navigate(`/articles/${id}/compare?from=${fromVersion}&to=${toVersion}`);
  }

  if (loading) return <Spinner center label={t('articles.loading')} />;
  if (error || !article) {
    return (
      <div className="page">
        <div className="row" style={{ marginBottom: 16 }}>
          {fromSearch ? (
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(fromSearch)}>
              {t('kb.backToSearch')}
            </Button>
          ) : null}
          <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/articles')}>
            {t('articles.allArticles')}
          </Button>
        </div>
        <EmptyState icon={FileX} title={t('articles.noArticlesTitle')} message={error || t('articles.loadError')} />
      </div>
    );
  }

  const articleStatusLabel = ['draft', 'published', 'archived'].includes(article.status)
    ? t(`articles.${article.status}`)
    : article.status;

  return (
    <div className="page">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {fromSearch ? (
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(fromSearch)}>
            {t('kb.backToSearch')}
          </Button>
        ) : null}
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/articles')}>
          {t('articles.allArticles')}
        </Button>
      </div>

      <div className="page-header" style={{ marginTop: 12 }}>
        <div>
          <div className="row" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
            <Badge tone={ARTICLE_STATUS_TONE[article.status] || 'default'}>{articleStatusLabel}</Badge>
            {article.category ? (
              <Link to={`/articles?category_id=${article.category.id}`}>
                <Badge tone="default">{article.category.name}</Badge>
              </Link>
            ) : (
              <Badge tone="default">{t('kb.uncategorized')}</Badge>
            )}
            <Badge tone="info">
              <GitBranch size={12} /> v{article.current_version}
            </Badge>
            {article.is_deleted ? <Badge tone="danger">{t('articles.softDeletedBadge')}</Badge> : null}
          </div>
          <h1>{article.title}</h1>
          <p className="page-subtitle">
            {t('articles.byAuthor', { name: article.author?.full_name || '—' })} ·{' '}
            {formatDate(article.created_at)} · {t('articles.updatedAt', { date: formatDate(article.updated_at) })}
          </p>
        </div>

        <div className="row">
          {canEdit && !article.is_deleted ? (
            <Link to={`/articles/${article.id}/edit`}>
              <Button variant="secondary" icon={Pencil}>
                {t('app.edit')}
              </Button>
            </Link>
          ) : null}
          {isAdmin && !article.is_deleted ? (
            <Button variant="danger" icon={Archive} onClick={() => setDeleteOpen(true)}>
              {t('articles.archiveDelete')}
            </Button>
          ) : null}
          {isAdmin && article.is_deleted ? (
            <Button variant="secondary" icon={RotateCcw} onClick={handleRestore}>
              {t('articles.restore')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="stack">
        <Card>
          <MarkdownViewer content={article.content} />
          <div style={{ marginTop: 16 }}>
            <TagList tags={article.tags} />
          </div>
        </Card>

        <Card>
          <div className="row-between" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
            <h2 className="row" style={{ margin: 0 }}>
              <History size={18} /> {t('articles.versionHistory', { count: versions.length })}
            </h2>
            {versions.length >= 2 ? (
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <Select
                  aria-label="From version"
                  value={fromVersion}
                  onChange={(e) => setFromVersion(e.target.value)}
                  style={{ width: 110 }}
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.version_no}>
                      v{v.version_no}
                    </option>
                  ))}
                </Select>
                <span className="text-muted">→</span>
                <Select
                  aria-label="To version"
                  value={toVersion}
                  onChange={(e) => setToVersion(e.target.value)}
                  style={{ width: 110 }}
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.version_no}>
                      v{v.version_no}
                    </option>
                  ))}
                </Select>
                <Button variant="secondary" icon={GitCompare} onClick={handleCompare}>
                  {t('articles.compareVersions')}
                </Button>
              </div>
            ) : null}
          </div>

          {versions.length === 0 ? (
            <p className="text-muted">{t('articles.noVersions')}</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('articles.versionCol')}</th>
                  <th>{t('kb.status')}</th>
                  <th>{t('articles.updatedByCol')}</th>
                  <th>{t('articles.updatedOnCol')}</th>
                  <th>{t('articles.summaryCol')}</th>
                  <th>{t('articles.snapshotCol')}</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Badge tone="info">v{v.version_no}</Badge>
                    </td>
                    <td>
                      <Badge tone={ARTICLE_STATUS_TONE[v.status_snapshot] || 'default'}>{v.status_snapshot}</Badge>
                    </td>
                    <td>{v.updater?.full_name || '—'}</td>
                    <td className="text-muted">
                      <span className="row">
                        <Clock size={13} /> {formatDate(v.updated_at)}
                      </span>
                    </td>
                    <td>{v.change_summary || '—'}</td>
                    <td>
                      <Button variant="ghost" onClick={() => handleViewSnapshot(v)}>
                        {t('app.view')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title={t('articles.archiveTitle')}
        message={t('articles.archiveMsg', { title: article.title })}
        confirmLabel={t('articles.archiveDelete')}
        loading={deleting}
        onConfirm={handleSoftDelete}
        onCancel={() => setDeleteOpen(false)}
      />

      <Modal
        open={Boolean(selectedVersion)}
        title={
          selectedVersion
            ? t('articles.snapshotTitle', { version: selectedVersion.version_no })
            : t('articles.snapshotCol')
        }
        onClose={() => setSelectedVersion(null)}
        footer={
          <Button variant="secondary" onClick={() => setSelectedVersion(null)}>
            Close
          </Button>
        }
      >
        {selectedVersion ? (
          <div className="stack">
            <div className="row-between">
              <strong>{selectedVersion.title_snapshot}</strong>
              <Badge tone={ARTICLE_STATUS_TONE[selectedVersion.status_snapshot] || 'default'}>
                {selectedVersion.status_snapshot}
              </Badge>
            </div>
            <div className="text-muted" style={{ fontSize: '0.85rem' }}>
              Updated by {selectedVersion.updater?.full_name || 'Unknown'} on {formatDate(selectedVersion.updated_at)}
              {selectedVersion.change_summary ? ` — ${selectedVersion.change_summary}` : ''}
            </div>
            <div
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                padding: 12,
                maxHeight: 360,
                overflow: 'auto',
                background: '#fafbfc',
              }}
            >
              <MarkdownViewer content={selectedVersion.content_snapshot} />
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default ArticleDetails;
