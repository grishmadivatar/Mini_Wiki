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
import { useToast } from '../components/common/ToastProvider.jsx';
import categoryService from '../services/categoryService';
import { getErrorMessage, formatDate } from '../utils/helpers';
import { ROLES } from '../utils/constants';

export function Categories() {
  const { user } = useAuth();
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
      setError(getErrorMessage(err, 'Could not load categories.'));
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
      setFormError('Category name is required.');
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
        toast.success('Category updated.');
      } else {
        const created = await categoryService.create({ name: name.trim(), description: description.trim() });
        setCategories((prev) => [...prev, created]);
        toast.success('Category created.');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save category.'));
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
      toast.success('Category deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete category.'));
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
            <FolderKanban size={22} /> Categories
          </h1>
          <p className="page-subtitle">Browse document categories across the knowledge base.</p>
        </div>
        {isAdmin ? (
          <Button icon={Plus} onClick={openCreate}>
            New Category
          </Button>
        ) : null}
      </div>

      {loading ? (
        <Spinner center label="Loading categories…" />
      ) : error ? (
        <EmptyState icon={FolderX} title="Something went wrong" message={error} />
      ) : categories.length === 0 ? (
        <EmptyState icon={FolderX} title="No categories yet" message="Create a category to organize documents." />
      ) : (
        <div className="grid grid-cols-3">
          {categories.map((category) => (
            <Card key={category.id}>
              <div className="row-between">
                <h3>{category.name}</h3>
                <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                  {category.article_count ?? 0} articles · {category.document_count} docs
                </span>
              </div>
              <p className="text-muted">{category.description || 'No description provided.'}</p>
              <p className="text-muted" style={{ fontSize: '0.78rem' }}>
                Created {formatDate(category.created_at)}
              </p>
              <div className="row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
                <Link to={`/articles?category_id=${category.id}`}>
                  <Button variant="secondary" icon={ArrowRight}>
                    Browse Articles
                  </Button>
                </Link>
                {isAdmin ? (
                  <>
                    <Button variant="secondary" icon={Pencil} onClick={() => openEdit(category)}>
                      Edit
                    </Button>
                    <Button variant="danger" icon={Trash2} onClick={() => setDeleteTarget(category)}>
                      Delete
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
        title={editingCategory ? 'Edit Category' : 'New Category'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <FormField label="Name" required error={formError} htmlFor="category-name">
            <Input id="category-name" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label="Description" htmlFor="category-description">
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
        title="Delete category"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Documents in this category will become uncategorized.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default Categories;
