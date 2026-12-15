import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './Card';
import { Badge } from './Badge';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from './Table';

const MONOCHROME_PALETTE = ['#09090b', '#71717a', '#a1a1aa'];

export function MonochromeTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white shadow-md">
      <p className="font-medium text-zinc-200 mb-1">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 tabular-nums">
          <span className="text-zinc-400">{entry.name}:</span>
          <span className="font-medium text-white">
            {String(entry.dataKey).toLowerCase().includes('revenue') ||
            String(entry.dataKey).toLowerCase().includes('value')
              ? `$${Number(entry.value || 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
              : Number(entry.value || 0).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ChartContainer({ title, description, badge, children, className = '' }) {
  return (
    <Card className={className}>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {badge}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function DynamicDashboardRenderer({ dashboard }) {
  if (!dashboard) return null;

  const {
    title,
    dateRangeLabel,
    chartType = 'bar',
    xKey = 'label',
    series = [],
    summaryCards = [],
    data = [],
  } = dashboard;

  const primarySeries = series[0] || { key: 'revenue', label: 'Value' };

  return (
    <div className="border border-line rounded-lg bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-zinc-50/60">
        <div>
          <h4 className="text-sm font-semibold text-ink-primary">{title}</h4>
          <p className="text-[11px] text-ink-muted mt-0.5">
            Live MongoDB aggregation • {dateRangeLabel}
          </p>
        </div>
        <Badge variant="outline">{chartType.toUpperCase()}</Badge>
      </div>

      {summaryCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line border-b border-line">
          {summaryCards.map((card) => (
            <div key={card.label} className="px-4 py-3">
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">
                {card.label}
              </p>
              <p className="text-base font-semibold text-ink-primary mt-0.5 tabular-nums">
                {card.value}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="p-4">
        {data.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No matching database records found for this query.
          </p>
        ) : chartType === 'table' ? (
          <Table>
            <TableHead>
              <TableRow>
                {Object.keys(data[0]).map((col) => (
                  <TableHeaderCell key={col}>{col}</TableHeaderCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((row, idx) => (
                <TableRow key={idx}>
                  {Object.entries(row).map(([col, val]) => (
                    <TableCell key={col} className="text-xs tabular-nums">
                      {typeof val === 'number' &&
                      (col.toLowerCase().includes('revenue') ||
                        col.toLowerCase().includes('value'))
                        ? `$${val.toFixed(2)}`
                        : String(val ?? '-')}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'line' ? (
                <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey={xKey}
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    axisLine={{ stroke: '#e4e4e7' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<MonochromeTooltip />} />
                  <Line
                    type="monotone"
                    dataKey={primarySeries.key}
                    name={primarySeries.label}
                    stroke="#09090b"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#09090b' }}
                    activeDot={{ r: 5, fill: '#09090b' }}
                  />
                </LineChart>
              ) : (
                <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis
                    dataKey={xKey}
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    axisLine={{ stroke: '#e4e4e7' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<MonochromeTooltip />} />
                  {series.slice(0, 2).map((s, idx) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.label}
                      fill={MONOCHROME_PALETTE[idx] || '#09090b'}
                      radius={[3, 3, 0, 0]}
                    />
                  ))}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
