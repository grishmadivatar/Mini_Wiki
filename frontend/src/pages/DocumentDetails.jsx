import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Sparkles, Trash2, Pencil, ArrowLeft, FileX, Lock, Globe2 } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import TagList from '../components/documents/TagList.jsx';
import EditDocumentModal from '../components/documents/EditDocumentModal.jsx';
import RecommendedList from '../components/dashboard/RecommendedList.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { formatDate, formatFileSize, getErrorMessage, pushRecentDocument } from '../utils/helpers';
import { ROLES } from '../utils/constants';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

export function DocumentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === ROLES.ADMIN;
  const canEdit = isAdmin || user?.role === ROLES.EDITOR;
  const isDirectoryDocument = doc?.source === 'directory';

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const doc = await documentService.get(id);
        if (cancelled) return;
        setDoc(doc);
        pushRecentDocument(doc.id);
        documentService
          .recommendations(id)
          .then((res) => !cancelled && setRecommendations(res))
          .catch(() => !cancelled && setRecommendations([]));
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load this document.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSummarize() {
    setSummarizing(true);
    try {
      const res = await documentService.summarize(id);
      setSummary(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not generate a summary.'));
    } finally {
      setSummarizing(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await documentService.remove(id);
      toast.success('Document deleted.');
      navigate('/knowledge-base');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete this document.'));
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
      toast.success('Document updated.');
      setEditOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update this document.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label="Loading document…" />;
  if (error || !doc) {
    return (
      <div className="page">
        <EmptyState icon={FileX} title="Document not found" message={error || 'This document may have been removed.'} />
      </div>
    );
  }

  return (
    <div className="page">
      <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>
        Back
      </Button>

      <div className="page-header" style={{ marginTop: 16 }}>
        <div>
          <h1>{doc.title}</h1>
          <p className="page-subtitle">{doc.description}</p>
        </div>
        {(canEdit || isAdmin) ? (
          <div className="row">
            {canEdit ? (
              <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
                Edit
              </Button>
            ) : null}
            {isAdmin && !isDirectoryDocument ? (
              <Button variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2">
        <div className="stack">
          <Card>
            <h2>Document Details</h2>
            <div className="stack" style={{ gap: 8 }}>
              <div className="row-between">
                <span className="text-muted">Status</span>
                <Badge tone={STATUS_TONE[doc.status] || 'default'}>{doc.status}</Badge>
              </div>
              <div className="row-between">
                <span className="text-muted">Visibility</span>
                <span className="row">
                  {doc.visibility === 'restricted' ? <Lock size={14} /> : <Globe2 size={14} />}
                  {doc.visibility}
                </span>
              </div>
              <div className="row-between">
                <span className="text-muted">Category</span>
                <span>{doc.category?.name || 'Uncategorized'}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">File</span>
                <span>
                  {doc.file_name} ({formatFileSize(doc.file_size)})
                </span>
              </div>
              <div className="row-between">
                <span className="text-muted">Source</span>
                <span>{doc.source === 'directory' ? 'Knowledge Directory' : 'Uploaded'}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">Uploaded by</span>
                <span>{doc.uploader?.full_name || 'System Indexer'}</span>
              </div>
              <div className="row-between">
                <span className="text-muted">Uploaded on</span>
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
            <h2>Document Content</h2>
            {doc.content_text ? (
              <div
                style={{
                  whiteSpace: 'pre-wrap',
                  maxHeight: 420,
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
              <p className="text-muted">No extracted text available yet.</p>
            )}
          </Card>

          <Card>
            <div className="row-between">
              <h2>Summary</h2>
              <Button icon={Sparkles} onClick={handleSummarize} loading={summarizing}>
                Summarize
              </Button>
            </div>
            {summary ? (
              <div>
                {summary.is_fallback ? (
                  <Badge tone="warning">Retrieval-only mode</Badge>
                ) : (
                  <Badge tone="info">AI-generated</Badge>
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
              <p className="text-muted">Click "Summarize" to generate an AI summary of this document.</p>
            )}
          </Card>
        </div>

        <Card>
          <h2>Related & Recommended Documents</h2>
          <RecommendedList items={recommendations} />
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete document"
        message={`Are you sure you want to delete "${doc.title}"? This cannot be undone.`}
        confirmLabel="Delete"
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
