import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Boxes, Search, SlidersHorizontal, History } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Badge, StockStatusBadge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Pagination,
  EmptyState,
  Skeleton,
} from '../components/ui/Table';

export function InventoryPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canModifyStock = hasRole('admin', 'inventory_manager');

  const [inventory, setInventory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    size: '',
    mode: 'delta',
    quantity: '',
    reason: 'Warehouse stock update',
  });
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, lowRes, histRes] = await Promise.all([
        api.get('/inventory', {
          params: { search, status: statusFilter, page, limit: 15 },
        }),
        api.get('/inventory/low-stock', { params: { limit: 20 } }),
        api.get('/inventory/history', { params: { limit: 15 } }),
      ]);
      setInventory(invRes.data.data.items);
      setSummary(invRes.data.data.summary);
      setPagination(invRes.data.data.pagination);
      setLowStockItems(lowRes.data.data.items);
      setHistory(histRes.data.data.items);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load inventory',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(fetchAll, 160);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  const openAdjustModal = (product) => {
    setAdjustTarget(product);
    setAdjustForm({
      size: product.sizes?.[0]?.size || '',
      mode: 'delta',
      quantity: '5',
      reason: 'Manual stock adjustment',
    });
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Number(adjustForm.quantity);
    if (!Number.isFinite(qty) || !Number.isInteger(qty)) {
      showToast({ type: 'error', title: 'Quantity must be a whole number.' });
      return;
    }

    setSaving(true);
    try {
      await api.post('/inventory/update', {
        productId: adjustTarget._id,
        size: adjustTarget.sizes?.length > 0 && adjustForm.size ? adjustForm.size : undefined,
        mode: adjustForm.mode,
        quantity: qty,
        reason: adjustForm.reason.trim() || 'Manual stock adjustment',
      });
      showToast({
        type: 'success',
        title: 'Stock updated',
        description: `${adjustTarget.sku} inventory updated and logged.`,
      });
      setAdjustTarget(null);
      fetchAll();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Stock update failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Inventory Control
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Product and size-level stock levels, threshold alerts, and audit history.
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted">SKUs</p>
            <p className="text-xl font-semibold tabular-nums mt-1">{summary.totalProducts}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted">Total Units</p>
            <p className="text-xl font-semibold tabular-nums mt-1">
              {Number(summary.totalStockUnits).toLocaleString()}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted">Stock Value</p>
            <p className="text-xl font-semibold tabular-nums mt-1">
              ${Number(summary.totalInventoryValue).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted">Low Stock</p>
            <p className="text-xl font-semibold tabular-nums mt-1 text-amber-700">
              {summary.lowStockCount}
            </p>
          </Card>
          <Card className="p-4 col-span-2 lg:col-span-1">
            <p className="text-[11px] uppercase tracking-wider text-ink-muted">Out of Stock</p>
            <p className="text-xl font-semibold tabular-nums mt-1 text-red-700">
              {summary.outOfStockCount}
            </p>
          </Card>
        </div>
      )}

      {/* Low Stock Dedicated Section */}
      {lowStockItems.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <div>
                <CardTitle>Low &amp; Out-of-Stock Products ({lowStockItems.length})</CardTitle>
                <CardDescription>Products requiring immediate replenishment</CardDescription>
              </div>
            </div>
          </CardHeader>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {lowStockItems.map((item) => (
              <div
                key={item._id}
                className="border border-line rounded-md p-3 flex items-center justify-between gap-3 bg-zinc-50/50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-primary truncate">{item.name}</p>
                  <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                    {item.sku} • Stock: {item.stockQuantity} / min {item.lowStockThreshold}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StockStatusBadge
                    stockQuantity={item.stockQuantity}
                    lowStockThreshold={item.lowStockThreshold}
                  />
                  {canModifyStock && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openAdjustModal(item)}
                    >
                      Restock
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Main Inventory Table */}
      <Card>
        <div className="p-4 border-b border-line flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search inventory by name or SKU..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900"
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Stock Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : inventory.length === 0 ? (
          <EmptyState icon={Boxes} title="No matching inventory items" />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Product / SKU</TableHeaderCell>
                  <TableHeaderCell>Size Breakdown</TableHeaderCell>
                  <TableHeaderCell className="text-right">Total</TableHeaderCell>
                  <TableHeaderCell className="text-right">Threshold</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  {canModifyStock && (
                    <TableHeaderCell className="text-right">Update</TableHeaderCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {inventory.map((item) => (
                  <TableRow key={item._id}>
                    <TableCell>
                      <p className="text-sm font-medium text-ink-primary">{item.name}</p>
                      <p className="text-[11px] font-mono text-ink-muted">{item.sku}</p>
                    </TableCell>
                    <TableCell>
                      {item.sizes?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.sizes.map((s) => (
                            <span
                              key={s.size}
                              className={`px-1.5 py-0.5 text-[11px] font-mono rounded border ${
                                s.stock === 0
                                  ? 'border-red-200 bg-red-50 text-red-700'
                                  : 'border-line bg-zinc-50 text-ink-secondary'
                              }`}
                            >
                              {s.size}: {s.stock}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">Single SKU</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {item.stockQuantity}
                    </TableCell>
                    <TableCell className="text-right text-ink-muted tabular-nums">
                      {item.lowStockThreshold}
                    </TableCell>
                    <TableCell>
                      <StockStatusBadge
                        stockQuantity={item.stockQuantity}
                        lowStockThreshold={item.lowStockThreshold}
                      />
                    </TableCell>
                    {canModifyStock && (
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openAdjustModal(item)}
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          Adjust
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Inventory History */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-ink-secondary" />
            <div>
              <CardTitle>Inventory Audit History</CardTitle>
              <CardDescription>Recent human and agent stock updates</CardDescription>
            </div>
          </div>
        </CardHeader>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Timestamp</TableHeaderCell>
              <TableHeaderCell>SKU / Product</TableHeaderCell>
              <TableHeaderCell>Size</TableHeaderCell>
              <TableHeaderCell className="text-right">Previous</TableHeaderCell>
              <TableHeaderCell className="text-right">Change</TableHeaderCell>
              <TableHeaderCell className="text-right">Updated</TableHeaderCell>
              <TableHeaderCell>Reason</TableHeaderCell>
              <TableHeaderCell>Updated By</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {history.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-xs text-ink-muted py-6">
                  No inventory history recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              history.map((h) => (
                <TableRow key={h._id}>
                  <TableCell className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                    {new Date(h.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs">{h.sku}</span>
                    <span className="block text-[11px] text-ink-muted truncate max-w-[180px]">
                      {h.productName}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs font-mono">{h.size || 'ALL'}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {h.previousStock}
                  </TableCell>
                  <TableCell className="text-right text-xs font-medium tabular-nums">
                    <Badge variant={h.changeAmount >= 0 ? 'neutral' : 'warning'}>
                      {h.changeAmount >= 0 ? `+${h.changeAmount}` : h.changeAmount}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold tabular-nums">
                    {h.updatedStock}
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary max-w-[200px] truncate">
                    {h.reason}
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    <Badge variant={h.actorType === 'agent' ? 'dark' : 'outline'}>
                      {h.updatedByName}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Inventory Stock"
        description={adjustTarget ? `${adjustTarget.name} (${adjustTarget.sku})` : ''}
      >
        {adjustTarget && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="p-3 rounded-md bg-zinc-50 border border-line text-xs flex items-center justify-between">
              <span className="text-ink-muted">Current total stock</span>
              <span className="font-semibold tabular-nums">{adjustTarget.stockQuantity} units</span>
            </div>

            {adjustTarget.sizes?.length > 0 && (
              <Select
                label="Size Variant (optional — leave blank to distribute across sizes)"
                value={adjustForm.size}
                onChange={(e) => setAdjustForm({ ...adjustForm, size: e.target.value })}
              >
                <option value="">All Sizes (Proportional)</option>
                {adjustTarget.sizes.map((s) => (
                  <option key={s.size} value={s.size}>
                    {s.size} (Current: {s.stock})
                  </option>
                ))}
              </Select>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Adjustment Mode"
                value={adjustForm.mode}
                onChange={(e) => setAdjustForm({ ...adjustForm, mode: e.target.value })}
              >
                <option value="delta">Increase / Decrease (+/-)</option>
                <option value="set">Set Exact Quantity</option>
              </Select>

              <Input
                label={adjustForm.mode === 'delta' ? 'Change Amount (+/-)' : 'New Exact Stock'}
                type="number"
                value={adjustForm.quantity}
                onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
              />
            </div>

            <Input
              label="Reason"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              placeholder="e.g. Supplier shipment received"
            />

            <div className="pt-3 border-t border-line flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Apply Stock Update
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
