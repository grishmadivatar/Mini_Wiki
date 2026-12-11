import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookMarked, UserPlus } from 'lucide-react';
import FormField, { Input, Select } from '../components/common/FormField.jsx';
import Button from '../components/common/Button.jsx';
import LanguageSelector from '../components/common/LanguageSelector.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Register() {
  const { register } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(ROLES.VIEWER);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    if (!fullName.trim()) next.fullName = t('auth.nameRequired');
    if (!email.trim()) next.email = t('auth.emailRequired');
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = t('auth.emailInvalid');
    if (!password) next.password = t('auth.passwordRequired');
    else if (password.length < 8) next.password = t('auth.passwordMin');
    if (confirmPassword !== password) next.confirmPassword = t('auth.passwordsMismatch');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const data = await register(email.trim(), fullName.trim(), password, role);
      const createdUser = data?.user;
      const actualRole = (createdUser?.role || '').toLowerCase();

      if (createdUser?.approval_status === 'pending') {
        toast.info(t('auth.pendingAdminToast'));
        navigate('/dashboard', { replace: true });
      } else if (actualRole === ROLES.ADMIN) {
        toast.success(t('auth.adminCreatedToast'));
        navigate('/admin', { replace: true });
      } else if (actualRole === ROLES.EDITOR) {
        toast.success(t('auth.editorCreatedToast'));
        navigate('/editor', { replace: true });
      } else {
        toast.success(t('auth.viewerCreatedToast'));
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t('auth.registerError')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <div className="auth-card__brand" style={{ marginBottom: 0 }}>
            <BookMarked size={26} />
            {t('app.brand')}
          </div>
          <LanguageSelector compact />
        </div>
        <h2>{t('auth.createAccountTitle')}</h2>
        <p className="text-muted">{t('auth.createAccountSubtitle')}</p>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label={t('auth.name')} required error={errors.fullName} htmlFor="register-name">
            <Input id="register-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </FormField>
          <FormField label={t('auth.email')} required error={errors.email} htmlFor="register-email">
            <Input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </FormField>
          <FormField
            label={t('auth.role')}
            required
            htmlFor="register-role"
            hint={
              role === ROLES.ADMIN
                ? t('auth.roleAdminApprovalHint')
                : t('auth.roleRegisterHint')
            }
          >
            <Select id="register-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value={ROLES.VIEWER}>{t('roles.viewerOption')}</option>
              <option value={ROLES.EDITOR}>{t('roles.editorOption')}</option>
              <option value={ROLES.ADMIN}>{t('roles.adminApprovalOption')}</option>
            </Select>
          </FormField>
          <FormField label={t('auth.password')} required error={errors.password} htmlFor="register-password">
            <Input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </FormField>
          <FormField
            label={t('auth.confirmPassword')}
            required
            error={errors.confirmPassword}
            htmlFor="register-confirm"
          >
            <Input
              id="register-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </FormField>
          <Button type="submit" icon={UserPlus} loading={submitting} className="auth-card__submit">
            {t('auth.createAccount')}
          </Button>
        </form>
        <div className="auth-card__footer">
          {t('auth.hasAccount')} <Link to="/login">{t('auth.signIn')}</Link>
        </div>
      </div>
    </div>
  );
}

export default Register;
