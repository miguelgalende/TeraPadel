import { api, contenido } from "../api/api";

export async function crearReserva(data, clave) {
  const reserva = await api("/reservas/crear", {
    method: "POST",
    headers: clave ? { "Idempotency-Key": clave } : undefined,
    body: JSON.stringify(data),
  });
  if (!reserva?.idReserva) throw new Error("No se pudo leer la confirmación. Reintenta con el mismo horario.");
  return reserva;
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
