import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogIn, LogOut, User as UserIcon } from 'lucide-react';
import Badge from '../common/Badge.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import './Topbar.css';

export function Topbar() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/dashboard');
  }

  const initials = (user?.full_name || user?.email || '?')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="topbar">
      <div className="topbar__title">Internal Knowledge Base Portal</div>
      <div className="topbar__user">
        {user ? (
          <>
            <button
              type="button"
              className="topbar__user-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="topbar__avatar">{initials}</span>
              <span className="topbar__name">{user.full_name}</span>
              <Badge tone={user.role === 'admin' ? 'info' : user.role === 'editor' ? 'success' : 'default'}>
                {user.role}
              </Badge>
              <ChevronDown size={16} />
            </button>
            {menuOpen ? (
              <div className="topbar__menu" onMouseLeave={() => setMenuOpen(false)}>
                <button
                  type="button"
                  className="topbar__menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/profile');
                  }}
                >
                  <UserIcon size={16} /> Profile
                </button>
                <button type="button" className="topbar__menu-item" onClick={handleLogout}>
                  <LogOut size={16} /> Logout
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="row">
            <Badge tone="default">Viewer (Public)</Badge>
            <Link to="/login" className="btn btn--secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px' }}>
              <LogIn size={15} /> Editor / Admin Login
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

export default Topbar;
