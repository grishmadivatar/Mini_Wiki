import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DETECTED_STATE_KEY,
  GEO_ATTEMPTED_KEY,
  LANGUAGE_KEY,
  LANGUAGE_SOURCE_KEY,
} from '../utils/constants';
import { SUPPORTED_LANGUAGE_CODES, SUPPORTED_LANGUAGES, translate } from '../i18n';
import { detectLocationLanguage } from '../i18n/locationLanguage';

export const LanguageContext = createContext(null);

function safeGetStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key, value) {
  try {
    if (value === null || value === undefined || value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(value));
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

function getInitialLanguageState() {
  const storedLang = safeGetStorage(LANGUAGE_KEY);
  const storedSource = safeGetStorage(LANGUAGE_SOURCE_KEY);
  const storedState = safeGetStorage(DETECTED_STATE_KEY);
  const validLang = storedLang && SUPPORTED_LANGUAGE_CODES.includes(storedLang) ? storedLang : 'en';
  const validSource =
    storedSource === 'manual' || storedSource === 'auto' || storedSource === 'default'
      ? storedSource
      : 'default';

  return {
    language: validLang,
    source: validSource,
    detectedState: storedState || null,
  };
}

export function LanguageProvider({ children }) {
  const initial = useMemo(() => getInitialLanguageState(), []);
  const [language, setLanguageState] = useState(initial.language);
  const [source, setSource] = useState(initial.source);
  const [detectedState, setDetectedState] = useState(initial.detectedState);
  const [detecting, setDetecting] = useState(false);

  const manualOverrideRef = useRef(initial.source === 'manual');

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const applyDetectedResult = useCallback((result) => {
    const nextLang =
      result?.language && SUPPORTED_LANGUAGE_CODES.includes(result.language) ? result.language : 'en';
    const nextState = result?.state || null;
    const nextSource = result?.status === 'detected' ? 'auto' : 'default';

    setLanguageState(nextLang);
    setSource(nextSource);
    setDetectedState(nextState);
    safeSetStorage(LANGUAGE_KEY, nextLang);
    safeSetStorage(LANGUAGE_SOURCE_KEY, nextSource);
    safeSetStorage(DETECTED_STATE_KEY, nextState);
    return { language: nextLang, state: nextState, source: nextSource, status: result?.status || 'default' };
  }, []);

  useEffect(() => {
    let active = true;

    const alreadyManual = safeGetStorage(LANGUAGE_SOURCE_KEY) === 'manual';
    const alreadyAttempted = safeGetStorage(GEO_ATTEMPTED_KEY) === 'true';

    if (alreadyManual || alreadyAttempted) {
      return undefined;
    }

    async function runInitialDetection() {
      // Avoid prompting repeatedly if permission was already denied in browser settings
      try {
        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          if (perm?.state === 'denied') {
            safeSetStorage(GEO_ATTEMPTED_KEY, 'true');
            if (active && !manualOverrideRef.current) {
              applyDetectedResult({ language: 'en', state: null, status: 'denied' });
            }
            return;
          }
        }
      } catch {
        // Permissions API unsupported — continue to single geolocation request
      }

      safeSetStorage(GEO_ATTEMPTED_KEY, 'true');
      if (active) setDetecting(true);

      const result = await detectLocationLanguage();
      if (!active || manualOverrideRef.current) {
        if (active) setDetecting(false);
        return;
      }

      applyDetectedResult(result);
      setDetecting(false);
    }

    runInitialDetection();

    return () => {
      active = false;
    };
  }, [applyDetectedResult]);

  const setLanguage = useCallback((nextCode) => {
    const resolved = SUPPORTED_LANGUAGE_CODES.includes(nextCode) ? nextCode : 'en';
    manualOverrideRef.current = true;
    setLanguageState(resolved);
    setSource('manual');
    safeSetStorage(LANGUAGE_KEY, resolved);
    safeSetStorage(LANGUAGE_SOURCE_KEY, 'manual');
    safeSetStorage(GEO_ATTEMPTED_KEY, 'true');
  }, []);

  const redetectLocationLanguage = useCallback(async () => {
    setDetecting(true);
    safeSetStorage(GEO_ATTEMPTED_KEY, 'true');
    const result = await detectLocationLanguage();
    manualOverrideRef.current = false;
    const applied = applyDetectedResult(result);
    setDetecting(false);
    return applied;
  }, [applyDetectedResult]);

  const t = useCallback((key, vars) => translate(language, key, vars), [language]);

  const currentLanguageMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      source,
      detectedState,
      detecting,
      languages: SUPPORTED_LANGUAGES,
      currentLanguageMeta,
      setLanguage,
      redetectLocationLanguage,
      t,
    }),
    [
      language,
      source,
      detectedState,
      detecting,
      currentLanguageMeta,
      setLanguage,
      redetectLocationLanguage,
      t,
    ]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
