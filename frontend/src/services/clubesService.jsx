import { api, contenido } from "../api/api";

export async function crearClub(data) {
  return api("/clubs/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function listarClubs() {
  const primera = await api("/clubs/listar?size=100&page=0&sort=nombreClub,asc&sort=idClub,asc");
  const clubes = [...contenido(primera)];
  for (let pagina = 1; pagina < (primera?.page?.totalPages ?? 0); pagina++) {
    clubes.push(...contenido(await api(`/clubs/listar?size=100&page=${pagina}&sort=nombreClub,asc&sort=idClub,asc`)));
  }
  return clubes;
}

export const getClub = async (idClub) => {
  return api(`/clubs/${idClub}`);
};

export async function eliminarClub(id) {
  return api(`/clubs/eliminar/${id}`, { method: "DELETE" });
}
