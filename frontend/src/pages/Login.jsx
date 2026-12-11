import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { BookMarked, LogIn } from 'lucide-react';
import FormField, { Input, Select } from '../components/common/FormField.jsx';
import Button from '../components/common/Button.jsx';
import LanguageSelector from '../components/common/LanguageSelector.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Login() {
  const { login } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const next = {};
    if (!email.trim()) next.email = t('auth.emailRequired');
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = t('auth.emailInvalid');
    if (!password) next.password = t('auth.passwordRequired');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function resolveDestination(actualRole) {
    const requestedPath = location.state?.from?.pathname;
    if (actualRole === ROLES.ADMIN) {
      return requestedPath && requestedPath !== '/login' ? requestedPath : '/admin';
    }
    if (actualRole === ROLES.EDITOR) {
      if (requestedPath && !requestedPath.startsWith('/admin') && requestedPath !== '/login') {
        return requestedPath;
      }
      return '/editor';
    }
    return '/dashboard';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const data = await login(email.trim(), password, role || undefined);
      const actualRole = (data?.user?.role || '').toLowerCase();
      toast.success(t('auth.signedInAs', { role: t(`roles.${actualRole}`) }));
      navigate(resolveDestination(actualRole), { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, t('auth.loginError')));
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
        <h2>{t('auth.signInTitle')}</h2>
        <p className="text-muted">{t('auth.signInSubtitle')}</p>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label={t('auth.email')} required error={errors.email} htmlFor="login-email">
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </FormField>
          <FormField label={t('auth.password')} required error={errors.password} htmlFor="login-password">
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </FormField>
          <FormField
            label={t('auth.role')}
            htmlFor="login-role"
            hint={t('auth.roleLoginHint')}
          >
            <Select id="login-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">{t('roles.autoRole')}</option>
              <option value={ROLES.ADMIN}>{t('roles.admin')}</option>
              <option value={ROLES.EDITOR}>{t('roles.editor')}</option>
              <option value={ROLES.VIEWER}>{t('roles.viewer')}</option>
            </Select>
          </FormField>
          <Button type="submit" icon={LogIn} loading={submitting} className="auth-card__submit">
            {t('auth.signIn')}
          </Button>
        </form>
        <div className="auth-card__footer">
          {t('auth.noAccount')} <Link to="/register">{t('auth.createOne')}</Link>
          <div style={{ marginTop: 8 }}>
            <Link to="/dashboard">{t('auth.continueViewer')}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
