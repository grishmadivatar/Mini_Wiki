import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AIChat from './AIChat.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('../components/common/ToastProvider.jsx', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock('../services/chatService', () => ({
  default: {
    ask: vi.fn(),
    listConversations: vi.fn(),
    getConversation: vi.fn(),
    deleteConversation: vi.fn(),
  },
}));

import chatService from '../services/chatService';

describe('AIChat page (document-based Q&A)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollTo = vi.fn();
  });

  it('submits a question without login and displays document answer and sources', async () => {
    chatService.ask.mockResolvedValue({
      conversation_id: 'public',
      answer: 'Based on the knowledge base documents:\n\n1. System Architecture Guide (Engineering, Page 2)\nDisaster recovery drills are conducted every quarter.',
      sources: [
        {
          document_id: 'doc-1',
          document_title: 'System Architecture Guide',
          chunk_id: 'chunk-2',
          excerpt: 'Disaster recovery drills are conducted every quarter.',
          page_number: 2,
          similarity: 0.92,
        },
      ],
      is_fallback: true,
      has_sufficient_context: true,
    });

    render(
      <MemoryRouter>
        <AIChat />
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/Ask a question/i);
    fireEvent.change(textarea, { target: { value: 'How often are disaster recovery drills conducted?' } });
    fireEvent.click(screen.getByRole('button', { name: /Send message/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Disaster recovery drills are conducted every quarter/i).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('System Architecture Guide')).toBeInTheDocument();
    expect(screen.getByText(/p\.2/)).toBeInTheDocument();
  });

  it('shows exact no-information message when nothing matches', async () => {
    chatService.ask.mockResolvedValue({
      conversation_id: 'public',
      answer: 'I could not find relevant information in the available knowledge documents. Please try another question.',
      sources: [],
      is_fallback: true,
      has_sufficient_context: false,
    });

    render(
      <MemoryRouter>
        <AIChat />
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/Ask a question/i);
    fireEvent.change(textarea, { target: { value: 'Unrelated unknown query' } });
    fireEvent.click(screen.getByRole('button', { name: /Send message/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'I could not find relevant information in the available knowledge documents. Please try another question.'
        )
      ).toBeInTheDocument();
    });
  });
});
