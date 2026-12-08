import React, { useEffect, useState } from 'react';
import { Users, Trash2 } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import { Select } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import adminService from '../services/adminService';
import { getErrorMessage, formatDate } from '../utils/helpers';
import { ROLES } from '../utils/constants';
import './AdminDashboard.css';

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.listUsers();
      setUsers(res);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRoleChange(user, role) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.updateUser(user.id, { role });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`${updated.full_name}'s role updated to ${role}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update role.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleToggleActive(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.updateUser(user.id, { is_active: !user.is_active });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`${updated.full_name} is now ${updated.is_active ? 'active' : 'inactive'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update user status.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      toast.success('User deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete user.'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>
            <Users size={22} /> User Management
          </h1>
          <p className="page-subtitle">Manage roles and access for all platform users.</p>
        </div>
      </div>

      {loading ? (
        <Spinner center label="Loading users…" />
      ) : error ? (
        <EmptyState title="Something went wrong" message={error} />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" message="Registered users will show up here." />
      ) : (
        <Card>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.full_name}</td>
                  <td className="text-muted">{u.email}</td>
                  <td>
                    <Select
                      value={u.role}
                      disabled={updatingId === u.id || u.id === currentUser?.id}
                      onChange={(e) => handleRoleChange(u, e.target.value)}
                      style={{ width: 140 }}
                    >
                      <option value={ROLES.EMPLOYEE}>employee</option>
                      <option value={ROLES.ADMIN}>admin</option>
                    </Select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="row"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                      disabled={updatingId === u.id || u.id === currentUser?.id}
                      onClick={() => handleToggleActive(u)}
                    >
                      <Badge tone={u.is_active ? 'success' : 'danger'}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </button>
                  </td>
                  <td className="text-muted">{formatDate(u.created_at)}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`Delete ${u.full_name}`}
                      className="row"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-danger)' }}
                      disabled={u.id === currentUser?.id}
                      onClick={() => setDeleteTarget(u)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete user"
        message={`Are you sure you want to delete "${deleteTarget?.full_name}"? This cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default AdminUsers;
