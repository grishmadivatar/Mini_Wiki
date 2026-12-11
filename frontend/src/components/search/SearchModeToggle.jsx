import React from 'react';
import { BookText, Keyboard, Sparkles } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation.js';
import './SearchModeToggle.css';

export function SearchModeToggle({ mode, onChange }) {
  const { t } = useTranslation();
  return (
    <div className="search-mode-toggle">
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'keyword' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('keyword')}
      >
        <Keyboard size={16} /> {t('search.modeKeyword')}
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'semantic' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('semantic')}
      >
        <Sparkles size={16} /> {t('search.modeSemantic')}
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'articles' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('articles')}
      >
        <BookText size={16} /> {t('search.modeArticles')}
      </button>
    </div>
  );
}

export default SearchModeToggle;
