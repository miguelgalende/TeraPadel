import { useId } from "react";

export function Input({
  label,
  id,
  inputRef,
  error,
  hint,
  className = "",
  "aria-describedby": descripcion,
  ...props
}) {
  const generado = useId();
  const campo = id || generado;
  const aviso = error || hint;
  const descritoPor = [descripcion, aviso && `${campo}-mensaje`].filter(Boolean).join(" ");

  return (
    <div className="space-y-1">
      <label htmlFor={campo} className="block text-sm font-semibold">{label}</label>
      <input
        {...props}
        ref={inputRef}
        id={campo}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={descritoPor || undefined}
        className={`min-h-11 w-full rounded-control border bg-superficie px-3 py-2 text-base ${error ? "border-error" : "border-borde"} ${className}`}
      />
      {aviso && (
        <p id={`${campo}-mensaje`} className={`text-sm ${error ? "text-error" : "text-secundario"}`}>
          {aviso}
        </p>
      )}
    </div>
  );
}
