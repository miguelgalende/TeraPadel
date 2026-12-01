export const niveles = {
  CUALQUIERA: "Cualquier nivel",
  INICIACION: "Iniciación",
  INTERMEDIO: "Intermedio",
  AVANZADO: "Avanzado",
};

export const estadosSolicitud = {
  PENDIENTE: { texto: "Pendiente", tono: "warning" },
  ACEPTADA: { texto: "Aceptada", tono: "success" },
  RECHAZADA: { texto: "Rechazada", tono: "error" },
};

export const textoPlazas = (plazas) => plazas === 1 ? "1 plaza libre" : `${plazas} plazas libres`;
