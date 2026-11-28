import { useEffect, useId, useRef } from "react";
import { Button } from "./Button";

export function Modal({ title, description, children, onClose, closeDisabled = false }) {
  const dialogo = useRef(null);
  const id = useId();

  useEffect(() => {
    const elemento = dialogo.current;
    const anterior = document.activeElement;
    elemento.showModal();
    return () => {
      elemento.close();
      if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={description ? `${id}-descripcion` : undefined}
      onCancel={(evento) => {
        evento.preventDefault();
        if (!closeDisabled) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-panel bg-superficie p-5 text-marca shadow-flotante backdrop:bg-marca/70 sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 id={`${id}-titulo`} className="text-3xl font-bold">{title}</h2>
        <Button variant="ghost" disabled={closeDisabled} onClick={onClose}>Cerrar</Button>
      </div>
      {description && <p id={`${id}-descripcion`} className="mb-4 text-secundario">{description}</p>}
      {children}
    </dialog>
  );
}
