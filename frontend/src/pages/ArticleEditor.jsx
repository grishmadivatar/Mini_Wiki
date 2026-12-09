import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Pencil, Save } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import FormField, { Input, Select, Textarea } from '../components/common/FormField.jsx';
import MarkdownViewer from '../components/articles/MarkdownViewer.jsx';
import { useToast } from '../components/common/ToastProvider.jsx';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import { getErrorMessage } from '../utils/helpers';

export function ArticleEditor() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState('draft');
  const [changeSummary, setChangeSummary] = useState('');
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    categoryService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const article = await articleService.get(id);
        if (cancelled) return;
        setTitle(article.title || '');
        setContent(article.content || '');
        setCategoryId(article.category_id || article.category?.id || '');
        setTags((article.tags || []).join(', '));
        setStatus(article.status || 'draft');
      } catch (err) {
        if (!cancelled) {
          toast.error(getErrorMessage(err, 'Could not load article for editing.'));
          navigate('/articles');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, isEditing, navigate, toast]);

  function validate() {
    const next = {};
    if (!title.trim()) next.title = 'Title is required.';
    if (!content.trim()) next.content = 'Content is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        content,
        category_id: categoryId || null,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        status,
        ...(changeSummary.trim() ? { change_summary: changeSummary.trim() } : {}),
      };
      const saved = isEditing
        ? await articleService.update(id, payload)
        : await articleService.create(payload);
      toast.success(isEditing ? 'Article updated and new version recorded.' : 'Article created.');
      navigate(`/articles/${saved.id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save article.'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label="Loading article…" />;

  return (
    <div className="page">
      <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>
        Back
      </Button>

      <div className="page-header" style={{ marginTop: 12 }}>
        <div>
          <h1>
            <Pencil size={22} /> {isEditing ? 'Edit Article' : 'Create New Article'}
          </h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Saving changes will automatically record a new version snapshot.'
              : 'Write a new internal knowledge base article in plain text or Markdown.'}
          </p>
        </div>
        <Button variant="secondary" icon={Eye} onClick={() => setPreview((p) => !p)}>
          {preview ? 'Edit Mode' : 'Preview Markdown'}
        </Button>
      </div>

      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Title" required error={errors.title} htmlFor="article-title">
            <Input
              id="article-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Production Deployment Runbook"
            />
          </FormField>

          <div className="grid grid-cols-3">
            <FormField label="Category" htmlFor="article-category">
              <Select id="article-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Status" htmlFor="article-status">
              <Select id="article-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </FormField>

            <FormField label="Tags" htmlFor="article-tags" hint="Comma-separated">
              <Input
                id="article-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="setup, devops, guide"
              />
            </FormField>
          </div>

          <FormField label="Content (Markdown / Plain Text)" required error={errors.content} htmlFor="article-content">
            {preview ? (
              <div
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: 16,
                  minHeight: 260,
                  background: '#fafbfc',
                }}
              >
                {content.trim() ? (
                  <MarkdownViewer content={content} />
                ) : (
                  <p className="text-muted">Nothing to preview yet.</p>
                )}
              </div>
            ) : (
              <Textarea
                id="article-content"
                rows={12}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write article content here… Supports Markdown headings (#), lists (-), code blocks (```), bold (**text**)."
              />
            )}
          </FormField>

          <FormField
            label="Change Summary"
            htmlFor="article-change-summary"
            hint={isEditing ? 'Optional note describing what changed in this version' : 'Optional initial version note'}
          >
            <Input
              id="article-change-summary"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder={isEditing ? 'e.g., Added rollback instructions' : 'Initial version'}
            />
          </FormField>

          <div className="row">
            <Button type="submit" icon={Save} loading={saving}>
              {isEditing ? 'Save & Record Version' : 'Create Article'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate(-1)} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default ArticleEditor;
