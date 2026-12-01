import { api } from "../api/api";

const autenticacion = (ruta, datos) => api(`/usuarios/${ruta}`, {
  sinSesion: true,
  method: "POST",
  body: JSON.stringify(datos),
});

export const solicitarRecuperacion = (emailUsuario) => autenticacion("recuperar", { emailUsuario });
export const restablecerClave = (token, contraseñaUsuario) => autenticacion("restablecer", { token, contraseñaUsuario });
export const verificarCorreo = (token) => autenticacion("verificar-correo", { token });
export const reenviarVerificacion = (emailUsuario) => autenticacion("reenviar-verificacion", { emailUsuario });
export const register = (datos) => autenticacion("registro", datos);

export const login = async (credentials) => {
  const data = await autenticacion("login", credentials);

  localStorage.setItem("token", data.token);
  localStorage.setItem("usuario", JSON.stringify(data.usuario));

  return data;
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
