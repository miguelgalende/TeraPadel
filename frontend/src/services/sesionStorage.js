const cambioSesion = "terapadel:sesion";

export const obtenerToken = () => localStorage.getItem("token");

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("usuario"));
  } catch {
    return null;
  }
}

export function guardarSesion(token, usuario) {
  guardarUsuario(usuario);
  localStorage.setItem("token", token);
  window.dispatchEvent(new Event(cambioSesion));
}

export function guardarUsuario(usuario) {
  localStorage.setItem("usuario", JSON.stringify(usuario));
}

export function cerrarSesion(tokenEsperado = obtenerToken()) {
  if (obtenerToken() !== tokenEsperado) return;
  localStorage.removeItem("token");
  localStorage.removeItem("usuario");
  window.dispatchEvent(new Event(cambioSesion));
}

export function suscribirSesion(notificar) {
  function cambioDePestana(evento) {
    if (evento.key === "token" || evento.key === null) notificar();
  }
  window.addEventListener(cambioSesion, notificar);
  window.addEventListener("storage", cambioDePestana);
  return () => {
    window.removeEventListener(cambioSesion, notificar);
    window.removeEventListener("storage", cambioDePestana);
  };
}

export function vencimientoToken(token) {
  try {
    const carga = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(carga));
    return Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}
