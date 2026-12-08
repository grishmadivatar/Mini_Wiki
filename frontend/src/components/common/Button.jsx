import React from 'react';
import { Loader2 } from 'lucide-react';
import './Button.css';

const VARIANT_CLASS = {
  primary: 'btn btn--primary',
  secondary: 'btn btn--secondary',
  danger: 'btn btn--danger',
  ghost: 'btn btn--ghost',
};

export function Button({
  children,
  variant = 'primary',
  type = 'button',
  loading = false,
  disabled = false,
  icon: Icon,
  onClick,
  className = '',
  ...rest
}) {
  return (
    <button
      type={type}
      className={`${VARIANT_CLASS[variant] || VARIANT_CLASS.primary} ${className}`}
      disabled={disabled || loading}
      onClick={onClick}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="btn__spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}

export default Button;
