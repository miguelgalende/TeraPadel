import { cerrarSesion, obtenerToken } from "../services/sesionStorage";

export const API_URL = "/api";

export const api = async (endpoint, { sinSesion = false, tipoRespuesta, ...options } = {}) => {
  const token = sinSesion ? null : obtenerToken();

  const config = {
    ...options,
    headers: {
      ...(!(options.body instanceof FormData) && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  };

  const response = await fetch(`${API_URL}${endpoint}`, config);

  if (!response.ok) {
    // Sesión caducada o token inválido: se limpia para no seguir enviándolo.
    if (response.status === 401 && token) {
      cerrarSesion(token);
      const error = new Error("Tu sesión ha caducado. Vuelve a iniciar sesión.");
      error.status = 401;
      throw error;
    }

    const raw = await response.text();
    let message = raw;
    let detalles;
    try {
      const parsed = JSON.parse(raw);
      message = parsed.message || parsed.error || raw;
      if (parsed.detalles && typeof parsed.detalles === "object") detalles = parsed.detalles;
    } catch {
      // La respuesta no era JSON, se usa el texto tal cual.
    }
    const error = new Error(message || "Error en la API");
    error.status = response.status;
    if (detalles) error.detalles = detalles;
    throw error;
  }

  if (tipoRespuesta === "blob") return response.blob();
  try {
    return await response.json();
  } catch {
    return null;
  }
};

// Los listados paginados del backend llegan como { content: [...], page: {...} }.
export const contenido = (data) =>
  Array.isArray(data) ? data : (data?.content ?? []);
