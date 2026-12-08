import React from 'react';
import { Search } from 'lucide-react';
import { Input, Select } from '../common/FormField.jsx';
import './DocumentFilterBar.css';

export function DocumentFilterBar({ filters, categories, onChange }) {
  function update(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="document-filter-bar">
      <div className="document-filter-bar__search">
        <Search size={16} />
        <input
          className="input"
          placeholder="Search documents by title or keyword…"
          value={filters.q || ''}
          onChange={(e) => update('q', e.target.value)}
        />
      </div>
      <Select value={filters.category_id || ''} onChange={(e) => update('category_id', e.target.value)}>
        <option value="">All categories</option>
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
        title="From date"
      />
      <Input
        type="date"
        value={filters.to_date || ''}
        onChange={(e) => update('to_date', e.target.value)}
        title="To date"
      />
    </div>
  );
}

export default DocumentFilterBar;
