import React from 'react';
import DocumentCard from '../documents/DocumentCard.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { FileX } from 'lucide-react';

export function RecentDocumentsList({ documents }) {
  if (!documents || documents.length === 0) {
    return <EmptyState icon={FileX} title="No documents yet" message="Recently added documents will show up here." />;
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
