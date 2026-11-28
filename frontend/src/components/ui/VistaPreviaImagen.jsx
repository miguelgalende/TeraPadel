import { ImagenConFallback } from "./ImagenConFallback";

const mensajes = {
  cargando: "Comprobando la imagen…",
  lista: "Imagen disponible.",
  error: "No se pudo cargar la imagen. Revisa la URL. Si guardas así, se mostrará la imagen de sustitución.",
};

export function VistaPreviaImagen({ url, nombre, estado, onStatusChange, mensajeId }) {
  return (
    <div>
      {url.trim() && (
        <ImagenConFallback
          src={url}
          alt="Vista previa de la imagen"
          nombre={nombre}
          loading="eager"
          className="aspect-video w-full max-w-xs rounded-control"
          onStatusChange={onStatusChange}
        />
      )}
      <p id={mensajeId} role="status" className={`mt-1 text-sm ${estado === "error" ? "text-error" : "text-secundario"}`}>
        {mensajes[estado]}
      </p>
    </div>
  );
}
