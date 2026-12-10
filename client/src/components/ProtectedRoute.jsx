import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Loader from './Loader';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="Checking your session" />;
  return user ? children : <Navigate to="/login" replace state={{ from: location }} />;
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Checking permissions" />;
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'admin' ? children : <Navigate to="/dashboard" replace />;
}
