import { useEffect, useState } from 'react';
import { Server, ShieldCheck, UserCheck } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge, RoleBadge } from '../components/ui/Badge';

export function SettingsPage() {
  const { user, updateLocalUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [systemStatus, setSystemStatus] = useState(null);

  useEffect(() => {
    api
      .get('/settings/status')
      .then((res) => setSystemStatus(res.data.data))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast({ type: 'error', title: 'Name cannot be empty.' });
      return;
    }
    setSaving(true);
    try {
      const res = await api.patch('/auth/profile', { name: name.trim() });
      updateLocalUser(res.data.data.user);
      showToast({ type: 'success', title: 'Profile updated' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
          Settings &amp; System Status
        </h1>
        <p className="text-xs text-ink-muted mt-0.5">
          Manage your profile and verify backend, MongoDB, and Gemini API configuration status.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-ink-secondary" />
              <div>
                <CardTitle>Profile Preferences</CardTitle>
                <CardDescription>Role assignments are controlled by Admins</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input
                label="Display Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input label="Email Address" value={user?.email || ''} disabled />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-ink-muted">Assigned Role</span>
                <RoleBadge role={user?.role} />
              </div>
              <Button type="submit" loading={saving} className="w-full">
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* System Status Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-ink-secondary" />
              <div>
                <CardTitle>Backend &amp; Integration Status</CardTitle>
                <CardDescription>Live server telemetry (no secrets exposed)</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-line">
              <span className="text-ink-muted">MongoDB Connection</span>
              <Badge variant={systemStatus?.databaseConnected ? 'dark' : 'danger'}>
                {systemStatus?.databaseConnected ? 'Connected' : 'Checking / Disconnected'}
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-line">
              <span className="text-ink-muted">Gemini AI Integration</span>
              <Badge variant={systemStatus?.geminiConfigured ? 'dark' : 'warning'}>
                {systemStatus?.geminiConfigured
                  ? `Configured (${systemStatus.geminiModel})`
                  : 'API Key Missing'}
              </Badge>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-line">
              <span className="text-ink-muted">Runtime Environment</span>
              <span className="font-mono text-ink-primary">
                {systemStatus?.environment || 'development'}
              </span>
            </div>
            {systemStatus?.counts && (
              <div className="pt-2 grid grid-cols-2 gap-2">
                <div className="border border-line rounded p-2.5">
                  <span className="text-ink-muted block">Products</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {systemStatus.counts.products}
                  </span>
                </div>
                <div className="border border-line rounded p-2.5">
                  <span className="text-ink-muted block">Sales Records</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {systemStatus.counts.sales}
                  </span>
                </div>
                <div className="border border-line rounded p-2.5">
                  <span className="text-ink-muted block">Human Users</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {systemStatus.counts.users}
                  </span>
                </div>
                <div className="border border-line rounded p-2.5">
                  <span className="text-ink-muted block">Active Agents</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {systemStatus.counts.activeAgents}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="p-4 flex items-start gap-3">
        <ShieldCheck className="h-4 w-4 text-ink-secondary shrink-0 mt-0.5" />
        <p className="text-xs text-ink-muted leading-relaxed">
          Security notice: JWT secrets, Gemini API keys, and agent API key hashes reside exclusively on the Express backend and are never bundled into the Vite frontend build.
        </p>
      </Card>
    </div>
  );
}
