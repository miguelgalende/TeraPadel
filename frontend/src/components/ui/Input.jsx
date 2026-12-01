import { useId } from "react";

export function Input({
  label,
  id,
  inputRef,
  error,
  hint,
  accion,
  className = "",
  "aria-describedby": descripcion,
  ...props
}) {
  const generado = useId();
  const campo = id || generado;
  const aviso = error || hint;
  const descritoPor = [descripcion, aviso && `${campo}-mensaje`].filter(Boolean).join(" ");
  const entrada = (
    <input
      {...props}
      ref={inputRef}
      id={campo}
      aria-invalid={error ? true : props["aria-invalid"]}
      aria-describedby={descritoPor || undefined}
      className={`min-h-11 w-full rounded-control border bg-superficie px-3 py-2 text-base ${error ? "border-error" : "border-borde"} ${accion ? "pr-14" : ""} ${className}`}
    />
  );

  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={campo} className="block text-sm font-semibold">{label}</label>
      {accion ? (
        <div className="relative flex items-center">
          {entrada}
          <div className="absolute right-0 flex items-center">{accion}</div>
        </div>
      ) : entrada}
      {aviso && (
        <p id={`${campo}-mensaje`} className={`text-sm ${error ? "text-error" : "text-secundario"}`}>
          {aviso}
        </p>
      )}
    </div>
  );
}
