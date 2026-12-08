import React from 'react';

export function TagList({ tags }) {
  if (!tags || tags.length === 0) return null;
  return (
    <div className="tag-list">
      {tags.map((tag) => (
        <span className="tag-list__item" key={tag}>
          #{tag}
        </span>
      ))}
    </div>
  );
}

export default TagList;
