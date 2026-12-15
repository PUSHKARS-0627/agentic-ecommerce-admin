import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Package,
  Boxes,
  TrendingUp,
  Sparkles,
  FileSpreadsheet,
  Bot,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  Lock,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from '../components/ui/Badge';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Commerce & Stock',
    items: [
      { to: '/products', label: 'Products', icon: Package },
      { to: '/inventory', label: 'Inventory', icon: Boxes },
      { to: '/sales', label: 'Sales', icon: TrendingUp },
    ],
  },
  {
    label: 'Intelligence & Data',
    items: [
      { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
      { to: '/excel', label: 'Excel Import/Export', icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/agents', label: 'AI Agents', icon: Bot, adminOnly: true },
      { to: '/users', label: 'Users & Roles', icon: Users, adminOnly: true },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/products': 'Products',
  '/inventory': 'Inventory',
  '/sales': 'Sales',
  '/assistant': 'AI Assistant',
  '/excel': 'Excel Import/Export',
  '/agents': 'AI Agents',
  '/users': 'Users & Roles',
  '/settings': 'Settings',
};

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Overview';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const SidebarContent = ({ onNavigate }) => (
    <div className="flex flex-col h-full bg-[#09090b] text-zinc-100 select-none">
      {/* Brand header with restrained silver hairline accent */}
      <div className="h-14 px-4 border-b border-zinc-800/90 flex items-center justify-between shrink-0 relative overflow-hidden">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-white text-zinc-950 flex items-center justify-center font-semibold text-xs tracking-tighter">
            M
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white leading-none">
              Monolith
            </p>
            <p className="text-[10px] text-zinc-400 tracking-wide mt-0.5">
              COMMERCE OS
            </p>
          </div>
        </div>
        <span className="h-px w-16 bg-gradient-to-r from-transparent via-zinc-500/60 to-transparent absolute bottom-0 right-4" />
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const locked = item.adminOnly && user?.role !== 'admin';
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-zinc-800/90 text-white border border-zinc-700/70'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {locked && (
                      <Lock
                        className="h-3 w-3 text-zinc-500 shrink-0"
                        title="Admin access required"
                      />
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User profile & Logout */}
      <div className="p-3 border-t border-zinc-800/90 space-y-2.5 shrink-0 bg-[#0c0c0f]">
        <div className="px-2 py-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <RoleBadge role={user?.role} />
          </div>
          <p className="text-[11px] text-zinc-500 truncate mt-0.5">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-canvas text-ink-primary">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-line-dark sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-zinc-950/60"
            />
            <motion.aside
              initial={{ x: -256 }}
              animate={{ x: 0 }}
              exit={{ x: -256 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-64 max-w-[80vw] h-full border-r border-zinc-800"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute top-3.5 right-3 p-1 text-zinc-400 hover:text-white rounded"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-line text-ink-secondary hover:bg-zinc-50"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-ink-muted truncate">
              <span className="hidden sm:inline">Workspace</span>
              <ChevronRight className="h-3.5 w-3.5 hidden sm:inline text-zinc-400" />
              <span className="text-sm font-semibold text-ink-primary truncate">
                {currentTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-ink-muted border border-line rounded px-2 py-1 bg-zinc-50">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-900" />
              Demo Catalog Active
            </span>
            <RoleBadge role={user?.role} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
