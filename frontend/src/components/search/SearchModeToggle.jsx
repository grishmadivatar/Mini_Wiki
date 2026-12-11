import React from 'react';
import { BookText, Keyboard, Sparkles } from 'lucide-react';
import './SearchModeToggle.css';

export function SearchModeToggle({ mode, onChange }) {
  return (
    <div className="search-mode-toggle">
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'keyword' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('keyword')}
      >
        <Keyboard size={16} /> Keyword &amp; Phrase
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'semantic' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('semantic')}
      >
        <Sparkles size={16} /> Semantic (Local)
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'articles' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('articles')}
      >
        <BookText size={16} /> Wiki Articles
      </button>
    </div>
  );
}

export default SearchModeToggle;
