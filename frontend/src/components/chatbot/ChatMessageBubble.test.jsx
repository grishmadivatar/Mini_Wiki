import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChatMessageBubble from './ChatMessageBubble.jsx';

function renderBubble(message) {
  return render(
    <MemoryRouter>
      <ChatMessageBubble message={message} />
    </MemoryRouter>
  );
}

describe('ChatMessageBubble', () => {
  it('renders a user message without the fallback badge', () => {
    renderBubble({ id: '1', role: 'user', content: 'Hello there' });
    expect(screen.getByText('Hello there')).toBeInTheDocument();
    expect(screen.queryByText(/Retrieval-only mode/i)).not.toBeInTheDocument();
  });

  it('shows a retrieval-only badge for fallback assistant answers', () => {
    renderBubble({
      id: '2',
      role: 'assistant',
      content: 'Here is an excerpt-based answer.',
      is_fallback: true,
      sources: [],
    });
    expect(screen.getByText(/Retrieval-only mode/i)).toBeInTheDocument();
  });

  it('renders source citation cards for assistant messages with sources', () => {
    renderBubble({
      id: '3',
      role: 'assistant',
      content: 'Answer with sources',
      is_fallback: false,
      sources: [
        {
          document_id: 'doc-1',
          document_title: 'HR Policy',
          chunk_id: 'c1',
          excerpt: 'Some excerpt text',
          similarity: 0.87,
        },
      ],
    });
    expect(screen.getByText('HR Policy')).toBeInTheDocument();
    expect(screen.getByText('87%')).toBeInTheDocument();
  });
});
