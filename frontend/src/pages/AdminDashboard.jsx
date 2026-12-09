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
import { getErrorMessage, formatDate } from '../utils/helpers';
import './AdminDashboard.css';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

export function AdminDashboard() {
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
        if (!cancelled) setError(getErrorMessage(err, 'Could not load admin dashboard.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <Spinner center label="Loading admin dashboard…" />;
  if (error || !data) {
    return (
      <div className="page">
        <EmptyState title="Could not load dashboard" message={error} />
      </div>
    );
  }

  const maxCategoryCount = Math.max(1, ...data.category_stats.map((c) => c.document_count));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <ShieldCheck size={22} /> Admin Dashboard
          </h1>
          <p className="page-subtitle">Platform-wide statistics and recent activity.</p>
        </div>
        <Link to="/admin/users">
          <Button variant="secondary" icon={Users}>
            Manage Users
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-4" style={{ marginBottom: 24 }}>
        <StatCard label="Total Users" value={data.total_users} icon={Users} />
        <StatCard label="Wiki Articles" value={data.total_articles ?? 0} icon={FileStack} />
        <StatCard label="Total Documents" value={data.total_documents} icon={FileStack} />
        <StatCard label="Processed Docs" value={data.processed_documents} icon={CheckCircle2} tone="success" />
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <h2>Documents by Category</h2>
          {data.category_stats.length === 0 ? (
            <EmptyState title="No categories yet" message="Create categories to see distribution here." />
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
              {data.failed_documents} document{data.failed_documents === 1 ? '' : 's'} failed processing.
            </p>
          ) : null}
        </Card>

        <Card>
          <div className="row-between">
            <h2>Recent Uploads</h2>
            <Link to="/knowledge-base" className="row">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {data.recent_uploads.length === 0 ? (
            <EmptyState title="No uploads yet" message="Recent document uploads will appear here." />
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Uploaded</th>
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
        Last updated {formatDate(data.generated_at)}
      </p>
    </div>
  );
}

export default AdminDashboard;
