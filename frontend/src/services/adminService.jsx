import { api, contenido } from "../api/api";

export const obtenerDashboard = () => api("/admin/dashboard");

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
