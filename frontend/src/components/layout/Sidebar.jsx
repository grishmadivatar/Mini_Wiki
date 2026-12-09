import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  BookText,
  FilePlus2,
  UploadCloud,
  MessageSquareText,
  Search as SearchIcon,
  FolderKanban,
  ShieldCheck,
  Users,
  BookMarked,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { ROLES } from '../../utils/constants';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/articles', label: 'Wiki Articles', icon: BookText },
  { to: '/articles/new', label: 'New Article', icon: FilePlus2, editorOrAdmin: true },
  { to: '/knowledge-base', label: 'Knowledge Base', icon: BookOpen },
  { to: '/upload', label: 'Upload Document', icon: UploadCloud, adminOnly: true },
  { to: '/chat', label: 'AI Assistant', icon: MessageSquareText },
  { to: '/search', label: 'Search', icon: SearchIcon },
  { to: '/categories', label: 'Categories', icon: FolderKanban },
];

const ADMIN_ITEMS = [
  { to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck },
  { to: '/admin/users', label: 'User Management', icon: Users },
];

export function Sidebar() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const isEditorOrAdmin = isAdmin || user?.role === ROLES.EDITOR;

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <BookMarked size={22} />
        <span>Mini Wiki</span>
      </div>
      <nav className="sidebar__nav">
        {NAV_ITEMS.filter(
          (item) => (!item.adminOnly || isAdmin) && (!item.editorOrAdmin || isEditorOrAdmin)
        ).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/articles'}
            className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
        {isAdmin ? (
          <>
            <div className="sidebar__section-label">Administration</div>
            {ADMIN_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/admin'}
                className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </>
        ) : null}
      </nav>
    </aside>
  );
}

export default Sidebar;
