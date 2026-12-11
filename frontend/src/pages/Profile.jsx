import React, { useState } from 'react';
import { User, Save } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import FormField, { Input } from '../components/common/FormField.jsx';
import LanguageSelector from '../components/common/LanguageSelector.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import authService from '../services/authService';
import { getErrorMessage, formatDate } from '../utils/helpers';

export function Profile() {
  const { user, updateUser } = useAuth();
  const { t, source, detectedState, currentLanguageMeta } = useTranslation();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!fullName.trim()) {
      setError(t('auth.nameRequired'));
      return;
    }
    setError('');
    setSaving(true);
    try {
      const updated = await authService.updateProfile(fullName.trim());
      updateUser(updated);
      toast.success(t('profile.updatedToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('profile.updateError')));
    } finally {
      setSaving(false);
    }
  }

  const sourceLabel =
    source === 'manual'
      ? t('language.sourceManual')
      : source === 'auto'
        ? t('language.sourceAuto')
        : t('language.sourceDefault');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <User size={22} /> {t('profile.title')}
          </h1>
          <p className="page-subtitle">{t('profile.subtitle')}</p>
        </div>
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <h2>{t('profile.editDetails')}</h2>
          <form onSubmit={handleSubmit}>
            <FormField label={t('auth.fullName')} required error={error} htmlFor="profile-name">
              <Input id="profile-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </FormField>
            <Button type="submit" icon={Save} loading={saving}>
              {t('kb.saveChanges')}
            </Button>
          </form>
        </Card>

        <Card>
          <h2>{t('profile.accountInfo')}</h2>
          <div className="stack" style={{ gap: 8 }}>
            <div className="row-between">
              <span className="text-muted">{t('auth.email')}</span>
              <span>{user?.email}</span>
            </div>
            <div className="row-between">
              <span className="text-muted">{t('auth.role')}</span>
              <Badge tone={user?.role === 'admin' ? 'info' : 'default'}>
                {user?.role ? t(`roles.${user.role}`) : ''}
              </Badge>
            </div>
            <div className="row-between">
              <span className="text-muted">{t('admin.statusCol')}</span>
              <Badge tone={user?.is_active ? 'success' : 'danger'}>
                {user?.is_active ? t('admin.active') : t('admin.inactive')}
              </Badge>
            </div>
            <div className="row-between">
              <span className="text-muted">{t('profile.memberSince')}</span>
              <span>{formatDate(user?.created_at)}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card style={{ marginTop: 20 }}>
        <h2>{t('language.sectionTitle')}</h2>
        <div className="stack" style={{ gap: 12 }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <span className="text-muted">{t('language.currentLanguage')}</span>
            <LanguageSelector showDetectButton />
          </div>
          <div className="row-between">
            <span className="text-muted">{t('language.preferenceSource')}</span>
            <Badge tone={source === 'manual' ? 'info' : 'default'}>
              {sourceLabel} ({currentLanguageMeta?.nativeName})
            </Badge>
          </div>
          <div className="row-between">
            <span className="text-muted">{t('language.detectedRegion')}</span>
            <span>{detectedState || t('language.notDetected')}</span>
          </div>
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            {t('language.note')}
          </p>
        </div>
      </Card>
    </div>
  );
}

export default Profile;
