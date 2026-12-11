import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookMarked, UserPlus } from 'lucide-react';
import FormField, { Input, Select } from '../components/common/FormField.jsx';
import Button from '../components/common/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import { getErrorMessage } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Register() {
  const { register } = useAuth();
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
    if (!fullName.trim()) next.fullName = 'Full name is required.';
    if (!email.trim()) next.email = 'Email is required.';
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Password is required.';
    else if (password.length < 8) next.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.';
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
        toast.info('Account created as Viewer. Admin access is pending Admin approval.');
        navigate('/dashboard', { replace: true });
      } else if (actualRole === ROLES.ADMIN) {
        toast.success('Admin account created! Welcome to Mini Wiki.');
        navigate('/admin', { replace: true });
      } else if (actualRole === ROLES.EDITOR) {
        toast.success('Editor account created! Welcome to Mini Wiki.');
        navigate('/editor', { replace: true });
      } else {
        toast.success('Account created! Welcome to Mini Wiki.');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create your account.'));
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
        <h2>Create your account</h2>
        <p className="text-muted">Join your organization's knowledge base portal.</p>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Name" required error={errors.fullName} htmlFor="register-name">
            <Input id="register-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </FormField>
          <FormField label="Email" required error={errors.email} htmlFor="register-email">
            <Input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </FormField>
          <FormField
            label="Role"
            required
            htmlFor="register-role"
            hint={
              role === ROLES.ADMIN
                ? 'Admin accounts require approval from an authorized Admin before Admin privileges are granted.'
                : 'Select the role for your account.'
            }
          >
            <Select id="register-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value={ROLES.VIEWER}>Viewer</option>
              <option value={ROLES.EDITOR}>Editor</option>
              <option value={ROLES.ADMIN}>Admin (Requires Admin Approval)</option>
            </Select>
          </FormField>
          <FormField label="Password" required error={errors.password} htmlFor="register-password">
            <Input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </FormField>
          <FormField
            label="Confirm Password"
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
            Create Account
          </Button>
        </form>
        <div className="auth-card__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}

export default Register;
