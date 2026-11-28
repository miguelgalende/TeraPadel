const estilos = {
  disponible: "border-borde bg-superficie text-marca hover:bg-fondo",
  seleccionada: "border-marca bg-lima text-marca",
  ocupada: "cursor-not-allowed border-red-200 bg-red-50 text-error",
  pasada: "cursor-not-allowed border-slate-200 bg-fondo text-secundario",
};

const etiquetas = {
  disponible: "Libre",
  seleccionada: "Seleccionada",
  ocupada: "Ocupada",
  pasada: "Pasada",
};

export function HourButton({ time, busy, past, selected, onClick, disabled }) {
  const estado = busy ? "ocupada" : past ? "pasada" : selected ? "seleccionada" : "disponible";

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled || busy || past}
      onClick={() => onClick(time)}
      className={`grid min-h-14 content-center gap-0.5 rounded-control border px-1 py-2 text-center transition-colors duration-180 motion-reduce:transition-none ${estilos[estado]}`}
    >
      <span className="text-sm font-bold tabular-nums">{time}</span>
      <span className="text-xs">{etiquetas[estado]}</span>
    </button>
  );
}
