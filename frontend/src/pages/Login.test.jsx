import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Login from './Login.jsx';

const mockLogin = vi.fn();

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ login: mockLogin }),
}));

vi.mock('../components/common/ToastProvider.jsx', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<div>Admin Dashboard Page</div>} />
        <Route path="/editor" element={<div>Editor Dashboard Page</div>} />
        <Route path="/dashboard" element={<div>Public Dashboard Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Login page role routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects Admin to /admin after backend verifies admin role', async () => {
    mockLogin.mockResolvedValue({
      access_token: 'tok-adm',
      user: { id: '1', email: 'admin@example.com', role: 'admin' },
    });

    renderLogin();
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'admin@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'Pass12345' } });
    fireEvent.change(screen.getByLabelText(/Role/i), { target: { value: 'admin' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard Page')).toBeInTheDocument();
    });
    expect(mockLogin).toHaveBeenCalledWith('admin@example.com', 'Pass12345', 'admin');
  });

  it('redirects Editor to /editor after backend verifies editor role', async () => {
    mockLogin.mockResolvedValue({
      access_token: 'tok-ed',
      user: { id: '2', email: 'editor@example.com', role: 'editor' },
    });

    renderLogin();
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'editor@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'Pass12345' } });
    fireEvent.change(screen.getByLabelText(/Role/i), { target: { value: 'editor' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Editor Dashboard Page')).toBeInTheDocument();
    });
    expect(mockLogin).toHaveBeenCalledWith('editor@example.com', 'Pass12345', 'editor');
  });
});
