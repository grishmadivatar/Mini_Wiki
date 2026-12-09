import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import { useAuth } from './hooks/useAuth.js';
import { ROLES } from './utils/constants';

import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Articles from './pages/Articles.jsx';
import ArticleDetails from './pages/ArticleDetails.jsx';
import ArticleEditor from './pages/ArticleEditor.jsx';
import ArticleVersionCompare from './pages/ArticleVersionCompare.jsx';
import KnowledgeBase from './pages/KnowledgeBase.jsx';
import DocumentDetails from './pages/DocumentDetails.jsx';
import UploadDocument from './pages/UploadDocument.jsx';
import AIChat from './pages/AIChat.jsx';
import Search from './pages/Search.jsx';
import Categories from './pages/Categories.jsx';
import Profile from './pages/Profile.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import NotFound from './pages/NotFound.jsx';

function RootRedirect() {
  const { user, token } = useAuth();
  return <Navigate to={user && token ? '/dashboard' : '/login'} replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/articles" element={<Articles />} />
        <Route
          path="/articles/new"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EDITOR]}>
              <ArticleEditor />
            </ProtectedRoute>
          }
        />
        <Route path="/articles/:id" element={<ArticleDetails />} />
        <Route
          path="/articles/:id/edit"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EDITOR]}>
              <ArticleEditor />
            </ProtectedRoute>
          }
        />
        <Route path="/articles/:id/compare" element={<ArticleVersionCompare />} />
        <Route path="/knowledge-base" element={<KnowledgeBase />} />
        <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
        <Route
          path="/upload"
          element={
            <ProtectedRoute adminOnly>
              <UploadDocument />
            </ProtectedRoute>
          }
        />
        <Route path="/chat" element={<AIChat />} />
        <Route path="/search" element={<Search />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/profile" element={<Profile />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute adminOnly>
              <AdminUsers />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
