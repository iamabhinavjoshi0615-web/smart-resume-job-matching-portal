import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { getHomePathForRole, useAuth } from './context/AuthContext';
import CandidateDashboard from './pages/CandidateDashboard';
import LoginPage from './pages/LoginPage';
import RecruiterDashboard from './pages/RecruiterDashboard';
import RegisterPage from './pages/RegisterPage';

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathForRole(user?.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute allowedRole="CANDIDATE" />}>
        <Route path="/candidate" element={<CandidateDashboard />} />
      </Route>

      <Route element={<ProtectedRoute allowedRole="RECRUITER" />}>
        <Route path="/recruiter" element={<RecruiterDashboard />} />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
