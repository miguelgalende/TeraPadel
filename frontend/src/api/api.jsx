export const API_URL = "/api";

export const api = async (endpoint, { sinSesion = false, ...options } = {}) => {
  const token = sinSesion ? null : localStorage.getItem("token");

  const config = {
    headers: {
      ...(!(options.body instanceof FormData) && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...options,
  };

  const response = await fetch(`${API_URL}${endpoint}`, config);

  if (!response.ok) {
    // Sesión caducada o token inválido: se limpia para no seguir enviándolo.
    if (response.status === 401 && token) {
      localStorage.removeItem("token");
      localStorage.removeItem("usuario");
      throw new Error("Tu sesión ha caducado. Vuelve a iniciar sesión.");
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

  try {
    return await response.json();
  } catch {
    return null;
  }
};

// Los listados paginados del backend llegan como { content: [...], page: {...} }.
export const contenido = (data) =>
  Array.isArray(data) ? data : (data?.content ?? []);
