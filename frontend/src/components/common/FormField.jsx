import React from 'react';
import './FormField.css';

export function FormField({
  label,
  error,
  children,
  htmlFor,
  required = false,
  hint,
}) {
  return (
    <div className="form-field">
      {label ? (
        <label htmlFor={htmlFor} className="form-field__label">
          {label}
          {required ? <span className="form-field__required"> *</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? <div className="form-field__hint">{hint}</div> : null}
      {error ? <div className="field-error">{error}</div> : null}
    </div>
  );
}

export function Input({ error, className = '', ...rest }) {
  return <input className={`input ${error ? 'input--error' : ''} ${className}`} {...rest} />;
}

export function Textarea({ error, className = '', ...rest }) {
  return <textarea className={`input ${error ? 'input--error' : ''} ${className}`} {...rest} />;
}

export function Select({ error, className = '', children, ...rest }) {
  return (
    <select className={`input ${error ? 'input--error' : ''} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export default FormField;
