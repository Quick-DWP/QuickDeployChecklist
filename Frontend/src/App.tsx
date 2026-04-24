import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import RequestFormPage from './pages/RequestFormPage';
import RequestListPage from './pages/RequestListPage.tsx';
import LoginPage from './pages/LoginPage';
import AdminSetupPage from './pages/AdminSetupPage';
import './index.css';

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isLoginRoute = location.pathname === '/login';
  const isRequestsRoute = location.pathname === '/requests';
  const isAdminRoute = location.pathname === '/admin-setup';
  const isAdmin = user?.role === 'Admin';
  const showNav = Boolean(user) && !isLoginRoute;
  const wrapClassName = (isRequestsRoute || isAdminRoute) ? 'form-wrap form-wrap-wide' : 'form-wrap';

  return (
    <main className="app-shell">
      <div className="app-grid" aria-hidden="true" />

      <section className={wrapClassName}>
        <header className="hero">
          <h1>Deploy Request</h1>
          <p>AppDeployChecklist</p>
        </header>

        {showNav ? (
          <nav className="app-nav" aria-label="Primary">
            <div className="app-nav-main">
              <button className={isRequestsRoute ? 'app-nav-link active' : 'app-nav-link'} onClick={() => navigate('/requests')}>
                Request List
              </button>
              {isAdmin ? (
                <button className={isAdminRoute ? 'app-nav-link active' : 'app-nav-link'} onClick={() => navigate('/admin-setup')}>
                  Admin Setup
                </button>
              ) : null}
            </div>

            <div className="app-nav-side">
              <div className="app-nav-user">
                <strong>{user?.search_name || user?.name}</strong>
                <small>{user?.role}</small>
              </div>
              <button
                className="app-nav-logout"
                onClick={() => {
                  logout();
                  navigate('/login', { replace: true });
                }}
              >
                Logout
              </button>
            </div>
          </nav>
        ) : null}

        <Routes>
          <Route path="/" element={<Navigate to={user ? '/requests' : '/login'} replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/form" element={<ProtectedRoute isAuthed={Boolean(user)}><RequestFormPage /></ProtectedRoute>} />
          <Route path="/requests" element={<ProtectedRoute isAuthed={Boolean(user)}><RequestListPage /></ProtectedRoute>} />
          <Route path="/admin-setup" element={<ProtectedRoute isAuthed={Boolean(user)}><AdminOnlyRoute role={user?.role}><AdminSetupPage /></AdminOnlyRoute></ProtectedRoute>} />
        </Routes>
      </section>
    </main>
  );
}

function ProtectedRoute({ isAuthed, children }: { isAuthed: boolean; children: ReactNode }) {
  if (!isAuthed) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminOnlyRoute({ role, children }: { role?: string; children: ReactNode }) {
  if (role !== 'Admin') {
    return <Navigate to="/requests" replace />;
  }
  return <>{children}</>;
}
