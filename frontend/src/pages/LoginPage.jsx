import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const DEMO_ACCOUNTS = [
  {
    label: 'Admin',
    email: 'admin@athleticdemo.com',
    pass: 'Admin@123',
    note: 'Full CRUD, users, AI agents',
  },
  {
    label: 'Inventory Manager',
    email: 'inventory@athleticdemo.com',
    pass: 'Inventory@123',
    note: 'Stock & Excel import/export',
  },
  {
    label: 'Analyst',
    email: 'analyst@athleticdemo.com',
    pass: 'Analyst@123',
    note: 'Read-only analytics & reports',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (acct) => {
    setEmail(acct.email);
    setPassword(acct.pass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col justify-between relative overflow-hidden">
      {/* Subtle silver hairline curve background accent */}
      <svg
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-72 opacity-25"
        viewBox="0 0 1440 320"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 240 C 360 120, 1080 280, 1440 80"
          stroke="url(#silverCurve)"
          strokeWidth="1.2"
        />
        <path
          d="M0 280 C 420 180, 1020 310, 1440 140"
          stroke="url(#silverCurve)"
          strokeWidth="0.7"
          strokeDasharray="4 6"
        />
        <defs>
          <linearGradient id="silverCurve" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#27272a" stopOpacity="0" />
            <stop offset="0.5" stopColor="#d4d4d8" stopOpacity="0.9" />
            <stop offset="1" stopColor="#27272a" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>

      <header className="relative z-10 px-6 py-5 flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-white text-zinc-950 flex items-center justify-center font-semibold text-xs">
            M
          </div>
          <span className="text-sm font-semibold tracking-tight">Monolith Commerce</span>
        </div>
        <span className="text-xs text-zinc-400">Agentic Inventory &amp; Admin</span>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md bg-white text-ink-primary rounded-lg border border-zinc-800 shadow-2xl overflow-hidden"
        >
          <div className="px-6 pt-6 pb-5 border-b border-line">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Operations Console
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary mt-1">
              Sign in to workspace
            </h1>
            <p className="text-xs text-ink-muted mt-1">
              Role-based access control for catalog, inventory, sales, and AI agents.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="px-3 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
              >
                {error}
              </div>
            )}

            <Input
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Password"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button type="submit" loading={loading} className="w-full h-10">
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </Button>

            <div className="pt-4 border-t border-line">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted mb-2.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Seeded Demonstration Accounts</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => fillDemo(acct)}
                    className="w-full text-left px-3 py-2 rounded-md border border-line hover:border-zinc-400 hover:bg-zinc-50 transition-colors flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-xs font-medium text-ink-primary">
                        {acct.label}
                      </span>
                      <span className="text-[11px] text-ink-muted block">
                        {acct.email}
                      </span>
                    </div>
                    <span className="text-[11px] text-ink-muted">{acct.note}</span>
                  </button>
                ))}
              </div>
            </div>
          </form>
        </motion.div>
      </main>

      <footer className="relative z-10 px-6 py-4 text-center text-[11px] text-zinc-500">
        Representative Nike-inspired demonstration catalog • JWT + RBAC Protected
      </footer>
    </div>
  );
}
