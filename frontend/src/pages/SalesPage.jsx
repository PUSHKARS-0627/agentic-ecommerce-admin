import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Search, TrendingUp, DollarSign, ShoppingCart } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ChartContainer, MonochromeTooltip } from '../components/ui/ChartContainer';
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

export function SalesPage() {
  const { showToast } = useToast();

  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState({ totalRevenue: 0, totalQuantitySold: 0, totalOrders: 0 });
  const [breakdown, setBreakdown] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sales', {
        params: { search, category, startDate, endDate, page, limit: 15 },
      });
      setSales(res.data.data.items);
      setSummary(res.data.data.summary);
      setBreakdown(res.data.data.productBreakdown || []);
      setPagination(res.data.data.pagination);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load sales',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [search, category, startDate, endDate, page, showToast]);

  useEffect(() => {
    const timer = setTimeout(fetchSales, 180);
    return () => clearTimeout(timer);
  }, [fetchSales]);

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
          Sales &amp; Revenue
        </h1>
        <p className="text-xs text-ink-muted mt-0.5">
          Order history, date-range filtering, and product-level revenue breakdown.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Filtered Revenue</span>
            <DollarSign className="h-4 w-4 text-ink-muted" />
          </div>
          <p className="text-2xl font-semibold tabular-nums mt-2">
            ${Number(summary.totalRevenue || 0).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Quantity Sold</span>
            <TrendingUp className="h-4 w-4 text-ink-muted" />
          </div>
          <p className="text-2xl font-semibold tabular-nums mt-2">
            {Number(summary.totalQuantitySold || 0).toLocaleString()}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Matching Orders</span>
            <ShoppingCart className="h-4 w-4 text-ink-muted" />
          </div>
          <p className="text-2xl font-semibold tabular-nums mt-2">
            {Number(summary.totalOrders || 0).toLocaleString()}
          </p>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2 relative">
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              Search Order / SKU / Product
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="e.g. ORD-2026-1034"
                className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-line rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900"
              />
            </div>
          </div>

          <Select
            label="Category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Categories</option>
            <option value="Running">Running</option>
            <option value="Basketball">Basketball</option>
            <option value="Training">Training</option>
            <option value="Lifestyle">Lifestyle</option>
            <option value="Apparel & Gear">Apparel &amp; Gear</option>
          </Select>

          <Input
            label="Start Date"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            {(search || category !== 'all' || startDate || endDate) && (
              <Button variant="secondary" size="md" onClick={clearFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Product-wise breakdown chart */}
      {breakdown.length > 0 && (
        <ChartContainer
          title="Product-Wise Revenue Breakdown"
          description="Top performing SKUs within the selected filter window"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={breakdown.slice(0, 8)}
                margin={{ top: 8, right: 12, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                <XAxis
                  dataKey="sku"
                  tick={{ fontSize: 10, fill: '#71717a' }}
                  axisLine={{ stroke: '#e4e4e7' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip content={<MonochromeTooltip />} />
                <Bar dataKey="totalRevenue" name="Revenue" fill="#09090b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>
      )}

      {/* Sales Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Sales Ledger</CardTitle>
            <CardDescription>Persisted order transactions</CardDescription>
          </div>
        </CardHeader>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : sales.length === 0 ? (
          <EmptyState title="No sales records match your filters" />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Order ID</TableHeaderCell>
                  <TableHeaderCell>Date</TableHeaderCell>
                  <TableHeaderCell>Product</TableHeaderCell>
                  <TableHeaderCell>Category</TableHeaderCell>
                  <TableHeaderCell>Size</TableHeaderCell>
                  <TableHeaderCell className="text-right">Qty</TableHeaderCell>
                  <TableHeaderCell className="text-right">Unit Price</TableHeaderCell>
                  <TableHeaderCell className="text-right">Total</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale._id}>
                    <TableCell className="font-mono text-xs font-medium whitespace-nowrap">
                      {sale.orderId}
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                      {new Date(sale.saleDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium text-ink-primary">{sale.productName}</p>
                      <p className="text-[11px] font-mono text-ink-muted">{sale.sku}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{sale.category}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono">{sale.size || '-'}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums">
                      {sale.quantitySold}
                    </TableCell>
                    <TableCell className="text-right text-xs text-ink-muted tabular-nums">
                      ${Number(sale.unitPrice).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-sm font-semibold tabular-nums">
                      ${Number(sale.totalAmount).toFixed(2)}
                    </TableCell>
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
    </div>
  );
}
