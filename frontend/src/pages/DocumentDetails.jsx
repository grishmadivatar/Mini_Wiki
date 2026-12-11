import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileX,
  Globe2,
  Lock,
  LogIn,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import TagList from '../components/documents/TagList.jsx';
import EditDocumentModal from '../components/documents/EditDocumentModal.jsx';
import RecommendedList from '../components/dashboard/RecommendedList.jsx';
import MarkdownViewer from '../components/articles/MarkdownViewer.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { formatDate, formatFileSize, getErrorMessage, pushRecentDocument } from '../utils/helpers';
import { LAST_SEARCH_KEY, ROLES } from '../utils/constants';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

function getSavedSearchUrl() {
  try {
    const val = sessionStorage.getItem(LAST_SEARCH_KEY);
    return val && val.startsWith('/search') ? val : '';
  } catch {
    return '';
  }
}

export function DocumentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const isAdmin = user?.role === ROLES.ADMIN;
  const canEdit = isAdmin || user?.role === ROLES.EDITOR;
  const fromSearch =
    (typeof location.state?.fromSearch === 'string' && location.state.fromSearch.startsWith('/search')
      ? location.state.fromSearch
      : '') || getSavedSearchUrl();

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const [summary, setSummary] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [viewMode, setViewMode] = useState('rich');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const isDirectoryDocument = doc?.source === 'directory';
  const fileType = (doc?.file_type || '').toLowerCase();
  const isPdf = fileType === 'pdf';
  const isMarkdown = fileType === 'md';

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      setErrorStatus(null);
      setSummary(null);
      setViewMode('rich');
      try {
        const fetched = await documentService.get(id);
        if (cancelled) return;
        setDoc(fetched);
        pushRecentDocument(fetched.id);
        documentService
          .recommendations(id)
          .then((res) => !cancelled && setRecommendations(res))
          .catch(() => !cancelled && setRecommendations([]));
      } catch (err) {
        if (!cancelled) {
          setDoc(null);
          setErrorStatus(err?.response?.status || null);
          setError(getErrorMessage(err, t('kb.loadDocError')));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, t]);

  useEffect(() => {
    if (!doc || (doc.file_type || '').toLowerCase() !== 'pdf') {
      setPdfUrl('');
      setPdfFailed(false);
      return undefined;
    }

    let cancelled = false;
    let createdUrl = '';

    async function loadPdfPreview() {
      setPdfLoading(true);
      setPdfFailed(false);
      try {
        const blob = await documentService.getFileBlob(doc.id, false);
        if (cancelled) return;
        const pdfBlob =
          blob instanceof Blob
            ? blob.type
              ? blob
              : new Blob([blob], { type: 'application/pdf' })
            : new Blob([blob], { type: 'application/pdf' });
        createdUrl = URL.createObjectURL(pdfBlob);
        setPdfUrl(createdUrl);
      } catch {
        if (!cancelled) {
          setPdfFailed(true);
          setViewMode('text');
        }
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    }

    loadPdfPreview();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc]);

  async function handleDownload() {
    if (!doc) return;
    setDownloading(true);
    try {
      const blob = await documentService.getFileBlob(doc.id, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.file_name || `${doc.title}.${fileType || 'bin'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(getErrorMessage(err, t('kb.loadDocError')));
    } finally {
      setDownloading(false);
    }
  }

  async function handleSummarize() {
    setSummarizing(true);
    try {
      const res = await documentService.summarize(id);
      setSummary(res);
    } catch (err) {
      toast.error(getErrorMessage(err, t('kb.summaryError')));
    } finally {
      setSummarizing(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await documentService.remove(id);
      toast.success(t('kb.docDeleted'));
      navigate('/knowledge-base');
    } catch (err) {
      toast.error(getErrorMessage(err, t('kb.docDeleteError')));
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  async function handleSaveEdit(payload) {
    setSaving(true);
    try {
      const updated = await documentService.update(id, payload);
      setDoc(updated);
      toast.success(t('kb.docUpdated'));
      setEditOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t('kb.docUpdateError')));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label={t('kb.loadingDoc')} />;
  if (error || !doc) {
    const isAuthRequired = errorStatus === 401;
    const isForbidden = errorStatus === 403;
    const errorTitle = isAuthRequired
      ? t('kb.signInRequiredTitle')
      : isForbidden
        ? t('kb.accessDeniedTitle')
        : t('kb.notFoundTitle');
    const errorMessage = isAuthRequired
      ? t('kb.signInRequiredMsg')
      : isForbidden
        ? t('kb.accessDeniedMsg')
        : error || t('kb.notFoundMsg');

    return (
      <div className="page">
        <div className="row" style={{ marginBottom: 16 }}>
          {fromSearch ? (
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(fromSearch)}>
              {t('kb.backToSearch')}
            </Button>
          ) : null}
          <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/knowledge-base')}>
            {t('kb.backToKb')}
          </Button>
        </div>
        <EmptyState
          icon={isAuthRequired || isForbidden ? ShieldAlert : FileX}
          title={errorTitle}
          message={errorMessage}
        />
        {isAuthRequired ? (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
            <Link to="/login" state={{ from: location }}>
              <Button icon={LogIn}>{t('kb.signInToView')}</Button>
            </Link>
          </div>
        ) : null}
      </div>
    );
  }

  const markdownSource = doc.raw_content || doc.content_text || '';

  return (
    <div className="page">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {fromSearch ? (
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(fromSearch)}>
            {t('kb.backToSearch')}
          </Button>
        ) : null}
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/knowledge-base')}>
          {t('kb.backToKb')}
        </Button>
      </div>

      <div className="page-header" style={{ marginTop: 16 }}>
        <div>
          <h1>{doc.title}</h1>
          <p className="page-subtitle">{doc.description}</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {isPdf && pdfUrl ? (
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" icon={ExternalLink}>
                {t('kb.openPdfNewTab')}
              </Button>
            </a>
          ) : null}
          <Button variant="secondary" icon={Download} onClick={handleDownload} loading={downloading}>
            {t('kb.downloadFile')}
          </Button>
          {canEdit ? (
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              {t('app.edit')}
            </Button>
          ) : null}
          {isAdmin && !isDirectoryDocument ? (
            <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>
              {t('app.delete')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2">
        <div className="stack">
          <Card>
            <h2>{t('kb.detailsHeading')}</h2>
            <div className="stack" style={{ gap: 8 }}>
              <div className="row-between">
                <span className="text-muted">{t('kb.status')}</span>
                <Badge tone={STATUS_TONE[doc.status] || 'default'}>{doc.status}</Badge>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.visibility')}</span>
                <span className="row">
                  {doc.visibility === 'restricted' ? <Lock size={14} /> : <Globe2 size={14} />}
                  {doc.visibility}
                </span>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.category')}</span>
                <span>{doc.category?.name || t('kb.uncategorized')}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.fileType')}</span>
                <Badge tone="info">{(fileType || 'txt').toUpperCase()}</Badge>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.file')}</span>
                <span>
                  {doc.file_name} ({formatFileSize(doc.file_size)})
                </span>
              </div>
              {doc.file_path ? (
                <div className="row-between" style={{ gap: 12 }}>
                  <span className="text-muted">{t('kb.filePath')}</span>
                  <span style={{ wordBreak: 'break-all', textAlign: 'right', fontSize: '0.85rem' }}>
                    {doc.file_path}
                  </span>
                </div>
              ) : null}
              <div className="row-between">
                <span className="text-muted">{t('kb.source')}</span>
                <span>{doc.source === 'directory' ? t('kb.sourceDirectory') : t('kb.sourceUpload')}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.uploadedBy')}</span>
                <span>{doc.uploader?.full_name || t('kb.systemIndexer')}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">{t('kb.uploadedOn')}</span>
                <span>{formatDate(doc.created_at)}</span>
              </div>
              {doc.status === 'failed' && doc.processing_error ? (
                <div className="field-error">{doc.processing_error}</div>
              ) : null}
              {isDirectoryDocument ? (
                <p className="text-muted">
                  This file is managed from the knowledge directory. Remove its source file and refresh the index to
                  remove it from the portal.
                </p>
              ) : null}
            </div>
            <TagList tags={doc.tags} />
          </Card>

          <Card>
            <div className="row-between" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{t('kb.contentHeading')}</h2>
              {(isPdf || isMarkdown) ? (
                <div className="row" style={{ gap: 6 }}>
                  <Button
                    variant={viewMode === 'rich' ? 'primary' : 'secondary'}
                    icon={Eye}
                    onClick={() => setViewMode('rich')}
                  >
                    {isPdf ? t('kb.pdfPreview') : t('kb.renderedView')}
                  </Button>
                  <Button
                    variant={viewMode === 'text' ? 'primary' : 'secondary'}
                    icon={FileText}
                    onClick={() => setViewMode('text')}
                  >
                    {isMarkdown && doc.raw_content ? t('kb.rawMarkdown') : t('kb.extractedText')}
                  </Button>
                </div>
              ) : null}
            </div>

            {isPdf && viewMode === 'rich' ? (
              pdfLoading ? (
                <Spinner center label={t('kb.loadingPreview')} />
              ) : pdfUrl ? (
                <iframe
                  title={doc.title}
                  src={pdfUrl}
                  style={{
                    width: '100%',
                    height: 620,
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-sm)',
                    background: '#fff',
                  }}
                />
              ) : (
                <div className="stack">
                  {pdfFailed ? <p className="text-muted">{t('kb.pdfPreviewUnavailable')}</p> : null}
                  {doc.content_text ? (
                    <div
                      style={{
                        whiteSpace: 'pre-wrap',
                        maxHeight: 520,
                        overflow: 'auto',
                        padding: 12,
                        background: '#fafbfc',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.92rem',
                        lineHeight: 1.6,
                      }}
                    >
                      {doc.content_text}
                    </div>
                  ) : (
                    <p className="text-muted">{t('kb.noContent')}</p>
                  )}
                </div>
              )
            ) : isMarkdown && viewMode === 'rich' && markdownSource ? (
              <div
                style={{
                  maxHeight: 560,
                  overflow: 'auto',
                  padding: 16,
                  background: '#fafbfc',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <MarkdownViewer content={markdownSource} />
              </div>
            ) : (isMarkdown ? markdownSource : doc.content_text) ? (
              <div
                style={{
                  whiteSpace: 'pre-wrap',
                  maxHeight: 560,
                  overflow: 'auto',
                  padding: 12,
                  background: '#fafbfc',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.92rem',
                  lineHeight: 1.6,
                }}
              >
                {isMarkdown ? markdownSource : doc.content_text}
              </div>
            ) : (
              <p className="text-muted">{t('kb.noContent')}</p>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2>{t('kb.summaryHeading')}</h2>
              <Button icon={Sparkles} onClick={handleSummarize} loading={summarizing}>
                {t('kb.summarize')}
              </Button>
            </div>
            {summary ? (
              <div>
                {summary.is_fallback ? (
                  <Badge tone="warning">{t('kb.retrievalOnly')}</Badge>
                ) : (
                  <Badge tone="info">{t('kb.aiGenerated')}</Badge>
                )}
                <p>{summary.summary}</p>
                {summary.key_points?.length ? (
                  <ul>
                    {summary.key_points.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p className="text-muted">{t('kb.summaryPlaceholder')}</p>
            )}
          </Card>
        </div>

        <Card>
          <h2>{t('kb.relatedHeading')}</h2>
          <RecommendedList items={recommendations} />
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title={t('kb.deleteDocTitle')}
        message={t('kb.deleteDocMsg', { title: doc.title })}
        confirmLabel={t('app.delete')}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />

      {canEdit ? (
        <EditDocumentModal
          open={editOpen}
          document={doc}
          categories={categories}
          saving={saving}
          onClose={() => setEditOpen(false)}
          onSave={handleSaveEdit}
        />
      ) : null}
    </div>
  );
}

export default DocumentDetails;
