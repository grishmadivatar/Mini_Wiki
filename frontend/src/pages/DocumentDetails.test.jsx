import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Search from './Search.jsx';
import DocumentDetails from './DocumentDetails.jsx';

const mockUseAuth = vi.fn(() => ({ user: null }));

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => mockUseAuth(),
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

vi.mock('../services/documentService', () => ({
  default: {
    get: vi.fn(),
    getFileBlob: vi.fn(),
    recommendations: vi.fn().mockResolvedValue([]),
    summarize: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

import searchService from '../services/searchService';
import documentService from '../services/documentService';

describe('Search to DocumentDetails navigation & viewer', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockUseAuth.mockReturnValue({ user: null });
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf-url');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    sessionStorage.clear();
  });

  it('opens a clicked PDF search result, shows PDF preview & extracted text, and navigates back to search results', async () => {
    searchService.keyword.mockResolvedValue({
      query: 'Kubernetes',
      mode: 'keyword',
      total: 1,
      has_results: true,
      answer: 'Kubernetes clusters host stateless API replicas.',
      results: [
        {
          document_id: 'doc-pdf-1',
          title: 'Architecture Guide',
          file_name: 'architecture_guide.pdf',
          file_path: 'engineering/architecture_guide.pdf',
          file_type: 'pdf',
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

    documentService.get.mockResolvedValue({
      id: 'doc-pdf-1',
      title: 'Architecture Guide',
      description: 'Indexed from knowledge directory (engineering/architecture_guide.pdf)',
      file_name: 'architecture_guide.pdf',
      file_path: 'engineering/architecture_guide.pdf',
      file_type: 'pdf',
      file_size: 4096,
      content_text: 'Full extracted PDF text covering Kubernetes deployments.',
      source: 'directory',
      status: 'processed',
      visibility: 'public',
      category: { id: 'cat-1', name: 'Engineering' },
      tags: ['pdf'],
      uploader: null,
      created_at: '2026-12-09T10:00:00Z',
      updated_at: '2026-12-09T10:00:00Z',
    });

    documentService.getFileBlob.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));

    render(
      <MemoryRouter initialEntries={['/search']}>
        <Routes>
          <Route path="/search" element={<Search />} />
          <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Search keywords/i), {
      target: { value: 'Kubernetes' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Search$/i }));

    await waitFor(() => expect(screen.getByText('Architecture Guide')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('link', { name: /Architecture Guide/i }));

    await waitFor(() => {
      expect(documentService.get).toHaveBeenCalledWith('doc-pdf-1');
    });
    await waitFor(() => {
      expect(screen.getByTitle('Architecture Guide')).toBeInTheDocument();
    });
    expect(screen.getByText('engineering/architecture_guide.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PDF Preview/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Extracted Text/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Extracted Text/i }));
    expect(
      screen.getByText('Full extracted PDF text covering Kubernetes deployments.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Back to Search/i }));
    await waitFor(() => {
      expect(screen.getByText('Grounded Answer from Documents')).toBeInTheDocument();
    });
  });

  it('renders Markdown documents cleanly and supports switching to raw Markdown', async () => {
    documentService.get.mockResolvedValue({
      id: 'doc-md-1',
      title: 'Leave And Remote Policy',
      description: 'Indexed from knowledge directory (hr/leave_and_remote_policy.md)',
      file_name: 'leave_and_remote_policy.md',
      file_path: 'hr/leave_and_remote_policy.md',
      file_type: 'md',
      file_size: 1024,
      content_text: 'Annual and Sick Leave Full-time employees receive 20 days.',
      raw_content: '# Leave Policy\n\nFull-time employees receive **20 days** annual leave.',
      source: 'directory',
      status: 'processed',
      visibility: 'public',
      category: { id: 'cat-hr', name: 'HR' },
      tags: ['md'],
      uploader: null,
      created_at: '2026-12-09T10:00:00Z',
      updated_at: '2026-12-09T10:00:00Z',
    });

    render(
      <MemoryRouter initialEntries={['/knowledge-base/doc-md-1']}>
        <Routes>
          <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Leave And Remote Policy')).toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Leave Policy' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Raw Markdown/i }));
    expect(screen.getByText(/# Leave Policy/)).toBeInTheDocument();
  });

  it('shows proper error messages for missing (404), unauthenticated restricted (401), and forbidden (403) documents', async () => {
    documentService.get.mockRejectedValueOnce({
      response: { status: 404, data: { detail: 'Document not found' } },
    });

    const { unmount } = render(
      <MemoryRouter
        initialEntries={[{ pathname: '/knowledge-base/missing-id', state: { fromSearch: '/search?q=test' } }]}
      >
        <Routes>
          <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
          <Route path="/search" element={<div>Search Page</div>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Document not found' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Back to Search/i })).toBeInTheDocument();
    unmount();

    documentService.get.mockRejectedValueOnce({
      response: { status: 401, data: { detail: 'Authentication required to view restricted documents' } },
    });
    const unauth = render(
      <MemoryRouter initialEntries={['/knowledge-base/restricted-id']}>
        <Routes>
          <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('Sign-in Required')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Sign In to View/i })).toBeInTheDocument();
    unauth.unmount();

    documentService.get.mockRejectedValueOnce({
      response: { status: 403, data: { detail: 'You do not have access to this document' } },
    });
    render(
      <MemoryRouter initialEntries={['/knowledge-base/forbidden-id']}>
        <Routes>
          <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('Access Denied')).toBeInTheDocument());
  });
});
