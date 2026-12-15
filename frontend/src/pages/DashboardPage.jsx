import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Package,
  Boxes,
  ShoppingBag,
  DollarSign,
  AlertTriangle,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StockStatusBadge } from '../components/ui/Badge';
import { ChartContainer, MonochromeTooltip } from '../components/ui/ChartContainer';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Skeleton,
} from '../components/ui/Table';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/sales/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-3 w-24 mb-3" />
              <Skeleton className="h-7 w-28" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5">
            <Skeleton className="h-64 w-full" />
          </Card>
          <Card className="p-5">
            <Skeleton className="h-64 w-full" />
          </Card>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <Button onClick={loadDashboard} variant="secondary" className="mt-3">
          Retry
        </Button>
      </Card>
    );
  }

  const summary = data?.summary || {};
  const kpis = [
    {
      label: 'Total Products',
      value: Number(summary.totalProducts || 0).toLocaleString(),
      sub: `${summary.lowStockCount || 0} low/out of stock`,
      icon: Package,
    },
    {
      label: 'Total Stock Units',
      value: Number(summary.totalStockUnits || 0).toLocaleString(),
      sub: `${summary.outOfStockCount || 0} SKUs out of stock`,
      icon: Boxes,
    },
    {
      label: 'Total Sales Orders',
      value: Number(summary.totalSales || 0).toLocaleString(),
      sub: `${Number(summary.totalUnitsSold || 0).toLocaleString()} units sold`,
      icon: ShoppingBag,
    },
    {
      label: 'Total Revenue',
      value: `$${Number(summary.totalRevenue || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      sub: 'Aggregated from MongoDB',
      icon: DollarSign,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink-primary">
            Operations Overview
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Live commerce, stock health, and revenue metrics retrieved from MongoDB.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/assistant">
            <Button variant="secondary" size="sm">
              Ask AI Assistant
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={loadDashboard} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-muted">{kpi.label}</p>
                <div className="h-7 w-7 rounded-md bg-zinc-100 border border-line flex items-center justify-center text-ink-secondary">
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-ink-primary mt-2.5 tabular-nums">
                {kpi.value}
              </p>
              <p className="text-[11px] text-ink-muted mt-1">{kpi.sub}</p>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartContainer
          className="lg:col-span-2"
          title="Revenue Trend"
          description="Monthly order revenue over time"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data?.salesChart || []}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="monoArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#09090b" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#09090b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 11, fill: '#71717a' }}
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
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#09090b"
                  strokeWidth={2}
                  fill="url(#monoArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Revenue by Category"
          description="Category performance breakdown"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.categoryBreakdown || []}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#71717a' }}
                  axisLine={{ stroke: '#e4e4e7' }}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={95}
                  tick={{ fontSize: 11, fill: '#3f3f46' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<MonochromeTooltip />} />
                <Bar dataKey="revenue" name="Revenue" fill="#18181b" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>
      </div>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top-Selling Products */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div>
              <CardTitle>Top-Selling Products</CardTitle>
              <CardDescription>Ranked by generated revenue</CardDescription>
            </div>
            <Link to="/sales" className="text-xs font-medium text-ink-secondary hover:text-ink-primary">
              View all
            </Link>
          </CardHeader>
          <div className="divide-y divide-line">
            {(data?.topSellingProducts || []).map((item, idx) => (
              <div key={item._id || idx} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-primary truncate">
                    {idx + 1}. {item.productName}
                  </p>
                  <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                    {item.sku} • {item.unitsSold} units
                  </p>
                </div>
                <span className="text-xs font-semibold text-ink-primary tabular-nums shrink-0">
                  ${Number(item.revenue || 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Low-Stock Alerts */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <div>
                <CardTitle>Low-Stock Attention</CardTitle>
                <CardDescription>At or below threshold</CardDescription>
              </div>
            </div>
            <Link to="/inventory" className="text-xs font-medium text-ink-secondary hover:text-ink-primary">
              Manage
            </Link>
          </CardHeader>
          <div className="divide-y divide-line">
            {(data?.lowStockProducts || []).length === 0 ? (
              <p className="px-5 py-8 text-xs text-ink-muted text-center">
                No low-stock products detected.
              </p>
            ) : (
              data.lowStockProducts.slice(0, 6).map((p) => (
                <div key={p._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-primary truncate">{p.name}</p>
                    <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                      {p.sku} • min {p.lowStockThreshold}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold tabular-nums">{p.stockQuantity}</span>
                    <StockStatusBadge
                      stockQuantity={p.stockQuantity}
                      lowStockThreshold={p.lowStockThreshold}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Sales */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div>
              <CardTitle>Recent Sales</CardTitle>
              <CardDescription>Latest recorded orders</CardDescription>
            </div>
            <Link to="/sales" className="text-xs font-medium text-ink-secondary hover:text-ink-primary">
              All orders
            </Link>
          </CardHeader>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Order</TableHeaderCell>
                <TableHeaderCell>Product</TableHeaderCell>
                <TableHeaderCell className="text-right">Amount</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data?.recentSales || []).slice(0, 6).map((sale) => (
                <TableRow key={sale._id}>
                  <TableCell className="font-mono text-xs whitespace-nowrap">
                    {sale.orderId}
                  </TableCell>
                  <TableCell className="text-xs max-w-[140px] truncate">
                    {sale.productName}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-right tabular-nums whitespace-nowrap">
                    ${Number(sale.totalAmount || 0).toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
