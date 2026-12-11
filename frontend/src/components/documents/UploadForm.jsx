import React, { useRef, useState } from 'react';
import { UploadCloud, FileText } from 'lucide-react';
import FormField, { Input, Textarea, Select } from '../common/FormField.jsx';
import Button from '../common/Button.jsx';
import { formatFileSize } from '../../utils/helpers';
import { useTranslation } from '../../hooks/useTranslation.js';
import './UploadForm.css';

export function UploadForm({ categories, onSubmit, submitting, canSetRestricted = false }) {
  const { t } = useTranslation();
  const visibilityOptions = [
    { value: 'public', label: t('kb.publicOption') },
    { value: 'restricted', label: t('kb.restrictedOption') },
  ];
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tags, setTags] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [dragOver, setDragOver] = useState(false);
  const [errors, setErrors] = useState({});

  function pickFile(nextFile) {
    setFile(nextFile);
    if (nextFile && !title) {
      setTitle(nextFile.name.replace(/\.[^/.]+$/, ''));
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) pickFile(dropped);
  }

  function validate() {
    const next = {};
    if (!file) next.file = t('upload.fileRequired');
    if (!title.trim()) next.title = t('kb.titleRequired');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim());
    if (description.trim()) formData.append('description', description.trim());
    if (categoryId) formData.append('category_id', categoryId);
    if (tags.trim()) formData.append('tags', tags.trim());
    formData.append('visibility', visibility);
    onSubmit(formData);
  }

  return (
    <form className="upload-form" onSubmit={handleSubmit}>
      <div
        className={`upload-form__dropzone ${dragOver ? 'upload-form__dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        {file ? (
          <>
            <FileText size={28} />
            <p>{file.name}</p>
            <span className="text-muted">{formatFileSize(file.size)}</span>
          </>
        ) : (
          <>
            <UploadCloud size={28} />
            <p>{t('upload.dropzoneText')}</p>
            <span className="text-muted">{t('upload.supportedTypes')}</span>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          hidden
          onChange={(e) => pickFile(e.target.files?.[0] || null)}
        />
      </div>
      {errors.file ? <div className="field-error">{errors.file}</div> : null}

      <FormField label={t('kb.titleLabel')} required error={errors.title} htmlFor="upload-title">
        <Input id="upload-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>

      <FormField label={t('kb.descriptionLabel')} htmlFor="upload-description">
        <Textarea
          id="upload-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('upload.descPlaceholder')}
        />
      </FormField>

      <div className="grid grid-cols-2">
        <FormField label={t('kb.category')} htmlFor="upload-category">
          <Select id="upload-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">{t('kb.uncategorized')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label={t('kb.visibility')} htmlFor="upload-visibility">
          <Select id="upload-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            {visibilityOptions.filter((opt) => canSetRestricted || opt.value === 'public').map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField label={t('kb.tagsLabel')} htmlFor="upload-tags" hint={t('upload.tagsHint')}>
        <Input id="upload-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
      </FormField>

      <Button type="submit" icon={UploadCloud} loading={submitting}>
        {t('kb.uploadBtn')}
      </Button>
    </form>
  );
}

export default UploadForm;
