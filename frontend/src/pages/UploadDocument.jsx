import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, RefreshCw } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import UploadForm from '../components/documents/UploadForm.jsx';
import { useToast } from '../components/common/ToastProvider.jsx';
import documentService from '../services/documentService';
import categoryService from '../services/categoryService';
import { getErrorMessage } from '../utils/helpers';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { ROLES } from '../utils/constants';

const STATUS_TONE = {
  processed: 'success',
  processing: 'warning',
  uploaded: 'info',
  failed: 'danger',
};

export function UploadDocument() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedDoc, setUploadedDoc] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  async function handleSubmit(formData) {
    setSubmitting(true);
    try {
      const doc = await documentService.upload(formData);
      setUploadedDoc(doc);
      toast.success(t('upload.successToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('upload.errorToast')));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefreshStatus() {
    if (!uploadedDoc) return;
    setRefreshing(true);
    try {
      const doc = await documentService.get(uploadedDoc.id);
      setUploadedDoc(doc);
    } catch (err) {
      toast.error(getErrorMessage(err, t('upload.refreshError')));
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <UploadCloud size={22} /> {t('upload.title')}
          </h1>
          <p className="page-subtitle">
            {t('upload.subtitle')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <UploadForm
            categories={categories}
            onSubmit={handleSubmit}
            submitting={submitting}
            canSetRestricted={user?.role === ROLES.ADMIN}
          />
        </Card>

        <Card>
          <h2>{t('upload.processingStatus')}</h2>
          {uploadedDoc ? (
            <div className="stack">
              <div className="row-between">
                <span>{uploadedDoc.title}</span>
                <Badge tone={STATUS_TONE[uploadedDoc.status] || 'default'}>{uploadedDoc.status}</Badge>
              </div>
              {uploadedDoc.status === 'failed' && uploadedDoc.processing_error ? (
                <div className="field-error">{uploadedDoc.processing_error}</div>
              ) : null}
              <div className="row">
                <Button variant="secondary" icon={RefreshCw} onClick={handleRefreshStatus} loading={refreshing}>
                  {t('upload.refreshStatus')}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => navigate(`/knowledge-base/${uploadedDoc.id}`)}
                >
                  {t('upload.viewDocument')}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-muted">{t('upload.emptyStatus')}</p>
          )}
        </Card>
      </div>
    </div>
  );
}

export default UploadDocument;
