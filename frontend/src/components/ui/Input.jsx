export function Input({
  label,
  error,
  hint,
  className = '',
  id,
  ...props
}) {
  const inputId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-ink-secondary"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full h-9 px-3 text-sm bg-white text-ink-primary placeholder:text-zinc-400 border rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500 ${
          error ? 'border-red-500' : 'border-line'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Select({ label, error, children, className = '', id, ...props }) {
  const selectId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-ink-secondary"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full h-9 px-3 text-sm bg-white text-ink-primary border rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500 ${
          error ? 'border-red-500' : 'border-line'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function Textarea({ label, error, className = '', id, rows = 3, ...props }) {
  const areaId = id || props.name;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={areaId}
          className="block text-xs font-medium text-ink-secondary"
        >
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        className={`w-full p-3 text-sm bg-white text-ink-primary placeholder:text-zinc-400 border rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-950/15 focus:border-zinc-900 disabled:bg-zinc-50 ${
          error ? 'border-red-500' : 'border-line'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
