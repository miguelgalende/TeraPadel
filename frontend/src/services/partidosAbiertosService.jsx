import { api } from "../api/api";

const base = "/partidos-abiertos";
const partido = (id) => `${base}/${encodeURIComponent(id)}`;
const json = (datos) => ({ method: "PUT", body: JSON.stringify(datos) });

export const listarPartidos = (pagina, propias, signal) =>
  api(`${base}${propias ? "/mis-solicitudes" : ""}?pagina=${pagina}`, { signal });
export const gestionarPartido = (id) => api(`${partido(id)}/gestion`);
export const configurarPartido = (id, datos) => api(`${partido(id)}/gestion`, json(datos));
export const decidirSolicitud = (id, solicitud, aceptar) =>
  api(`${partido(id)}/solicitudes/${encodeURIComponent(solicitud)}`, json({ aceptar }));
export const cambiarSolicitud = (id, retirar) =>
  api(`${partido(id)}/solicitud`, { method: retirar ? "DELETE" : "PUT" });
