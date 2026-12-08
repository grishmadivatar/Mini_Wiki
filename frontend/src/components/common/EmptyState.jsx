import React from 'react';
import './EmptyState.css';

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="empty-state">
      {Icon ? (
        <div className="empty-state__icon">
          <Icon size={32} />
        </div>
      ) : null}
      {title ? <h3>{title}</h3> : null}
      {message ? <p className="text-muted">{message}</p> : null}
      {action}
    </div>
  );
}

export default EmptyState;
