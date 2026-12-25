import { Suspense, lazy, memo, useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';

// Route-level code splitting for fast initial load on phones, tablets & laptops
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const BargainsPage = lazy(() => import('./pages/BargainsPage').then((m) => ({ default: m.BargainsPage })));
const VendorsPage = lazy(() => import('./pages/VendorsPage').then((m) => ({ default: m.VendorsPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const UsersPage = lazy(() => import('./pages/UsersPage').then((m) => ({ default: m.UsersPage })));

function RequireAuth({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}

function RequireRoles({ roles, children }) {
  const { session } = useAuth();
  return roles.includes(session?.role) ? children : <Navigate to="/" replace />;
}

function HomeRoute() {
  const { session } = useAuth();
  return session?.role === 'CUSTOMER' ? <Navigate to="/products" replace /> : <DashboardPage />;
}

function PublicOnly({ children }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
}

const LiquidBackdrop = memo(function LiquidBackdrop({ paused }) {
  return (
    <div className={`liquid-backdrop ${paused ? 'motion-paused' : ''}`} aria-hidden="true">
      <div className="liquid-orb liquid-orb--1" />
      <div className="liquid-orb liquid-orb--2" />
      <div className="liquid-orb liquid-orb--3" />
      <div className="liquid-grid" />
    </div>
  );
});

function RouteLoader() {
  return (
    <div className="route-fallback" role="status" aria-live="polite">
      <div className="row-gap">
        <span className="spinner" style={{ width: 24, height: 24 }} />
        <span className="small text-secondary">Loading view...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [motionPaused, setMotionPaused] = useState(false);
  const toggleMotion = useCallback(() => setMotionPaused((prev) => !prev), []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <LiquidBackdrop paused={motionPaused} />
              <Suspense fallback={<RouteLoader />}>
                <Routes>
                  <Route
                    path="/login"
                    element={
                      <PublicOnly>
                        <LoginPage />
                      </PublicOnly>
                    }
                  />
                  <Route
                    path="/signup"
                    element={
                      <PublicOnly>
                        <SignupPage />
                      </PublicOnly>
                    }
                  />
                  <Route
                    element={
                      <RequireAuth>
                        <AppLayout motionPaused={motionPaused} onToggleMotion={toggleMotion} />
                      </RequireAuth>
                    }
                  >
                    <Route path="/" element={<HomeRoute />} />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/offers" element={<RequireRoles roles={['CUSTOMER', 'VENDOR']}><BargainsPage /></RequireRoles>} />
                    <Route path="/vendors" element={<VendorsPage />} />
                    <Route path="/orders" element={<RequireRoles roles={['CUSTOMER', 'ADMIN']}><OrdersPage /></RequireRoles>} />
                    <Route path="/payments" element={<RequireRoles roles={['CUSTOMER', 'ADMIN']}><PaymentsPage /></RequireRoles>} />
                    <Route path="/users" element={<RequireRoles roles={['ADMIN']}><UsersPage /></RequireRoles>} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
