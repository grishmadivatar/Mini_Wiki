import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import { useTranslation } from '../hooks/useTranslation.js';

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="page spinner-center" style={{ flexDirection: 'column' }}>
      <EmptyState icon={Compass} title={t('notFound.title')} message={t('notFound.message')} />
      <Link to="/dashboard">
        <Button>{t('notFound.backDashboard')}</Button>
      </Link>
    </div>
  );
}

export default NotFound;
