import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';
import FormField, { Input, Textarea, Select } from '../common/FormField.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';

export function EditDocumentModal({ open, document: doc, categories, onClose, onSave, saving }) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(doc?.title || '');
  const [description, setDescription] = useState(doc?.description || '');
  const [categoryId, setCategoryId] = useState(doc?.category?.id || '');
  const [tags, setTags] = useState((doc?.tags || []).join(', '));
  const [visibility, setVisibility] = useState(doc?.visibility || 'public');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && doc) {
      setTitle(doc.title || '');
      setDescription(doc.description || '');
      setCategoryId(doc.category?.id || '');
      setTags((doc.tags || []).join(', '));
      setVisibility(doc.visibility || 'public');
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, doc]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('kb.titleRequired'));
      return;
    }
    setError('');
    onSave({
      title: title.trim(),
      description: description.trim(),
      category_id: categoryId || null,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      visibility,
    });
  }

  return (
    <Modal
      open={open}
      title={t('kb.editDocTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('app.cancel')}
          </Button>
          <Button onClick={handleSubmit} loading={saving}>
            {t('kb.saveChanges')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <FormField label={t('kb.titleLabel')} required error={error} htmlFor="edit-doc-title">
          <Input id="edit-doc-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </FormField>
        <FormField label={t('kb.descriptionLabel')} htmlFor="edit-doc-description">
          <Textarea
            id="edit-doc-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>
        <FormField label={t('kb.category')} htmlFor="edit-doc-category">
          <Select id="edit-doc-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">{t('kb.uncategorized')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('kb.visibility')} htmlFor="edit-doc-visibility">
          <Select id="edit-doc-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="public">{t('kb.publicOption')}</option>
            <option value="restricted">{t('kb.restrictedOption')}</option>
          </Select>
        </FormField>
        <FormField label={t('kb.tagsLabel')} htmlFor="edit-doc-tags" hint={t('kb.tagsHint')}>
          <Input id="edit-doc-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
        </FormField>
      </form>
    </Modal>
  );
}

export default EditDocumentModal;
