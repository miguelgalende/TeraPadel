import { createContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { consultarSesion, login, logout, register } from "../services/authService";
import { cerrarSesion, guardarSesion, guardarUsuario, obtenerToken, suscribirSesion, vencimientoToken } from "../services/sesionStorage";

export const SesionContext = createContext(null);

export default function SesionProvider({ children }) {
  const token = useSyncExternalStore(suscribirSesion, obtenerToken);
  const [sesion, setSesion] = useState(null);
  const inicioReciente = useRef(null);
  const [intento, setIntento] = useState(0);
  const vence = token ? vencimientoToken(token) : 0;
  const vigente = token && vence > Date.now();
  const confirmada = inicioReciente.current?.token === token ? inicioReciente.current : sesion;
  const validada = confirmada?.token === token && Boolean(confirmada?.usuario);
  const usuario = vigente && validada ? confirmada.usuario : null;
  const error = sesion?.token === token && sesion?.error;
  const estado = !token ? "anonima" : usuario ? "activa" : error ? "error" : "comprobando";

  useEffect(() => {
    if (inicioReciente.current?.token !== token) inicioReciente.current = null;
    if (!token) {
      setSesion(null);
      return;
    }
    let temporizador;
    function comprobarVencimiento() {
      clearTimeout(temporizador);
      const restante = vence - Date.now();
      if (restante <= 0) cerrarSesion(token);
      else temporizador = setTimeout(comprobarVencimiento, Math.min(restante, 2147483647));
    }
    comprobarVencimiento();
    window.addEventListener("focus", comprobarVencimiento);
    document.addEventListener("visibilitychange", comprobarVencimiento);
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener("focus", comprobarVencimiento);
      document.removeEventListener("visibilitychange", comprobarVencimiento);
    };
  }, [token, vence]);

  useEffect(() => {
    if (!token || validada || vence <= Date.now()) return;
    const peticion = new AbortController();
    consultarSesion(peticion.signal).then((perfil) => {
      if (peticion.signal.aborted || obtenerToken() !== token) return;
      if (!perfil?.idUsuario) {
        setSesion({ token, error: true });
        return;
      }
      guardarUsuario(perfil);
      setSesion({ token, usuario: perfil });
    }).catch((fallo) => {
      if (!peticion.signal.aborted && obtenerToken() === token && fallo.status !== 401) {
        setSesion({ token, error: true });
      }
    });
    return () => peticion.abort();
  }, [token, validada, vence, intento]);

  async function iniciarSesion(datos) {
    const respuesta = await login(datos);
    inicioReciente.current = { token: respuesta.token, usuario: respuesta.usuario };
    guardarSesion(respuesta.token, respuesta.usuario);
    return respuesta;
  }

  function reintentar() {
    setSesion(null);
    setIntento((actual) => actual + 1);
  }

  return (
    <SesionContext.Provider value={{ user: usuario, estado, login: iniciarSesion, register, logout, reintentar }}>
      {children}
    </SesionContext.Provider>
  );
}
