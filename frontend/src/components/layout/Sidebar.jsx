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
  FileEdit,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { ROLES } from '../../utils/constants';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/search', labelKey: 'nav.search', icon: SearchIcon },
  { to: '/chat', labelKey: 'nav.aiAssistant', icon: MessageSquareText },
  { to: '/knowledge-base', labelKey: 'nav.knowledgeBase', icon: BookOpen },
  { to: '/articles', labelKey: 'nav.articles', icon: BookText },
  { to: '/categories', labelKey: 'nav.categories', icon: FolderKanban },
  { to: '/editor', labelKey: 'nav.editorDashboard', icon: FileEdit, editorOrAdmin: true },
  { to: '/articles/new', labelKey: 'nav.newArticle', icon: FilePlus2, editorOrAdmin: true },
  { to: '/upload', labelKey: 'nav.uploadDocument', icon: UploadCloud, editorOrAdmin: true },
];

const ADMIN_ITEMS = [
  { to: '/admin', labelKey: 'nav.adminDashboard', icon: ShieldCheck },
  { to: '/admin/users', labelKey: 'nav.userManagement', icon: Users },
];

export function Sidebar() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isAdmin = user?.role === ROLES.ADMIN;
  const isEditorOrAdmin = isAdmin || user?.role === ROLES.EDITOR;

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <BookMarked size={22} />
        <span>{t('app.brand')}</span>
      </div>
      <nav className="sidebar__nav">
        {NAV_ITEMS.filter(
          (item) =>
            (!item.authOnly || Boolean(user)) &&
            (!item.adminOnly || isAdmin) &&
            (!item.editorOrAdmin || isEditorOrAdmin)
        ).map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/articles'}
            className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
          >
            <Icon size={18} />
            <span>{t(labelKey)}</span>
          </NavLink>
        ))}
        {isAdmin ? (
          <>
            <div className="sidebar__section-label">{t('nav.administration')}</div>
            {ADMIN_ITEMS.map(({ to, labelKey, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/admin'}
                className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
              >
                <Icon size={18} />
                <span>{t(labelKey)}</span>
              </NavLink>
            ))}
          </>
        ) : null}
      </nav>
    </aside>
  );
}

export default Sidebar;
