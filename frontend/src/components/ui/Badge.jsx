const estilos = {
  neutral: "bg-fondo text-secundario",
  success: "bg-green-50 text-exito",
  error: "bg-red-50 text-error",
  warning: "bg-amber-50 text-aviso",
};

export function Badge({ tone = "neutral", children }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${estilos[tone]}`}>
      {children}
    </span>
  );
}
