const API_URL = "http://localhost:8090/api";

const leerError = async (response, porDefecto) => {
  try {
    const body = await response.json();
    if (body.detalles) return Object.values(body.detalles)[0];
    return body.message || porDefecto;
  } catch {
    return porDefecto;
  }
};

/* LOGIN */

export const login = async (credentials) => {
  const response = await fetch(`${API_URL}/usuarios/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw new Error(await leerError(response, "Error al iniciar sesión"));
  }

  const data = await response.json();

  localStorage.setItem("token", data.token);
  localStorage.setItem("usuario", JSON.stringify(data.usuario));

  return data;
};

/* REGISTER: el backend devuelve el usuario sin token, así que se inicia sesión a continuación */

export const register = async (userData) => {
  const response = await fetch(`${API_URL}/usuarios/registro`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });

  if (!response.ok) {
    throw new Error(
      await leerError(response, "No se pudo registrar el usuario"),
    );
  }

  return login({
    emailUsuario: userData.emailUsuario,
    contraseñaUsuario: userData.contraseñaUsuario,
  });
};

/* LOGOUT */

export const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("usuario");
};

export const getUser = () => {
  try {
    const user = localStorage.getItem("usuario");
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
};

export const isAdmin = () => {
  const user = getUser();
  return user && user.rolUsuario === "ADMIN";
};
