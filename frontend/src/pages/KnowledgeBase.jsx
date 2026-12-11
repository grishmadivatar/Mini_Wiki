import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, UploadCloud, FileX } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import DocumentFilterBar from '../components/documents/DocumentFilterBar.jsx';
import DocumentCard from '../components/documents/DocumentCard.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

const PAGE_SIZE = 10;

export function KnowledgeBase() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canUpload = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;
  const [filters, setFilters] = useState({ q: '', category_id: '', from_date: '', to_date: '' });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, page_size: PAGE_SIZE });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const params = { page, page_size: PAGE_SIZE };
        if (filters.q) params.q = filters.q;
        if (filters.category_id) params.category_id = filters.category_id;
        if (filters.from_date) params.from_date = filters.from_date;
        if (filters.to_date) params.to_date = filters.to_date;
        const res = await documentService.list(params);
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('kb.loadError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timeout = setTimeout(load, 300);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [filters, page, t]);

  function handleFilterChange(next) {
    setFilters(next);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <BookOpen size={22} /> {t('kb.title')}
          </h1>
          <p className="page-subtitle">{t('kb.subtitle')}</p>
        </div>
        {canUpload ? (
          <Link to="/upload">
            <Button icon={UploadCloud}>{t('kb.uploadBtn')}</Button>
          </Link>
        ) : null}
      </div>

      <DocumentFilterBar filters={filters} categories={categories} onChange={handleFilterChange} />

      {loading ? (
        <Spinner center label={t('kb.loading')} />
      ) : error ? (
        <EmptyState icon={FileX} title={t('app.somethingWrong')} message={error} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={FileX}
          title={t('kb.noDocsTitle')}
          message={t('kb.noDocsMsg')}
        />
      ) : (
        <>
          <div className="stack">
            {data.items.map((doc) => (
              <DocumentCard key={doc.id} document={doc} />
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="pagination">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('app.previous')}
              </Button>
              <span className="text-muted">
                {t('app.pageOf', { page, total: totalPages })}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t('app.next')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default KnowledgeBase;
