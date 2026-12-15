import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-zinc-950 text-white border border-zinc-950 hover:bg-zinc-800 active:bg-zinc-900 disabled:bg-zinc-300 disabled:border-zinc-300',
  secondary:
    'bg-white text-zinc-900 border border-line hover:bg-zinc-50 hover:border-line-strong active:bg-zinc-100 disabled:text-zinc-400',
  ghost:
    'bg-transparent text-zinc-700 border border-transparent hover:bg-zinc-100 hover:text-zinc-950 disabled:text-zinc-400',
  danger:
    'bg-red-700 text-white border border-red-700 hover:bg-red-800 active:bg-red-900 disabled:bg-red-300',
  dangerOutline:
    'bg-white text-red-700 border border-red-200 hover:bg-red-50 hover:border-red-300',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-1 disabled:cursor-not-allowed whitespace-nowrap ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
