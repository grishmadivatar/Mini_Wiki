import React from 'react';
import { Globe, MapPin } from 'lucide-react';
import { translate } from '../../i18n';
import { useTranslation } from '../../hooks/useTranslation';
import { useToast } from './ToastProvider.jsx';

export default function LanguageSelector({ compact = false, showDetectButton = false }) {
  const {
    language,
    languages,
    detectedState,
    detecting,
    setLanguage,
    redetectLocationLanguage,
    t,
  } = useTranslation();
  const toast = useToast();

  const handleChange = (e) => {
    const nextCode = e.target.value;
    setLanguage(nextCode);
    const meta = languages.find((item) => item.code === nextCode);
    const displayName = meta ? meta.nativeName : nextCode;
    toast?.success(translateSafe(nextCode, 'language.savedToast', { language: displayName }));
  };

  const handleDetect = async () => {
    const res = await redetectLocationLanguage();
    const meta = languages.find((item) => item.code === res.language);
    const displayName = meta ? meta.nativeName : res.language;
    if (res.status === 'detected' && res.state) {
      toast?.success(
        translateSafe(res.language, 'language.detectedToast', {
          language: displayName,
          state: res.state,
        })
      );
    } else {
      toast?.info(t('language.fallbackToast'));
    }
  };

  return (
    <div
      className="row"
      style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'center' }}
      title={detectedState ? t('language.detectedHint', { state: detectedState }) : t('language.label')}
    >
      <Globe size={15} className="muted" aria-hidden="true" />
      {!compact && (
        <label htmlFor="portal-language-select" className="text-xs muted" style={{ whiteSpace: 'nowrap' }}>
          {t('language.label')}
        </label>
      )}
      <select
        id="portal-language-select"
        aria-label={t('language.selectAria')}
        value={language}
        onChange={handleChange}
        className="input"
        style={{
          width: 'auto',
          minWidth: compact ? 124 : 152,
          padding: compact ? '5px 8px' : '7px 10px',
          fontSize: compact ? 13 : 14,
        }}
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeName} ({lang.name})
          </option>
        ))}
      </select>
      {showDetectButton && (
        <button
          type="button"
          className="btn btn--secondary"
          onClick={handleDetect}
          disabled={detecting}
          style={{ padding: compact ? '5px 8px' : '7px 10px', fontSize: 13 }}
          title={t('language.autoDetect')}
        >
          <MapPin size={14} /> {detecting ? t('language.detecting') : t('language.autoDetect')}
        </button>
      )}
    </div>
  );
}

// Helper so switching language immediately shows the saved toast in the newly selected language
function translateSafe(lang, key, vars) {
  return translate(lang, key, vars);
}
