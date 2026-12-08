import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';

const mockUseAuth = vi.fn();
vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => mockUseAuth(),
}));

function renderWithRoute(initialPath = '/protected') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute>
              <div>Protected Content</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-only"
          element={
            <ProtectedRoute adminOnly>
              <div>Admin Content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    mockUseAuth.mockReturnValue({ user: null, token: null, loading: false });
    renderWithRoute('/protected');
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders children for authenticated users', () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1', role: 'employee' },
      token: 'tok',
      loading: false,
    });
    renderWithRoute('/protected');
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('redirects non-admins away from admin-only routes', () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1', role: 'employee' },
      token: 'tok',
      loading: false,
    });
    renderWithRoute('/admin-only');
    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
  });

  it('allows admins to access admin-only routes', () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1', role: 'admin' },
      token: 'tok',
      loading: false,
    });
    renderWithRoute('/admin-only');
    expect(screen.getByText('Admin Content')).toBeInTheDocument();
  });
});
