import { useEffect, useRef, useState } from "react";
import { api } from "../../api/api";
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

function FotoPrivada({ src, alt, loading, onStatusChange, fallback }) {
  const contenedor = useRef(null);
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const peticion = new AbortController();
    let objeto;
    let observador;
    let limite;

    function error() {
      setUrl("");
      onStatusChange?.("error");
    }

    function cargar() {
      observador?.disconnect();
      if (loading === "eager") {
        limite = setTimeout(() => { peticion.abort(); error(); }, 10000);
      }
      api(src, { signal: peticion.signal, tipoRespuesta: "blob" }).then((archivo) => {
        if (peticion.signal.aborted) return;
        objeto = URL.createObjectURL(archivo);
        setUrl(objeto);
      }).catch(() => {
        if (!peticion.signal.aborted) error();
      }).finally(() => clearTimeout(limite));
    }

    if (loading === "lazy" && typeof IntersectionObserver !== "undefined") {
      observador = new IntersectionObserver((entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) cargar();
      }, { rootMargin: "200px" });
      observador.observe(contenedor.current);
    } else {
      cargar();
    }

    return () => {
      observador?.disconnect();
      clearTimeout(limite);
      peticion.abort();
      if (objeto) URL.revokeObjectURL(objeto);
    };
  }, [src, loading, onStatusChange]);

  if (url === "") return fallback;
  return (
    <div ref={contenedor} className="absolute inset-0">
      {url ? <Foto src={url} alt={alt} loading={loading} onStatusChange={onStatusChange} fallback={fallback} /> :
        <Skeleton className="absolute inset-0" />}
    </div>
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
  const privada = ruta?.startsWith("/imagenes/");
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2)
    .map((palabra) => palabra[0] || "").join("").toLocaleUpperCase("es");
  const fallback = (
    <span aria-hidden="true" className="grid size-2/3 max-h-16 max-w-16 place-items-center rounded-full border border-lima/50 bg-marca font-display text-lg font-bold text-lima sm:text-2xl">
      {iniciales || "TP"}
    </span>
  );
  const Imagen = privada ? FotoPrivada : Foto;

  return (
    <div className={`relative isolate grid place-items-center overflow-hidden bg-gradient-to-br from-marca via-marca to-lima text-white ${className}`}>
      {ruta ? (
        <Imagen key={ruta} src={ruta} alt={alt} loading={loading} onStatusChange={onStatusChange} fallback={fallback} />
      ) : fallback}
    </div>
  );
}
