const estilos = {
  primary: "bg-lima text-marca hover:bg-lima-hover",
  secondary: "border border-marca bg-superficie text-marca hover:bg-fondo",
  ghost: "text-marca hover:bg-fondo",
  danger: "bg-error text-white hover:bg-red-800",
};

export function Button({
  variant = "primary",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-semibold transition-colors duration-180 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 ${estilos[variant]} ${className}`}
    >
      {loading && <span aria-hidden="true" className="size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />}
      {children}
    </button>
  );
}
