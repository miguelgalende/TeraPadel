import { useEffect, useState } from "react";
import { API_URL } from "../../api/api";
import { Skeleton } from "./Skeleton";

function Foto({ src, alt, loading, onStatusChange, fallback }) {
  const [estado, setEstado] = useState("cargando");

  useEffect(() => {
    if (loading !== "eager" || estado !== "cargando") return;

    const limite = setTimeout(() => {
      setEstado("error");
      onStatusChange?.("error");
    }, 10000);
    return () => clearTimeout(limite);
  }, [estado, loading, onStatusChange]);

  function actualizarEstado(nuevoEstado) {
    setEstado(nuevoEstado);
    onStatusChange?.(nuevoEstado);
  }

  if (estado === "error") return fallback;

  return (
    <>
      {estado === "cargando" && <Skeleton className="absolute inset-0" />}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={() => actualizarEstado("lista")}
        onError={() => actualizarEstado("error")}
        className={`absolute inset-0 h-full w-full object-cover ${estado === "lista" ? "" : "opacity-0"}`}
      />
    </>
  );
}

export function ImagenConFallback({
  src,
  alt = "",
  nombre = "",
  loading = "lazy",
  className = "",
  onStatusChange,
}) {
  const ruta = src?.trim();
  const url = ruta?.startsWith("/imagenes/") ? API_URL + ruta : ruta;
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2)
    .map((palabra) => palabra[0] || "").join("").toLocaleUpperCase("es");
  const fallback = (
    <span aria-hidden="true" className="grid size-2/3 max-h-16 max-w-16 place-items-center rounded-full border border-lima/50 bg-marca font-display text-lg font-bold text-lima sm:text-2xl">
      {iniciales || "TP"}
    </span>
  );

  return (
    <div className={`relative isolate grid place-items-center overflow-hidden bg-gradient-to-br from-marca via-marca to-lima text-white ${className}`}>
      {url ? (
        <Foto key={url} src={url} alt={alt} loading={loading} onStatusChange={onStatusChange} fallback={fallback} />
      ) : fallback}
    </div>
  );
}
