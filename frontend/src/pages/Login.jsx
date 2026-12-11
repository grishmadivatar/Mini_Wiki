import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { BookMarked, LogIn } from 'lucide-react';
import FormField, { Input, Select } from '../components/common/FormField.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Login() {
  const { login } = useAuth();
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
    if (!email.trim()) next.email = 'Email is required.';
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';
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
      toast.success(`Signed in as ${actualRole.toUpperCase()}.`);
      navigate(resolveDestination(actualRole), { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid email, password, or role.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__brand">
          <BookMarked size={26} />
          Mini Wiki
        </div>
        <h2>Sign in to your account</h2>
        <p className="text-muted">Admin and Editor sign-in for knowledge base management.</p>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Email" required error={errors.email} htmlFor="login-email">
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </FormField>
          <FormField label="Password" required error={errors.password} htmlFor="login-password">
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </FormField>
          <FormField
            label="Role"
            htmlFor="login-role"
            hint="Verified against your assigned account role on the server."
          >
            <Select id="login-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Auto (Use Assigned Account Role)</option>
              <option value={ROLES.ADMIN}>Admin</option>
              <option value={ROLES.EDITOR}>Editor</option>
              <option value={ROLES.VIEWER}>Viewer</option>
            </Select>
          </FormField>
          <Button type="submit" icon={LogIn} loading={submitting} className="auth-card__submit">
            Sign In
          </Button>
        </form>
        <div className="auth-card__footer">
          Don't have an account? <Link to="/register">Create one</Link>
          <div style={{ marginTop: 8 }}>
            <Link to="/dashboard">Continue as Public Viewer →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
