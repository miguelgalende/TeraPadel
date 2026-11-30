import { API_URL, api } from "../api/api";

export const solicitarRecuperacion = (emailUsuario) => api("/usuarios/recuperar", {
  method: "POST", body: JSON.stringify({ emailUsuario }),
});

export const restablecerClave = (token, contraseñaUsuario) => api("/usuarios/restablecer", {
  method: "POST", body: JSON.stringify({ token, contraseñaUsuario }),
});

const leerError = async (response, porDefecto) => {
  try {
    const body = await response.json();
    const error = new Error(body.message || porDefecto);
    if (body.detalles && typeof body.detalles === "object") error.detalles = body.detalles;
    return error;
  } catch {
    return new Error(porDefecto);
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
    throw await leerError(response, "No se pudo iniciar sesión.");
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
    throw await leerError(response, "No se pudo crear la cuenta.");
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
