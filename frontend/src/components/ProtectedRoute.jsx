import { Navigate, Outlet } from 'react-router-dom';
import { getHomePathForRole, useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRole }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && user?.role !== allowedRole) {
    return <Navigate to={getHomePathForRole(user?.role)} replace />;
  }

  return <Outlet />;
}
