import { Button } from "./Button";

const etiquetas = {
  success: "Éxito",
  error: "Error",
  warning: "Aviso",
  info: "Información",
};

export function Toast({ message, tone = "info", onClose }) {
  return (
    <div className="fixed inset-x-4 bottom-4 z-[60] ml-auto max-w-sm">
      <div
        role={tone === "error" ? "alert" : "status"}
        className={message ? "flex items-center gap-2 rounded-tarjeta border border-borde bg-superficie p-4 pr-24 text-sm shadow-flotante" : "sr-only"}
      >
        {message && <p><strong>{etiquetas[tone]}.</strong> {message}</p>}
      </div>
      {message && onClose && (
        <Button variant="ghost" className="absolute right-2 top-1/2 -translate-y-1/2" onClick={onClose}>
          Cerrar
        </Button>
      )}
    </div>
  );
}
