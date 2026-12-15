import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Plus,
  KeyRound,
  Copy,
  Check,
  Shield,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  EmptyState,
  Skeleton,
} from '../components/ui/Table';

const PROFILES = {
  'Inventory Reader': ['read:products', 'read:inventory'],
  'Inventory Manager': ['read:products', 'read:inventory', 'write:inventory'],
  'Sales Analyst': ['read:products', 'read:sales'],
  'Full Read-Only': ['read:products', 'read:inventory', 'read:sales'],
  Custom: [],
};

const ALL_PERMS = [
  { id: 'read:products', label: 'read:products — View catalog & product details' },
  { id: 'read:inventory', label: 'read:inventory — View stock & low-stock alerts' },
  { id: 'write:inventory', label: 'write:inventory — Adjust stock levels' },
  { id: 'read:sales', label: 'read:sales — View sales ledger & revenue summaries' },
];

export function AiAgentsPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('admin');

  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    profile: 'Inventory Reader',
    permissions: PROFILES['Inventory Reader'],
  });
  const [saving, setSaving] = useState(false);

  const [revealedKey, setRevealedKey] = useState(null);
  const [copied, setCopied] = useState(false);

  const fetchAgents = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/agents');
      setAgents(res.data.data.items);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load agents',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center">
        <Shield className="h-8 w-8 text-ink-muted mx-auto mb-3" />
        <h2 className="text-base font-semibold text-ink-primary">Administrator Access Required</h2>
        <p className="text-xs text-ink-muted mt-1">
          Only administrators can register AI agents, generate API keys, and manage permissions.
        </p>
      </Card>
    );
  }

  const handleProfileChange = (profile) => {
    setForm((prev) => ({
      ...prev,
      profile,
      permissions: profile === 'Custom' ? prev.permissions : PROFILES[profile],
    }));
  };

  const togglePermission = (perm) => {
    setForm((prev) => {
      const exists = prev.permissions.includes(perm);
      const next = exists
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm];
      return { ...prev, profile: 'Custom', permissions: next };
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast({ type: 'error', title: 'Agent name is required.' });
      return;
    }
    if (form.permissions.length === 0) {
      showToast({ type: 'error', title: 'Select at least one permission.' });
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/agents', form);
      setCreateOpen(false);
      setRevealedKey({
        name: res.data.data.agent.name,
        apiKey: res.data.data.apiKey,
      });
      setForm({
        name: '',
        description: '',
        profile: 'Inventory Reader',
        permissions: PROFILES['Inventory Reader'],
      });
      fetchAgents();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to create agent',
        description: getApiErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (agent) => {
    try {
      await api.patch(`/agents/${agent.id}`, { isActive: !agent.isActive });
      showToast({
        type: 'success',
        title: agent.isActive ? 'Agent deactivated' : 'Agent activated',
        description: agent.name,
      });
      fetchAgents();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: getApiErrorMessage(err),
      });
    }
  };

  const handleRotateKey = async (agent) => {
    try {
      const res = await api.post(`/agents/${agent.id}/rotate-key`);
      setRevealedKey({
        name: res.data.data.name,
        apiKey: res.data.data.apiKey,
      });
      fetchAgents();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Key rotation failed',
        description: getApiErrorMessage(err),
      });
    }
  };

  const copyKey = async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            AI Agents &amp; API Credentials
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Register external agents and MCP clients with SHA-256 hashed API keys and granular permissions.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Register Agent
        </Button>
      </div>

      {/* Agents Table */}
      <Card>
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : agents.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="No registered agents"
            description="Create an agent to issue a scoped API key for MCP or JSON API clients."
          />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Agent</TableHeaderCell>
                <TableHeaderCell>Key Prefix</TableHeaderCell>
                <TableHeaderCell>Permissions</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Created</TableHeaderCell>
                <TableHeaderCell className="text-right">Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {agents.map((agent) => (
                <TableRow key={agent.id}>
                  <TableCell>
                    <p className="text-sm font-medium text-ink-primary">{agent.name}</p>
                    {agent.description && (
                      <p className="text-[11px] text-ink-muted max-w-xs truncate">
                        {agent.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-ink-secondary">
                    {agent.keyPrefix}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {agent.permissions.map((perm) => (
                        <Badge key={perm} variant="outline" className="font-mono">
                          {perm}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={agent.isActive ? 'dark' : 'danger'}>
                      {agent.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                    {new Date(agent.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleRotateKey(agent)}
                        title="Rotate API key"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Rotate Key
                      </Button>
                      <Button
                        size="sm"
                        variant={agent.isActive ? 'dangerOutline' : 'secondary'}
                        onClick={() => handleToggleActive(agent)}
                      >
                        {agent.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Agent API Usage Documentation */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-ink-secondary" />
            <div>
              <CardTitle>Agent-Facing JSON API Reference</CardTitle>
              <CardDescription>
                Authenticate external clients via <code className="font-mono">X-API-Key: agk_...</code> or <code className="font-mono">Authorization: Bearer agk_...</code>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">GET /api/agent/products</p>
              <p className="text-ink-muted">Requires: read:products • Supports ?search, ?category, ?page, ?limit</p>
            </div>
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">GET /api/agent/products/:id</p>
              <p className="text-ink-muted">Requires: read:products • Lookup by Product ID or SKU</p>
            </div>
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">GET /api/agent/inventory</p>
              <p className="text-ink-muted">Requires: read:inventory • Stock summary &amp; size variants</p>
            </div>
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">GET /api/agent/inventory/low-stock</p>
              <p className="text-ink-muted">Requires: read:inventory • Products at or below threshold</p>
            </div>
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">GET /api/agent/sales</p>
              <p className="text-ink-muted">Requires: read:sales • Sales records &amp; period revenue summary</p>
            </div>
            <div className="border border-line rounded-md p-3 space-y-1">
              <p className="font-mono font-medium">POST /api/agent/inventory/update</p>
              <p className="text-ink-muted">Requires: write:inventory • Body: {`{ sku, mode, quantity, reason }`}</p>
            </div>
          </div>

          <pre className="bg-zinc-950 text-zinc-200 p-4 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
{`# Read inventory with an Inventory Reader or Manager key
curl -H "X-API-Key: agk_your_key_here" \\
  http://localhost:5000/api/agent/inventory/low-stock

# Update stock (rejected with HTTP 403 if key lacks write:inventory)
curl -X POST -H "Content-Type: application/json" \\
  -H "X-API-Key: agk_your_key_here" \\
  -d '{"sku":"DEMO-RUN-002","mode":"delta","quantity":5,"reason":"MCP restock"}' \\
  http://localhost:5000/api/agent/inventory/update`}
          </pre>
        </CardContent>
      </Card>

      {/* Register Agent Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New AI Agent"
        description="A new API key will be generated and displayed once."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Agent Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Warehouse MCP Worker"
          />
          <Input
            label="Description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Purpose and deployment context..."
          />
          <Select
            label="Permission Profile"
            value={form.profile}
            onChange={(e) => handleProfileChange(e.target.value)}
          >
            {Object.keys(PROFILES).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>

          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-secondary">Granular Permissions</p>
            <div className="space-y-2 border border-line rounded-md p-3">
              {ALL_PERMS.map((perm) => (
                <label key={perm.id} className="flex items-center gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(perm.id)}
                    onChange={() => togglePermission(perm.id)}
                    className="rounded border-zinc-300"
                  />
                  <span>{perm.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-line flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Generate Key &amp; Register
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-Time Key Reveal Modal */}
      <Modal
        open={Boolean(revealedKey)}
        onClose={() => setRevealedKey(null)}
        title="Agent API Key Generated"
        description="Copy this key now. Only its SHA-256 hash is stored in MongoDB."
      >
        {revealedKey && (
          <div className="space-y-4">
            <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
              For security, this API key will not be displayed again after you close this dialog.
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1">
                Agent: <span className="text-ink-primary">{revealedKey.name}</span>
              </p>
              <div className="flex items-center gap-2 bg-zinc-950 text-white p-3 rounded-md font-mono text-xs">
                <KeyRound className="h-4 w-4 text-zinc-400 shrink-0" />
                <span className="flex-1 break-all">{revealedKey.apiKey}</span>
                <button
                  type="button"
                  onClick={() => copyKey(revealedKey.apiKey)}
                  className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-white shrink-0"
                  aria-label="Copy API key"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setRevealedKey(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
