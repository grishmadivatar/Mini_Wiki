import en from './locales/en.json';
import kn from './locales/kn.json';
import mr from './locales/mr.json';
import ta from './locales/ta.json';
import ml from './locales/ml.json';
import te from './locales/te.json';
import hi from './locales/hi.json';
import { SUPPORTED_LANGUAGES, SUPPORTED_LANGUAGE_CODES } from './locationLanguage';

export const LOCALE_MESSAGES = {
  en,
  kn,
  mr,
  ta,
  ml,
  te,
  hi,
};

function getNested(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

export function translate(language, key, vars = {}) {
  const dict = LOCALE_MESSAGES[language] || LOCALE_MESSAGES.en;
  let template = getNested(dict, key);
  if (typeof template !== 'string') {
    template = getNested(LOCALE_MESSAGES.en, key);
  }
  if (typeof template !== 'string') {
    return key;
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) =>
    vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : ''
  );
}

export { SUPPORTED_LANGUAGES, SUPPORTED_LANGUAGE_CODES };
