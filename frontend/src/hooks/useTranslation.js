import { useCallback, useContext } from 'react';
import { LanguageContext } from '../context/LanguageContext';
import { SUPPORTED_LANGUAGES, translate } from '../i18n';

const FALLBACK_SET_LANGUAGE = () => {};
const FALLBACK_REDETECT = async () => ({ language: 'en', state: null, source: 'default', status: 'unavailable' });

export function useTranslation() {
  const ctx = useContext(LanguageContext);
  const fallbackT = useCallback((key, vars) => translate('en', key, vars), []);

  if (ctx) {
    return ctx;
  }

  return {
    language: 'en',
    source: 'default',
    detectedState: null,
    detecting: false,
    languages: SUPPORTED_LANGUAGES,
    currentLanguageMeta: SUPPORTED_LANGUAGES[0],
    setLanguage: FALLBACK_SET_LANGUAGE,
    redetectLocationLanguage: FALLBACK_REDETECT,
    t: fallbackT,
  };
}
