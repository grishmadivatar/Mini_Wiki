import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Register from './Register.jsx';

const mockRegister = vi.fn();

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ register: mockRegister }),
}));

vi.mock('../components/common/ToastProvider.jsx', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<div>Public Dashboard Page</div>} />
        <Route path="/editor" element={<div>Editor Dashboard Page</div>} />
        <Route path="/admin" element={<div>Admin Dashboard Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Register page role selection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays Viewer, Editor, and Admin role options', () => {
    renderRegister();
    const roleSelect = screen.getByLabelText(/Role/i);
    const options = Array.from(roleSelect.options).map((o) => o.value);
    expect(options).toEqual(['viewer', 'editor', 'admin']);
  });

  it('redirects Editor registrations to /editor', async () => {
    mockRegister.mockResolvedValue({
      access_token: 'tok-ed',
      user: { id: '2', email: 'ed@example.com', role: 'editor', approval_status: 'approved' },
    });

    renderRegister();
    fireEvent.change(screen.getByLabelText(/^Name/i), { target: { value: 'Ed User' } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'ed@example.com' } });
    fireEvent.change(screen.getByLabelText(/Role/i), { target: { value: 'editor' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'StrongPass123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByText('Editor Dashboard Page')).toBeInTheDocument();
    });
    expect(mockRegister).toHaveBeenCalledWith('ed@example.com', 'Ed User', 'StrongPass123', 'editor');
  });

  it('redirects unapproved Admin registration to /dashboard as Viewer', async () => {
    mockRegister.mockResolvedValue({
      access_token: 'tok-vw',
      user: {
        id: '3',
        email: 'adm@example.com',
        role: 'viewer',
        requested_role: 'admin',
        approval_status: 'pending',
      },
    });

    renderRegister();
    fireEvent.change(screen.getByLabelText(/^Name/i), { target: { value: 'Adm Req' } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'adm@example.com' } });
    fireEvent.change(screen.getByLabelText(/Role/i), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'StrongPass123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByText('Public Dashboard Page')).toBeInTheDocument();
    });
    expect(mockRegister).toHaveBeenCalledWith('adm@example.com', 'Adm Req', 'StrongPass123', 'admin');
  });
});
