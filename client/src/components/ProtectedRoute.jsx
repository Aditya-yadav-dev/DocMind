import { useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const ProtectedRoute = () => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return <div className="p-10 text-center text-brand-600">Loading...</div>;
  }

  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location.pathname }} replace />;
};

export default ProtectedRoute;