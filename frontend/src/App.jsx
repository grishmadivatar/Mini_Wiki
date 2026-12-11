import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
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
import EditorDashboard from './pages/EditorDashboard.jsx';
import NotFound from './pages/NotFound.jsx';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/search" element={<Search />} />
        <Route path="/knowledge-base" element={<KnowledgeBase />} />
        <Route path="/knowledge-base/:id" element={<DocumentDetails />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/articles/:id" element={<ArticleDetails />} />
        <Route path="/articles/:id/compare" element={<ArticleVersionCompare />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/chat" element={<AIChat />} />

        <Route
          path="/editor"
          element={
            <ProtectedRoute allowedRoles={[ROLES.EDITOR, ROLES.ADMIN]}>
              <EditorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/articles/new"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EDITOR]}>
              <ArticleEditor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/articles/:id/edit"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EDITOR]}>
              <ArticleEditor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/upload"
          element={
            <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.EDITOR]}>
              <UploadDocument />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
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
