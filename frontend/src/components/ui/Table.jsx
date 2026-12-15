import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export function Table({ children, className = '' }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full text-left border-collapse ${className}`}>{children}</table>
    </div>
  );
}

export function TableHead({ children }) {
  return <thead className="border-b border-line bg-zinc-50/70">{children}</thead>;
}

export function TableBody({ children }) {
  return <tbody className="divide-y divide-line">{children}</tbody>;
}

export function TableRow({ children, className = '', ...props }) {
  return (
    <tr className={`hover:bg-zinc-50/80 transition-colors ${className}`} {...props}>
      {children}
    </tr>
  );
}

export function TableHeaderCell({ children, className = '' }) {
  return (
    <th
      className={`px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted whitespace-nowrap ${className}`}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, className = '' }) {
  return (
    <td className={`px-4 py-3 text-sm text-ink-primary align-middle ${className}`}>
      {children}
    </td>
  );
}

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="px-4 py-3 border-t border-line flex items-center justify-between gap-4 text-xs text-ink-muted">
      <span className="tabular-nums">
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="h-10 w-10 rounded-md border border-line bg-zinc-50 flex items-center justify-center text-ink-muted mb-3">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <p className="text-sm font-medium text-ink-primary">{title}</p>
      {description && (
        <p className="text-xs text-ink-muted mt-1 max-w-sm">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse bg-zinc-200/70 rounded ${className}`} />;
}
