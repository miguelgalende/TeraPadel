export const API_URL = "http://localhost:8090/api";

export const api = async (endpoint, options = {}) => {
  const token = localStorage.getItem("token");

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
    try {
      const parsed = JSON.parse(raw);
      message = parsed.message || parsed.error || raw;
    } catch {
      // La respuesta no era JSON, se usa el texto tal cual.
    }
    const error = new Error(message || "Error en la API");
    error.status = response.status;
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
