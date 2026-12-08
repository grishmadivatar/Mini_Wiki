import React from 'react';
import { Keyboard, Sparkles } from 'lucide-react';
import './SearchModeToggle.css';

export function SearchModeToggle({ mode, onChange }) {
  return (
    <div className="search-mode-toggle">
      <button
        type="button"
        className={`search-mode-toggle__btn ${mode === 'keyword' ? 'search-mode-toggle__btn--active' : ''}`}
        onClick={() => onChange('keyword')}
      >
        <Keyboard size={16} /> Keyword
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
