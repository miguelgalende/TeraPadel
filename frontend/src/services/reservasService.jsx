import { api, contenido } from "../api/api";

export async function crearReserva(data) {
  return api("/reservas/crear", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export const listarReservasUsuario = async (idUsuario) => {
  return contenido(await api(`/reservas/usuario/${idUsuario}?size=100`));
};

export const eliminarReserva = async (id) => {
  return api(`/reservas/eliminar/${id}`, { method: "DELETE" });
};

export const actualizarReserva = async (data) => {
  return api("/reservas/actualizar", {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const listarEspera = () => api("/lista-espera");
export const apuntarEspera = (datos) => api("/lista-espera", { method: "POST", body: JSON.stringify(datos) });
export const quitarEspera = (id) => api("/lista-espera/" + id, { method: "DELETE" });
