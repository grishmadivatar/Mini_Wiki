import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, GitCompare, FileX } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { Select } from '../components/common/FormField.jsx';
import { useTranslation } from '../hooks/useTranslation.js';
import articleService from '../services/articleService';
import { formatDate, getErrorMessage } from '../utils/helpers';
import '../components/articles/ArticleCard.css';

export function ArticleVersionCompare() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [versions, setVersions] = useState([]);
  const [fromVer, setFromVer] = useState(searchParams.get('from') || '');
  const [toVer, setToVer] = useState(searchParams.get('to') || '');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setError('');
      try {
        const vers = await articleService.listVersions(id);
        if (cancelled) return;
        setVersions(vers);
        const defaultTo = searchParams.get('to') || (vers[0] ? String(vers[0].version_no) : '');
        const defaultFrom =
          searchParams.get('from') || (vers[1] ? String(vers[1].version_no) : defaultTo);
        setFromVer(defaultFrom);
        setToVer(defaultTo);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('articles.compareError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!fromVer || !toVer) return;
    let cancelled = false;

    async function loadDiff() {
      setLoading(true);
      setError('');
      try {
        const res = await articleService.compareVersions(id, fromVer, toVer);
        if (!cancelled) setComparison(res);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t('articles.compareError')));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDiff();
    return () => {
      cancelled = true;
    };
  }, [id, fromVer, toVer, t]);

  function handleSelectChange(nextFrom, nextTo) {
    setFromVer(nextFrom);
    setToVer(nextTo);
    setSearchParams({ from: nextFrom, to: nextTo }, { replace: true });
  }

  return (
    <div className="page">
      <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(`/articles/${id}`)}>
        {t('articles.backToArticle')}
      </Button>

      <div className="page-header" style={{ marginTop: 12 }}>
        <div>
          <h1>
            <GitCompare size={22} /> {t('articles.compareTitle')}
          </h1>
          <p className="page-subtitle">{t('articles.compareSubtitle')}</p>
        </div>

        {versions.length > 0 ? (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Select
              aria-label="Compare from version"
              value={fromVer}
              onChange={(e) => handleSelectChange(e.target.value, toVer)}
              style={{ width: 130 }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version_no}>
                  v{v.version_no}
                </option>
              ))}
            </Select>
            <span className="text-muted">→</span>
            <Select
              aria-label="Compare to version"
              value={toVer}
              onChange={(e) => handleSelectChange(fromVer, e.target.value)}
              style={{ width: 130 }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version_no}>
                  v{v.version_no}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      {loading ? (
        <Spinner center label={t('articles.comparing')} />
      ) : error ? (
        <EmptyState icon={FileX} title={t('articles.compareUnavailable')} message={error} />
      ) : comparison ? (
        <div className="stack">
          <div className="grid grid-cols-2">
            <Card>
              <div className="row-between">
                <h3>{t('articles.baseVersion', { version: comparison.from_version.version_no })}</h3>
                <Badge tone="danger">{t('articles.removedBadge')}</Badge>
              </div>
              <p>
                <strong>{comparison.from_version.title_snapshot}</strong>
              </p>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                {t('articles.byAuthor', { name: comparison.from_version.updater?.full_name || '—' })} ·{' '}
                {formatDate(comparison.from_version.updated_at)}
              </p>
              {comparison.from_version.change_summary ? (
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {comparison.from_version.change_summary}
                </p>
              ) : null}
            </Card>

            <Card>
              <div className="row-between">
                <h3>{t('articles.targetVersion', { version: comparison.to_version.version_no })}</h3>
                <Badge tone="success">{t('articles.addedBadge')}</Badge>
              </div>
              <p>
                <strong>{comparison.to_version.title_snapshot}</strong>
              </p>
              <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                {t('articles.byAuthor', { name: comparison.to_version.updater?.full_name || '—' })} ·{' '}
                {formatDate(comparison.to_version.updated_at)}
              </p>
              {comparison.to_version.change_summary ? (
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {comparison.to_version.change_summary}
                </p>
              ) : null}
            </Card>
          </div>

          <Card>
            <h2>{t('articles.contentDiff')}</h2>
            {comparison.diff_lines.length === 0 ? (
              <p className="text-muted">{t('articles.identicalContent')}</p>
            ) : (
              <div className="article-diff">
                {comparison.diff_lines.map((entry, idx) => (
                  <div
                    key={idx}
                    className={`article-diff__row ${
                      entry.type === 'add'
                        ? 'article-diff__row--add'
                        : entry.type === 'remove'
                        ? 'article-diff__row--remove'
                        : ''
                    }`}
                  >
                    <span className="article-diff__lineno">{entry.from_line_no ?? ''}</span>
                    <span className="article-diff__lineno">{entry.to_line_no ?? ''}</span>
                    <span>{entry.type === 'add' ? '+' : entry.type === 'remove' ? '-' : ' '}</span>
                    <span>{entry.line || ' '}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export default ArticleVersionCompare;
