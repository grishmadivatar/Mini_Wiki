import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Search from './Search.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('../components/common/ToastProvider.jsx', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock('../services/categoryService', () => ({
  default: {
    list: vi.fn().mockResolvedValue([{ id: 'cat-1', name: 'Engineering' }]),
  },
}));

vi.mock('../services/searchService', () => ({
  default: {
    keyword: vi.fn(),
    semantic: vi.fn(),
    refreshIndex: vi.fn(),
  },
}));

vi.mock('../services/articleService', () => ({
  default: {
    search: vi.fn(),
  },
}));

import searchService from '../services/searchService';

describe('Search page (public Viewer)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders grounded answer, page number, and highlighted results without login', async () => {
    searchService.keyword.mockResolvedValue({
      query: 'Kubernetes',
      mode: 'keyword',
      total: 1,
      has_results: true,
      answer: 'From Architecture Guide (Page 1): Kubernetes clusters host stateless API replicas.',
      results: [
        {
          document_id: 'doc-1',
          title: 'Architecture Guide',
          file_name: 'architecture_guide.pdf',
          file_path: 'engineering/architecture_guide.pdf',
          source: 'directory',
          category: 'Engineering',
          tags: ['pdf'],
          page_number: 1,
          excerpt: 'Kubernetes clusters host stateless API replicas.',
          matched_terms: ['kubernetes'],
          score: 0.95,
        },
      ],
    });

    render(
      <MemoryRouter>
        <Search />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/Search keywords/i);
    fireEvent.change(input, { target: { value: 'Kubernetes' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText('Grounded Answer from Documents')).toBeInTheDocument();
    });
    expect(screen.getByText('Page 1')).toBeInTheDocument();
    expect(screen.getByText('Architecture Guide')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Refresh Index/i })).not.toBeInTheDocument();
  });

  it('displays exact no-results message when nothing matches', async () => {
    searchService.keyword.mockResolvedValue({
      query: 'unknownxyz',
      mode: 'keyword',
      total: 0,
      has_results: false,
      answer: 'No relevant information found in the knowledge directory.',
      results: [],
    });

    render(
      <MemoryRouter>
        <Search />
      </MemoryRouter>
    );

    const input = screen.getByPlaceholderText(/Search keywords/i);
    fireEvent.change(input, { target: { value: 'unknownxyz' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText('No relevant information found in the knowledge directory.')).toBeInTheDocument();
    });
  });
});
