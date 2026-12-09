import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ArticleCard from './ArticleCard.jsx';

const sampleArticle = {
  id: 'art-1',
  title: 'Kubernetes Troubleshooting',
  excerpt: 'Check pod logs and events when CrashLoopBackOff occurs.',
  status: 'published',
  current_version: 3,
  category: { id: 'cat-1', name: 'DevOps' },
  tags: ['k8s', 'runbook'],
  author: { id: 'u-1', full_name: 'Alice Editor' },
  updated_at: '2026-12-09T10:00:00Z',
};

describe('ArticleCard', () => {
  it('renders title, status, version, category, author, and tags', () => {
    render(
      <MemoryRouter>
        <ArticleCard article={sampleArticle} />
      </MemoryRouter>
    );

    expect(screen.getByText('Kubernetes Troubleshooting')).toBeInTheDocument();
    expect(screen.getByText('published')).toBeInTheDocument();
    expect(screen.getByText('v3')).toBeInTheDocument();
    expect(screen.getByText('DevOps')).toBeInTheDocument();
    expect(screen.getByText('#k8s')).toBeInTheDocument();
    expect(screen.getByText('#runbook')).toBeInTheDocument();
    expect(screen.getByText('By Alice Editor')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/articles/art-1');
  });
});
