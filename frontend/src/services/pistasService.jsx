import { api } from "../api/api";

export async function crearPista(data) {
  return api("/pistas/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function listarPistasDeClub(idClub) {
  return api(`/pistas/club/${idClub}`);
}

export async function eliminarPista(id) {
  return api(`/pistas/eliminar/${id}`, { method: "DELETE" });
}

export async function getPista(id) {
  return api(`/pistas/${id}`);
}

export function buscarDisponibilidad(filtros) {
  return api("/pistas/disponibilidad?" + new URLSearchParams(filtros));
}
