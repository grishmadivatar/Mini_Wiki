import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DocumentCard from './DocumentCard.jsx';

const baseDocument = {
  id: 'doc-1',
  title: 'Employee Handbook',
  description: 'All the policies you need to know.',
  status: 'processed',
  visibility: 'public',
  category: { id: 'cat-1', name: 'HR' },
  tags: ['onboarding', 'policy'],
  created_at: '2024-01-15T10:00:00Z',
};

function renderCard(document) {
  return render(
    <MemoryRouter>
      <DocumentCard document={document} />
    </MemoryRouter>
  );
}

describe('DocumentCard', () => {
  it('renders the title, category, status and tags', () => {
    renderCard(baseDocument);
    expect(screen.getByText('Employee Handbook')).toBeInTheDocument();
    expect(screen.getByText('HR')).toBeInTheDocument();
    expect(screen.getByText('processed')).toBeInTheDocument();
    expect(screen.getByText('#onboarding')).toBeInTheDocument();
    expect(screen.getByText('#policy')).toBeInTheDocument();
  });

  it('links to the document details page', () => {
    renderCard(baseDocument);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/knowledge-base/doc-1');
  });

  it('shows a lock indicator for restricted documents', () => {
    renderCard({ ...baseDocument, visibility: 'restricted' });
    expect(screen.getByText('restricted')).toBeInTheDocument();
  });
});
