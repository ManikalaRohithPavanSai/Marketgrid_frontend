import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Store,
  ClipboardList,
  CreditCard,
  UserCircle2,
  Users,
  LogOut,
  ShoppingBag,
  Handshake,
  Menu,
  X,
  Hexagon,
  Pause,
  Play,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CartDrawer } from './CartDrawer';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true, roles: ['VENDOR', 'ADMIN'] },
  { to: '/products', label: 'Shop', icon: Package, roles: ['CUSTOMER'] },
  { to: '/products', label: 'Marketplace & Inventory', icon: Package, roles: ['VENDOR', 'ADMIN'] },
  { to: '/offers', label: 'Offers', icon: Handshake, roles: ['CUSTOMER', 'VENDOR'] },
  { to: '/vendors', label: 'Stores', icon: Store, roles: ['CUSTOMER', 'VENDOR', 'ADMIN'] },
  { to: '/orders', label: 'Orders', icon: ClipboardList, roles: ['CUSTOMER', 'ADMIN'] },
  { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['CUSTOMER', 'ADMIN'] },
  { to: '/users', label: 'User Access', icon: Users, roles: ['ADMIN'] },
  { to: '/profile', label: 'Account', icon: UserCircle2, roles: ['CUSTOMER', 'VENDOR', 'ADMIN'] },
];

const TITLES = {
  '/': 'Overview',
  '/products': 'Marketplace & Inventory',
  '/offers': 'Offers',
  '/vendors': 'Stores',
  '/orders': 'Orders',
  '/payments': 'Payments',
  '/users': 'User Access',
  '/profile': 'Account',
};

export function AppLayout({ motionPaused, onToggleMotion }) {
  const { session, profile, logout } = useAuth();
  const { count, openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const displayName = profile?.name || session?.email?.split('@')[0] || 'Member';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const role = session?.role || 'CUSTOMER';
  const pageTitle = location.pathname === '/products' && role === 'CUSTOMER'
    ? 'Shop'
    : location.pathname === '/offers' && role === 'CUSTOMER'
      ? 'My Offers'
    : TITLES[location.pathname] || 'MarketGrid';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-scrim ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`glass-panel sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="row-between">
          <div className="sidebar-brand">
            <div className="brand-mark">
              <Hexagon size={21} strokeWidth={2.2} />
            </div>
            <div>MarketGrid</div>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--icon mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.filter((item) => item.roles.includes(role)).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-meta">
            <div className="avatar">{initials || 'MG'}</div>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-user-name">{displayName}</div>
              <div className="sidebar-user-role">
                {role}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn--glass btn--sm btn--full" onClick={handleLogout}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="glass-panel topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn--glass btn--icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn--glass btn--icon"
              onClick={onToggleMotion}
              aria-label={motionPaused ? 'Resume background motion' : 'Pause background motion'}
              title={motionPaused ? 'Resume background motion' : 'Pause background motion'}
            >
              {motionPaused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            {role === 'CUSTOMER' && <button
              type="button"
              className="btn btn--glass cart-btn"
              onClick={openCart}
              aria-label={`Open cart (${count} items)`}
            >
              <ShoppingBag size={17} />
              <span>Cart</span>
              {count > 0 && <span className="cart-count">{count}</span>}
            </button>}
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      {role === 'CUSTOMER' && <CartDrawer />}
    </div>
  );
}
