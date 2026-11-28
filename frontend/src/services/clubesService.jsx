import { api, contenido } from "../api/api";

export async function crearClub(data) {
  return api("/clubs/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function listarClubs() {
  return contenido(await api("/clubs/listar?size=100"));
}

export const getClub = async (idClub) => {
  return api(`/clubs/${idClub}`);
};

export async function eliminarClub(id) {
  return api(`/clubs/eliminar/${id}`, { method: "DELETE" });
}
