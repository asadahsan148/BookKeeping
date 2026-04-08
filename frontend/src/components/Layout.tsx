// src/components/Layout.tsx
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/client'

const ROLE_HIERARCHY: Record<string, number> = {
  viewer: 0, agent: 1, admin: 2, super_admin: 3,
}

const NAV_ITEMS = [
  { path: '/dashboard',     icon: '📊', label: 'Dashboard',      minRole: 'agent' },
  { path: '/sales',         icon: '📋', label: 'Sales Records',  minRole: 'agent' },
  { path: '/reports',       icon: '📈', label: 'Reports',        minRole: 'admin' },
  { path: '/edit-requests', icon: '✏️',  label: 'Edit Requests', minRole: 'admin' },
  { path: '/audit-log',     icon: '🔍', label: 'Audit Log',      minRole: 'admin' },
  { path: '/providers',     icon: '🏢', label: 'Providers',      minRole: 'admin' },
  { path: '/users',         icon: '👥', label: 'Users',          minRole: 'super_admin' },
]

export default function Layout() {
  const { user, clearAuth } = useAuthStore()
  const navigate  = useNavigate()
  const location  = useLocation()

  const userLevel   = ROLE_HIERARCHY[user?.role ?? 'viewer'] ?? 0
  const visibleNav  = NAV_ITEMS.filter(
    (item) => userLevel >= (ROLE_HIERARCHY[item.minRole] ?? 99)
  )

  const handleLogout = async () => {
    try { await authApi.logout() } catch { /* ignore */ }
    clearAuth()
    navigate('/login')
  }

  const initials = user?.name?.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) ?? 'U'
  const currentPage = visibleNav.find((n) => location.pathname.startsWith(n.path))

  return (
    <div className="app-layout">
      {/* ── Sidebar ────────────────────────────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-icon">📒</div>
          <div>
            <div className="logo-text">CallBook</div>
            <div className="logo-sub">COMMISSION TRACKER</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Main Menu</div>
          {visibleNav.map((item) => (
            <button
              key={item.path}
              id={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
              className={`nav-item ${location.pathname.startsWith(item.path) ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role?.replace(/_/g, ' ')}</div>
          </div>
          <button
            id="btn-logout"
            className="btn btn-ghost btn-sm"
            onClick={handleLogout}
            title="Logout"
          >
            🚪
          </button>
        </div>
      </aside>

      {/* ── Main Content ────────────────────────────────────────────────── */}
      <div className="main-content">
        <header className="topbar">
          <h2 className="topbar-title">
            {currentPage?.icon} {currentPage?.label ?? 'Dashboard'}
          </h2>
          <div className="topbar-actions">
            <span className="text-muted text-sm">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
              })}
            </span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
