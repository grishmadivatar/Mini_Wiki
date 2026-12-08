import React, { useState } from 'react';
import { User, Save } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import FormField, { Input } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import authService from '../services/authService';
import { getErrorMessage, formatDate } from '../utils/helpers';

export function Profile() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const updated = await authService.updateProfile(fullName.trim());
      updateUser(updated);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update your profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <User size={22} /> Profile
          </h1>
          <p className="page-subtitle">View and manage your account information.</p>
        </div>
      </div>

      <div className="grid grid-cols-2">
        <Card>
          <h2>Edit Details</h2>
          <form onSubmit={handleSubmit}>
            <FormField label="Full Name" required error={error} htmlFor="profile-name">
              <Input id="profile-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </FormField>
            <Button type="submit" icon={Save} loading={saving}>
              Save Changes
            </Button>
          </form>
        </Card>

        <Card>
          <h2>Account Information</h2>
          <div className="stack" style={{ gap: 8 }}>
            <div className="row-between">
              <span className="text-muted">Email</span>
              <span>{user?.email}</span>
            </div>
            <div className="row-between">
              <span className="text-muted">Role</span>
              <Badge tone={user?.role === 'admin' ? 'info' : 'default'}>{user?.role}</Badge>
            </div>
            <div className="row-between">
              <span className="text-muted">Status</span>
              <Badge tone={user?.is_active ? 'success' : 'danger'}>
                {user?.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <div className="row-between">
              <span className="text-muted">Member since</span>
              <span>{formatDate(user?.created_at)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default Profile;
