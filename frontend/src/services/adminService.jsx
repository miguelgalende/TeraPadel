import { api, contenido } from "../api/api";

export const obtenerDashboard = (dias) => api("/admin/dashboard" + (dias ? "?dias=" + dias : ""));

export const listarReservasAdmin = (pagina, size) =>
  api(`/reservas/listar?page=${pagina}&size=${size}&sort=inicioReserva,desc&sort=idReserva,desc`);

export const listarUsuariosAdmin = () => api("/usuarios/listar");

export const actualizarClub = (id, datos) => api("/clubs/" + id, { method: "PUT", body: JSON.stringify(datos) });
export const actualizarPista = (id, datos) => api("/pistas/" + id, { method: "PUT", body: JSON.stringify(datos) });

export async function subirImagen(archivo) {
  const body = new FormData();
  body.append("archivo", archivo);
  const { ruta } = await api("/imagenes", { method: "POST", body });
  return ruta;
}

/* CLUBES */

export const listarClubs = async () => {
  return contenido(await api("/clubs/listar?size=100"));
};

export const crearClub = async (data) => {
  return api("/clubs/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const eliminarClub = async (id) => {
  await api(`/clubs/eliminar/${id}`, { method: "DELETE" });
};

/* PISTAS */

export const listarPistasDeClub = async (idClub) => {
  return api(`/pistas/club/${idClub}`);
};

export const crearPista = async (data) => {
  return api("/pistas/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const eliminarPista = async (id) => {
  await api(`/pistas/eliminar/${id}`, { method: "DELETE" });
};
