import React, { useState } from 'react';
import { Send } from 'lucide-react';
import './ChatInput.css';

export function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue('');
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e);
    }
  }

  return (
    <form className="chat-input" onSubmit={handleSubmit}>
      <textarea
        className="chat-input__textarea"
        placeholder="Ask a question about your organization's knowledge base…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={1}
        disabled={disabled}
      />
      <button type="submit" className="chat-input__send" disabled={disabled || !value.trim()} aria-label="Send message">
        <Send size={18} />
      </button>
    </form>
  );
}

export default ChatInput;
