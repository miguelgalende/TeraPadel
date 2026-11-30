import { api } from "../api/api";
export { listarClubs } from "./clubesService";

export const obtenerDashboard = (dias) => api("/admin/dashboard" + (dias ? "?dias=" + dias : ""));

export const listarReservasAdmin = (pagina, size, club) => {
  const ruta = club ? "/admin/clubes-gestionados/" + encodeURIComponent(club) + "/reservas" : "/reservas/listar";
  return api(`${ruta}?page=${pagina}&size=${size}&sort=inicioReserva,desc&sort=idReserva,desc`);
};

export const listarUsuariosAdmin = () => api("/usuarios/listar");
export const listarClubesGestionados = () => api("/admin/clubes-gestionados");
export const asignarGestor = (id, clubes) => api("/admin/gestores/" + encodeURIComponent(id), {
  method: "PUT", body: JSON.stringify(clubes),
});

export const actualizarClub = (id, datos) => api("/clubs/" + id, { method: "PUT", body: JSON.stringify(datos) });
export const actualizarPista = (id, datos) => api("/pistas/" + id, { method: "PUT", body: JSON.stringify(datos) });

export async function subirImagen(archivo) {
  const body = new FormData();
  body.append("archivo", archivo);
  const { ruta } = await api("/imagenes", { method: "POST", body });
  return ruta;
}

/* CLUBES */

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
