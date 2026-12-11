import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Pencil, Trash2, FolderX, ArrowRight } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal, { ConfirmDialog } from '../components/common/Modal.jsx';
import FormField, { Input, Textarea } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import categoryService from '../services/categoryService';
import { getErrorMessage, formatDate } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Categories() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isAdmin = user?.role === ROLES.ADMIN;
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await categoryService.list();
      setCategories(res);
    } catch (err) {
      setError(getErrorMessage(err, t('categories.loadError')));
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(category) {
    setEditingCategory(category);
    setName(category.name);
    setDescription(category.description || '');
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(t('categories.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      if (editingCategory) {
        const updated = await categoryService.update(editingCategory.id, {
          name: name.trim(),
          description: description.trim(),
        });
        setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        toast.success(t('categories.updatedToast'));
      } else {
        const created = await categoryService.create({ name: name.trim(), description: description.trim() });
        setCategories((prev) => [...prev, created]);
        toast.success(t('categories.createdToast'));
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t('categories.saveError')));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await categoryService.remove(deleteTarget.id);
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success(t('categories.deletedToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('categories.deleteError')));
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
            <FolderKanban size={22} /> {t('categories.title')}
          </h1>
          <p className="page-subtitle">{t('categories.subtitle')}</p>
        </div>
        {isAdmin ? (
          <Button icon={Plus} onClick={openCreate}>
            {t('categories.newCategory')}
          </Button>
        ) : null}
      </div>

      {loading ? (
        <Spinner center label={t('categories.loading')} />
      ) : error ? (
        <EmptyState icon={FolderX} title={t('app.somethingWrong')} message={error} />
      ) : categories.length === 0 ? (
        <EmptyState icon={FolderX} title={t('categories.emptyTitle')} message={t('categories.emptyMsg')} />
      ) : (
        <div className="grid grid-cols-3">
          {categories.map((category) => (
            <Card key={category.id}>
              <div className="row-between">
                <h3>{category.name}</h3>
                <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                  {t('categories.counts', {
                    articles: category.article_count ?? 0,
                    docs: category.document_count,
                  })}
                </span>
              </div>
              <p className="text-muted">{category.description || t('categories.noDesc')}</p>
              <p className="text-muted" style={{ fontSize: '0.78rem' }}>
                {t('categories.createdOn', { date: formatDate(category.created_at) })}
              </p>
              <div className="row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
                <Link to={`/articles?category_id=${category.id}`}>
                  <Button variant="secondary" icon={ArrowRight}>
                    {t('categories.browseArticles')}
                  </Button>
                </Link>
                {isAdmin ? (
                  <>
                    <Button variant="secondary" icon={Pencil} onClick={() => openEdit(category)}>
                      {t('app.edit')}
                    </Button>
                    <Button variant="danger" icon={Trash2} onClick={() => setDeleteTarget(category)}>
                      {t('app.delete')}
                    </Button>
                  </>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingCategory ? t('categories.editCategory') : t('categories.newCategory')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              {t('app.cancel')}
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {t('app.save')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <FormField label={t('auth.name')} required error={formError} htmlFor="category-name">
            <Input id="category-name" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label={t('kb.descriptionLabel')} htmlFor="category-description">
            <Textarea
              id="category-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('categories.deleteTitle')}
        message={t('categories.deleteMsg', { name: deleteTarget?.name })}
        confirmLabel={t('app.delete')}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default Categories;
