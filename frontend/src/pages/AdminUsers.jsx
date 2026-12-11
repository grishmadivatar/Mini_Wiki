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
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import adminService from '../services/adminService';
import { getErrorMessage, formatDate } from '../utils/helpers';
import { ROLES } from '../utils/constants';
import './AdminDashboard.css';

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { t } = useTranslation();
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
      setError(getErrorMessage(err, t('admin.loadUsersError')));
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
    if (!newName.trim()) errs.name = t('auth.nameRequired');
    if (!newEmail.trim()) errs.email = t('auth.emailRequired');
    else if (!/^\S+@\S+\.\S+$/.test(newEmail.trim())) errs.email = t('auth.emailInvalid');
    if (newPassword && newPassword.length < 6) errs.password = t('auth.passwordMin6');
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
      toast.success(
        t('admin.userCreatedToast', {
          name: created.full_name,
          role: t(`roles.${created.role}`),
        })
      );
      setCreateOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.userCreateError')));
    } finally {
      setCreating(false);
    }
  }

  async function handleRoleChange(user, role) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.updateUser(user.id, { role });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(t('admin.roleUpdatedToast', { name: updated.full_name, role: t(`roles.${role}`) }));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.roleUpdateError')));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleToggleActive(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.updateUser(user.id, { is_active: !user.is_active });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(
        t('admin.statusUpdatedToast', {
          name: updated.full_name,
          status: updated.is_active ? t('admin.active') : t('admin.inactive'),
        })
      );
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.statusUpdateError')));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleApproveRole(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.approveUserRole(user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(
        t('admin.approvedToast', {
          name: updated.full_name,
          role: t(`roles.${updated.role}`),
        })
      );
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.approveError')));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleRejectRole(user) {
    setUpdatingId(user.id);
    try {
      const updated = await adminService.rejectUserRole(user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.info(t('admin.rejectedToast', { name: updated.full_name }));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.rejectError')));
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
      toast.success(t('admin.userDeletedToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('admin.userDeleteError')));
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
            <Users size={22} /> {t('admin.usersTitle')}
          </h1>
          <p className="page-subtitle">{t('admin.usersSubtitle')}</p>
        </div>
        <Button icon={UserPlus} onClick={openCreateModal}>
          {t('admin.createUser')}
        </Button>
      </div>

      {loading ? (
        <Spinner center label={t('admin.loadingUsers')} />
      ) : error ? (
        <EmptyState title={t('app.somethingWrong')} message={error} />
      ) : users.length === 0 ? (
        <EmptyState title={t('admin.noUsersTitle')} message={t('admin.noUsersMsg')} />
      ) : (
        <Card>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('auth.name')}</th>
                <th>{t('auth.email')}</th>
                <th>{t('auth.role')}</th>
                <th>{t('admin.approvalCol')}</th>
                <th>{t('admin.statusCol')}</th>
                <th>{t('admin.joinedCol')}</th>
                <th>{t('admin.actionsCol')}</th>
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
                      <option value={ROLES.VIEWER}>{t('roles.viewer')}</option>
                      <option value={ROLES.EDITOR}>{t('roles.editor')}</option>
                      <option value={ROLES.ADMIN}>{t('roles.admin')}</option>
                    </Select>
                  </td>
                  <td>
                    {u.approval_status === 'pending' && u.requested_role ? (
                      <div className="row" style={{ gap: 6 }}>
                        <Badge tone="warning">
                          {t('admin.pendingRole', { role: t(`roles.${u.requested_role}`) })}
                        </Badge>
                        <Button
                          variant="secondary"
                          icon={Check}
                          disabled={updatingId === u.id}
                          onClick={() => handleApproveRole(u)}
                        >
                          {t('admin.approve')}
                        </Button>
                        <Button
                          variant="danger"
                          icon={X}
                          disabled={updatingId === u.id}
                          onClick={() => handleRejectRole(u)}
                        >
                          {t('admin.reject')}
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
                        {u.is_active ? t('admin.active') : t('admin.inactive')}
                      </Badge>
                    </button>
                  </td>
                  <td className="text-muted">{formatDate(u.created_at)}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`${t('app.delete')} ${u.full_name}`}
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
        title={t('admin.createUser')}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              {t('app.cancel')}
            </Button>
            <Button onClick={handleCreateUser} loading={creating}>
              {t('admin.createUser')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateUser} noValidate>
          <FormField label={t('auth.name')} required error={createErrors.name} htmlFor="new-user-name">
            <Input id="new-user-name" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </FormField>
          <FormField label={t('auth.email')} required error={createErrors.email} htmlFor="new-user-email">
            <Input id="new-user-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          </FormField>
          <FormField label={t('auth.role')} required htmlFor="new-user-role">
            <Select id="new-user-role" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
              <option value={ROLES.VIEWER}>{t('roles.viewer')}</option>
              <option value={ROLES.EDITOR}>{t('roles.editor')}</option>
              <option value={ROLES.ADMIN}>{t('roles.admin')}</option>
            </Select>
          </FormField>
          <FormField
            label={t('auth.password')}
            error={createErrors.password}
            htmlFor="new-user-password"
            hint={t('admin.passwordHint')}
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
        title={t('admin.deleteUserTitle')}
        message={t('admin.deleteUserMsg', { name: deleteTarget?.full_name })}
        confirmLabel={t('app.delete')}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default AdminUsers;
