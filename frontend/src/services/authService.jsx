import { api } from "../api/api";
import { cerrarSesion, getUser } from "./sesionStorage";
export { getUser };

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
export const consultarSesion = (signal) => api("/usuarios/sesion", { signal });

export const login = (credentials) => autenticacion("login", credentials);

/* LOGOUT */

export const logout = () => cerrarSesion();

export const isAdmin = () => {
  const user = getUser();
  return user && user.rolUsuario === "ADMIN";
};
