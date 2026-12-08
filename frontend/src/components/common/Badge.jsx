import React from 'react';
import './Badge.css';

const TONE_CLASS = {
  default: 'badge badge--default',
  success: 'badge badge--success',
  warning: 'badge badge--warning',
  danger: 'badge badge--danger',
  info: 'badge badge--info',
};

export function Badge({ children, tone = 'default', icon: Icon, className = '' }) {
  return (
    <span className={`${TONE_CLASS[tone] || TONE_CLASS.default} ${className}`}>
      {Icon ? <Icon size={12} /> : null}
      {children}
    </span>
  );
}

export default Badge;
