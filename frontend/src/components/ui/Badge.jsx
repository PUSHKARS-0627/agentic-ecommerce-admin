const BADGE_VARIANTS = {
  neutral: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  dark: 'bg-zinc-950 text-white border-zinc-950',
  outline: 'bg-white text-zinc-700 border-zinc-300',
  success: 'bg-zinc-100 text-zinc-900 border-zinc-300',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function StockStatusBadge({ stockQuantity, lowStockThreshold }) {
  if (stockQuantity === 0) {
    return <Badge variant="danger">Out of Stock</Badge>;
  }
  if (stockQuantity <= lowStockThreshold) {
    return <Badge variant="warning">Low Stock</Badge>;
  }
  return <Badge variant="neutral">In Stock</Badge>;
}

export function RoleBadge({ role }) {
  const labels = {
    admin: 'Admin',
    inventory_manager: 'Inventory Manager',
    analyst: 'Analyst',
  };
  const variant = role === 'admin' ? 'dark' : role === 'inventory_manager' ? 'outline' : 'neutral';
  return <Badge variant={variant}>{labels[role] || role}</Badge>;
}
