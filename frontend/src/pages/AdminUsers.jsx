import React, { useEffect, useState } from 'react';
import { Users, Trash2, UserPlus, Check, X } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal, { ConfirmDialog } from '../components/common/Modal.jsx';
import FormField, { Input, Select } from '../components/common/FormField.jsx';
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

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState(ROLES.VIEWER);
  const [newPassword, setNewPassword] = useState('');
  const [createErrors, setCreateErrors] = useState({});
  const [creating, setCreating] = useState(false);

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

  function openCreateModal() {
    setNewName('');
    setNewEmail('');
    setNewRole(ROLES.VIEWER);
    setNewPassword('');
    setCreateErrors({});
    setCreateOpen(true);
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    const errs = {};
    if (!newName.trim()) errs.name = 'Name is required.';
    if (!newEmail.trim()) errs.email = 'Email is required.';
    else if (!/^\S+@\S+\.\S+$/.test(newEmail.trim())) errs.email = 'Enter a valid email.';
    if (newPassword && newPassword.length < 6) errs.password = 'Password must be at least 6 characters.';
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setCreating(true);
    try {
      const created = await adminService.createUser({
        name: newName.trim(),
        email: newEmail.trim(),
        role: newRole,
        ...(newPassword ? { password: newPassword } : {}),
      });
      setUsers((prev) => [created, ...prev]);
      toast.success(`User "${created.full_name}" created as ${created.role}.`);
      setCreateOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create user.'));
    } finally {
      setCreating(false);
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

  async function handleApproveRole(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.approveUserRole(user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Approved ${updated.full_name} as ${updated.role.toUpperCase()}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not approve role request.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRejectRole(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.rejectUserRole(user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.info(`Rejected pending role request for ${updated.full_name}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not reject role request.'));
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
          <p className="page-subtitle">Create users and manage ADMIN / EDITOR / VIEWER access roles.</p>
        </div>
        <Button icon={UserPlus} onClick={openCreateModal}>
          Create User
        </Button>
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
                <th>Approval</th>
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
                      <option value={ROLES.VIEWER}>VIEWER</option>
                      <option value={ROLES.EDITOR}>EDITOR</option>
                      <option value={ROLES.ADMIN}>ADMIN</option>
                    </Select>
                  </td>
                  <td>
                    {u.approval_status === 'pending' && u.requested_role ? (
                      <div className="row" style={{ gap: 6 }}>
                        <Badge tone="warning">Pending {u.requested_role.toUpperCase()}</Badge>
                        <Button
                          variant="secondary"
                          icon={Check}
                          disabled={updatingId === u.id}
                          onClick={() => handleApproveRole(u)}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          icon={X}
                          disabled={updatingId === u.id}
                          onClick={() => handleRejectRole(u)}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <Badge tone={u.approval_status === 'rejected' ? 'danger' : 'default'}>
                        {u.approval_status || 'approved'}
                      </Badge>
                    )}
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

      <Modal
        open={createOpen}
        title="Create User"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={handleCreateUser} loading={creating}>
              Create User
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateUser} noValidate>
          <FormField label="Name" required error={createErrors.name} htmlFor="new-user-name">
            <Input id="new-user-name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </FormField>
          <FormField label="Email" required error={createErrors.email} htmlFor="new-user-email">
            <Input id="new-user-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          </FormField>
          <FormField label="Role" required htmlFor="new-user-role">
            <Select id="new-user-role" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              <option value={ROLES.VIEWER}>VIEWER (Read-only)</option>
              <option value={ROLES.EDITOR}>EDITOR (Create &amp; Edit Articles)</option>
              <option value={ROLES.ADMIN}>ADMIN (Full Governance)</option>
            </Select>
          </FormField>
          <FormField
            label="Password"
            error={createErrors.password}
            htmlFor="new-user-password"
            hint="Optional for simplified creation; required if user will sign in with password"
          >
            <Input
              id="new-user-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </FormField>
        </form>
      </Modal>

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
