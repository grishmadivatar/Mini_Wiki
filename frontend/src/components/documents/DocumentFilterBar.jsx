import React from 'react';
import { Search } from 'lucide-react';
import { Input, Select } from '../common/FormField.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import './DocumentFilterBar.css';

export function DocumentFilterBar({ filters, categories, onChange }) {
  const { t } = useTranslation();
  function update(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="document-filter-bar">
      <div className="document-filter-bar__search">
        <Search size={16} />
        <input
          className="input"
          placeholder={t('kb.filterSearchPlaceholder')}
          value={filters.q || ''}
          onChange={(e) => update('q', e.target.value)}
        />
      </div>
      <Select value={filters.category_id || ''} onChange={(e) => update('category_id', e.target.value)}>
        <option value="">{t('search.allCategories')}</option>
        {categories.map((cat) => (
          <option key={cat.id} value={cat.id}>
            {cat.name}
          </option>
        ))}
      </Select>
      <Input
        type="date"
        value={filters.from_date || ''}
        onChange={(e) => update('from_date', e.target.value)}
        title={t('kb.fromDate')}
      />
      <Input
        type="date"
        value={filters.to_date || ''}
        onChange={(e) => update('to_date', e.target.value)}
        title={t('kb.toDate')}
      />
    </div>
  );
}

export default DocumentFilterBar;
