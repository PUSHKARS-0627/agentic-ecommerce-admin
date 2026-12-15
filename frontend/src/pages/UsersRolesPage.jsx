import { useCallback, useEffect, useState } from 'react';
import { Plus, Shield, Users } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Badge, RoleBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Skeleton,
} from '../components/ui/Table';

export function UsersRolesPage() {
  const { user: currentUser, hasRole } = useAuth();
  const { showToast } = useToast();
  const isAdmin = hasRole('admin');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'analyst',
  });

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/auth/users');
      setUsers(res.data.data.items);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load users',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center">
        <Shield className="h-8 w-8 text-ink-muted mx-auto mb-3" />
        <h2 className="text-base font-semibold text-ink-primary">Administrator Access Required</h2>
        <p className="text-xs text-ink-muted mt-1">
          Only administrators can view user accounts, assign roles, or activate/deactivate access.
        </p>
      </Card>
    );
  }

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.password.length < 6) {
      showToast({
        type: 'error',
        title: 'Invalid input',
        description: 'Name, valid email, and password (min 6 chars) are required.',
      });
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/users', form);
      showToast({ type: 'success', title: 'User account created' });
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'analyst' });
      fetchUsers();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Create user failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await api.patch(`/auth/users/${userId}`, { role: nextRole });
      showToast({ type: 'success', title: 'User role updated' });
      fetchUsers();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: getApiErrorMessage(err),
      });
    }
  };

  const handleToggleActive = async (target) => {
    try {
      await api.patch(`/auth/users/${target.id}`, { isActive: !target.isActive });
      showToast({
        type: 'success',
        title: target.isActive ? 'User deactivated' : 'User activated',
      });
      fetchUsers();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Status update failed',
        description: getApiErrorMessage(err),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Users &amp; Role-Based Access Control
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Manage human workspace accounts across Admin, Inventory Manager, and Analyst roles.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Create User
        </Button>
      </div>

      {/* Role Reference */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold">Admin</span>
            <RoleBadge role="admin" />
          </div>
          <p className="text-xs text-ink-muted">
            Full access: product CRUD, inventory updates, sales, Excel, users, and AI agent credentials.
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold">Inventory Manager</span>
            <RoleBadge role="inventory_manager" />
          </div>
          <p className="text-xs text-ink-muted">
            Can view products/sales, adjust stock levels, and upload/download Excel inventory sheets.
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold">Analyst</span>
            <RoleBadge role="analyst" />
          </div>
          <p className="text-xs text-ink-muted">
            Read-only analytics access: dashboards, products, sales reports, and exports. Cannot mutate data.
          </p>
        </Card>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-ink-secondary" />
            <div>
              <CardTitle>Workspace Accounts</CardTitle>
              <CardDescription>Self-role modification is restricted</CardDescription>
            </div>
          </div>
        </CardHeader>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>User</TableHeaderCell>
                <TableHeaderCell>Role</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Last Login</TableHeaderCell>
                <TableHeaderCell className="text-right">Controls</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <p className="text-sm font-medium text-ink-primary">
                        {u.name} {isSelf && <span className="text-[11px] text-ink-muted">(You)</span>}
                      </p>
                      <p className="text-xs text-ink-muted">{u.email}</p>
                    </TableCell>
                    <TableCell>
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        aria-label={`Role for ${u.name}`}
                        className="h-8 px-2.5 text-xs bg-white border border-line rounded-md disabled:bg-zinc-100 disabled:text-ink-muted"
                      >
                        <option value="admin">Admin</option>
                        <option value="inventory_manager">Inventory Manager</option>
                        <option value="analyst">Analyst</option>
                      </select>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? 'dark' : 'danger'}>
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted tabular-nums">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={u.isActive ? 'dangerOutline' : 'secondary'}
                        disabled={isSelf}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Workspace User"
        description="Passwords are hashed with bcrypt before persisting."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Jordan Lee"
          />
          <Input
            label="Email Address"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="jordan@company.com"
          />
          <Input
            label="Temporary Password (min 6 characters)"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Select
            label="Assigned Role"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="analyst">Analyst (Read-only)</option>
            <option value="inventory_manager">Inventory Manager</option>
            <option value="admin">Admin</option>
          </Select>

          <div className="pt-3 border-t border-line flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
