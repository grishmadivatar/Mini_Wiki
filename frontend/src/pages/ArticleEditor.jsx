import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Pencil, Save } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import FormField, { Input, Select, Textarea } from '../components/common/FormField.jsx';
import MarkdownViewer from '../components/articles/MarkdownViewer.jsx';
import { useToast } from '../components/common/ToastProvider.jsx';
import { useTranslation } from '../hooks/useTranslation.js';
import articleService from '../services/articleService';
import categoryService from '../services/categoryService';
import { getErrorMessage } from '../utils/helpers';

export function ArticleEditor() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { t } = useTranslation();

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
          toast.error(getErrorMessage(err, t('articles.loadEditError')));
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
  }, [id, isEditing, navigate, toast, t]);

  function validate() {
    const next = {};
    if (!title.trim()) next.title = t('kb.titleRequired');
    if (!content.trim()) next.content = t('articles.contentRequired');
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
      toast.success(isEditing ? t('articles.updatedToast') : t('articles.createdToast'));
      navigate(`/articles/${saved.id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, t('articles.saveError')));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner center label={t('articles.loading')} />;

  return (
    <div className="page">
      <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>
        {t('app.back')}
      </Button>

      <div className="page-header" style={{ marginTop: 12 }}>
        <div>
          <h1>
            <Pencil size={22} /> {isEditing ? t('articles.editTitle') : t('articles.createTitle')}
          </h1>
          <p className="page-subtitle">
            {isEditing ? t('articles.editSubtitle') : t('articles.createSubtitle')}
          </p>
        </div>
        <Button variant="secondary" icon={Eye} onClick={() => setPreview((p) => !p)}>
          {preview ? t('articles.editMode') : t('articles.previewMarkdown')}
        </Button>
      </div>

      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label={t('kb.titleLabel')} required error={errors.title} htmlFor="article-title">
            <Input
              id="article-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Production Deployment Runbook"
            />
          </FormField>

          <div className="grid grid-cols-3">
            <FormField label={t('kb.category')} htmlFor="article-category">
              <Select id="article-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">{t('kb.uncategorized')}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label={t('kb.status')} htmlFor="article-status">
              <Select id="article-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="draft">{t('articles.draft')}</option>
                <option value="published">{t('articles.published')}</option>
                <option value="archived">{t('articles.archived')}</option>
              </Select>
            </FormField>

            <FormField label={t('kb.tagsLabel')} htmlFor="article-tags" hint={t('kb.tagsHint')}>
              <Input
                id="article-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="setup, devops, guide"
              />
            </FormField>
          </div>

          <FormField label={t('articles.contentLabel')} required error={errors.content} htmlFor="article-content">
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
                  <p className="text-muted">{t('articles.nothingToPreview')}</p>
                )}
              </div>
            ) : (
              <Textarea
                id="article-content"
                rows={12}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t('articles.contentPlaceholder')}
              />
            )}
          </FormField>

          <FormField
            label={t('articles.changeSummary')}
            htmlFor="article-change-summary"
            hint={isEditing ? t('articles.changeSummaryEditHint') : t('articles.changeSummaryNewHint')}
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
              {isEditing ? t('articles.saveAndRecord') : t('articles.createArticleBtn')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate(-1)} disabled={saving}>
              {t('app.cancel')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default ArticleEditor;
