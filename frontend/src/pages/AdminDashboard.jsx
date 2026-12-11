import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  FileStack,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Badge from '../components/common/Badge.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import adminService from '../services/adminService';
import { useTranslation } from '../hooks/useTranslation.js';
import { getErrorMessage, formatDate } from '../utils/helpers';
import './AdminDashboard.css';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

export function AdminDashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await adminService.dashboard();
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('admin.loadDashboardError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (loading) return <Spinner center label={t('admin.loadingDashboard')} />;
  if (error || !data) {
    return (
      <div className="page">
        <EmptyState title={t('dashboard.loadErrorTitle')} message={error} />
      </div>
    );
  }

  const maxCategoryCount = Math.max(1, ...data.category_stats.map((c) => c.document_count));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <ShieldCheck size={22} /> {t('admin.dashboardTitle')}
          </h1>
          <p className="page-subtitle">{t('admin.dashboardSubtitle')}</p>
        </div>
        <Link to="/admin/users">
          <Button variant="secondary" icon={Users}>
            {t('admin.manageUsers')}
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
        <StatCard label={t('admin.totalUsers')} value={data.total_users} icon={Users} />
        <StatCard label={t('admin.wikiArticles')} value={data.total_articles ?? 0} icon={FileStack} />
        <StatCard label={t('admin.totalDocs')} value={data.total_documents} icon={FileStack} />
        <StatCard label={t('admin.processedDocs')} value={data.processed_documents} icon={CheckCircle2} tone="success" />
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <h2>{t('admin.docsByCategory')}</h2>
          {data.category_stats.length === 0 ? (
            <EmptyState title={t('categories.emptyTitle')} message={t('admin.noCatsMsg')} />
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {data.category_stats.map((stat) => (
                <div key={stat.category}>
                  <div className="row-between">
                    <span>{stat.category}</span>
                    <span className="text-muted">{stat.document_count}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${(stat.document_count / maxCategoryCount) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          {data.failed_documents > 0 ? (
            <p className="text-muted" style={{ marginTop: 12 }}>
              <XCircle size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {t('admin.failedDocs', { count: data.failed_documents })}
            </p>
          ) : null}
        </Card>

        <Card>
          <div className="row-between">
            <h2>{t('admin.recentUploads')}</h2>
            <Link to="/knowledge-base" className="row">
              {t('admin.viewAll')} <ArrowRight size={14} />
            </Link>
          </div>
          {data.recent_uploads.length === 0 ? (
            <EmptyState title={t('admin.noUploadsTitle')} message={t('admin.noUploadsMsg')} />
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('kb.titleLabel')}</th>
                  <th>{t('kb.status')}</th>
                  <th>{t('admin.uploadedCol')}</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_uploads.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <Link to={`/knowledge-base/${doc.id}`}>{doc.title}</Link>
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[doc.status] || 'default'}>{doc.status}</Badge>
                    </td>
                    <td className="text-muted">{formatDate(doc.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <p className="text-muted" style={{ marginTop: 16, fontSize: '0.8rem' }}>
        {t('admin.lastUpdated', { date: formatDate(data.generated_at) })}
      </p>
    </div>
  );
}

export default AdminDashboard;
