import React from 'react';
import { BookText, Keyboard, Sparkles } from 'lucide-react';
import './SearchModeToggle.css';

export function SearchModeToggle({ mode, onChange }) {
  return (
    <div className="search-mode-toggle">
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'articles' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('articles')}
      >
        <BookText size={16} /> Wiki Articles
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'keyword' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('keyword')}
      >
        <Keyboard size={16} /> Keyword (Files)
      </button>
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'semantic' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('semantic')}
      >
        <Sparkles size={16} /> Semantic (AI)
      </button>
    </div>
  );
}

export default SearchModeToggle;
