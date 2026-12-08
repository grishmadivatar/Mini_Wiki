import React from 'react';
import { Loader2 } from 'lucide-react';

export function Spinner({ size = 24, label = 'Loading…', center = false }) {
  const content = (
    <span className="row" role="status" aria-live="polite">
      <Loader2 size={size} className="btn__spin" />
      {label ? <span className="text-muted">{label}</span> : null}
    </span>
  );
  if (center) {
    return <div className="spinner-center">{content}</div>;
  }
  return content;
}

export default Spinner;
