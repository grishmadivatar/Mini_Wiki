import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Spinner from '../components/common/Spinner.jsx';
import { ROLES } from '../utils/constants';

export function ProtectedRoute({ children, adminOnly = false, allowedRoles = null }) {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Spinner center label="Checking your session…" />;
  }

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && user.role !== ROLES.ADMIN) {
    return <Navigate to="/dashboard" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default ProtectedRoute;
