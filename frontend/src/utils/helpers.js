import { RECENT_DOCS_KEY, MAX_RECENT_DOCS } from './constants';

/** Format an ISO date string into a readable, locale-aware date/time string. */
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Format a byte count into a human readable size string. */
export function formatFileSize(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / 1024 ** i;
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Track the last-opened document ids in localStorage for "recently viewed". */
export function pushRecentDocument(docId) {
  if (!docId) return;
  try {
    const raw = localStorage.getItem(RECENT_DOCS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [docId, ...list.filter((id) => id !== docId)].slice(0, MAX_RECENT_DOCS);
    localStorage.setItem(RECENT_DOCS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors (e.g. private browsing quota)
  }
}

export function getRecentDocumentIds() {
  try {
    const raw = localStorage.getItem(RECENT_DOCS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Extract a readable error message from an Axios/FastAPI-style error. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
  }
  if (error?.message) return error.message;
  return fallback;
}
