import React from 'react';
import DocumentCard from '../documents/DocumentCard.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { FileX } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation.js';

export function RecentDocumentsList({ documents }) {
  const { t } = useTranslation();
  if (!documents || documents.length === 0) {
    return <EmptyState icon={FileX} title={t('dashboard.noDocumentsTitle')} message={t('dashboard.noDocumentsMsg')} />;
  }
  return (
    <div className="stack">
      {documents.map((doc) => (
        <DocumentCard key={doc.id} document={doc} />
      ))}
    </div>
  );
}

export default RecentDocumentsList;
