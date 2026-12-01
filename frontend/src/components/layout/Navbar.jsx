import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import logo from "../../assets/logopadel.png";
import useAuth from "../../hooks/useAuth";
import LoginModal from "../auth/LoginModal";
import RegisterModal from "../auth/RegisterModal";
import { Button } from "../ui/Button";

const enlace = "flex min-h-11 items-center rounded-control px-3 text-sm font-semibold transition-colors duration-180 motion-reduce:transition-none";
const perfil = "rounded-control border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10";

function EnlaceNav({ to, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) => `${enlace} ${isActive ? "bg-lima text-marca" : "text-white hover:bg-white/10"}`}
    >
      {children}
    </NavLink>
  );
}

function Navegacion() {
  const navigate = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [modal, setModal] = useState(null);
  const botonMenu = useRef(null);
  const botonAcceso = useRef(null);
  const cuenta = useRef(null);
  const { user: usuario, logout } = useAuth();

  useEffect(() => {
    function cerrarCuentaDesdeFuera(evento) {
      const desplegable = cuenta.current;
      if (desplegable?.open && !desplegable.contains(evento.target)) desplegable.open = false;
    }

    document.addEventListener("pointerdown", cerrarCuentaDesdeFuera);
    return () => document.removeEventListener("pointerdown", cerrarCuentaDesdeFuera);
  }, []);

  function cerrarMenu() {
    if (cuenta.current) cuenta.current.open = false;
    setMenuAbierto(false);
  }

  function abrirModal(tipo, boton) {
    botonAcceso.current = boton;
    cerrarMenu();
    setModal(tipo);
  }

  function cerrarModal() {
    setModal(null);
    requestAnimationFrame(() => {
      const boton = botonAcceso.current;
      if (boton?.getClientRects().length) boton.focus();
      else if (botonMenu.current?.getClientRects().length) botonMenu.current.focus();
    });
  }

  function navegarTrasAcceso(destino) {
    navigate(destino, { replace: true });
  }

  function gestionarEscape(evento) {
    if (evento.key !== "Escape") return;
    if (cuenta.current?.open) {
      cuenta.current.open = false;
      cuenta.current.querySelector("summary").focus();
    } else if (menuAbierto) {
      cerrarMenu();
      botonMenu.current.focus();
    }
  }

  function cerrarSesion() {
    logout();
    cerrarMenu();
    navigate("/", { replace: true });
  }

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 bg-marca text-white shadow-tarjeta">
        <a href="#contenido-principal" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 focus:rounded-control focus:bg-lima focus:px-4 focus:py-2 focus:text-marca">
          Saltar al contenido
        </a>
        <nav
          aria-label="Navegación principal"
          onKeyDown={gestionarEscape}
          onBlur={(evento) => {
            if (evento.relatedTarget && !evento.currentTarget.contains(evento.relatedTarget)) cerrarMenu();
          }}
          className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8"
        >
          <Link to={usuario ? "/home" : "/"} onClick={cerrarMenu}
            className={`relative h-14 w-56 max-w-[65vw] overflow-hidden rounded-control lg:w-[15.5rem] ${usuario ? "shrink-0" : "min-w-0"}`}>
            <img
              src={logo}
              alt="TeraPadel"
              width="500"
              height="500"
              className="pointer-events-none absolute left-[49.2%] top-[51%] h-auto w-[123%] max-w-none -translate-x-1/2 -translate-y-1/2"
            />
          </Link>

          {usuario ? <>
            <button
              ref={botonMenu}
              type="button"
              aria-expanded={menuAbierto}
              aria-controls="menu-principal"
              className={`${perfil} grid size-11 shrink-0 place-items-center p-0 lg:hidden`}
              onClick={() => menuAbierto ? cerrarMenu() : setMenuAbierto(true)}
            >
              <span className="sr-only">{menuAbierto ? "Cerrar menú" : "Menú"}</span>
              <span aria-hidden="true" className="relative block h-5 w-6">
                <span className={`absolute left-0 top-1/2 h-0.5 w-full rounded-full bg-current transition-transform duration-180 motion-reduce:transition-none ${menuAbierto ? "rotate-45" : "-translate-y-2"}`} />
                <span className={`absolute left-0 top-1/2 h-0.5 w-full rounded-full bg-current ${menuAbierto ? "opacity-0" : ""}`} />
                <span className={`absolute left-0 top-1/2 h-0.5 w-full rounded-full bg-current transition-transform duration-180 motion-reduce:transition-none ${menuAbierto ? "-rotate-45" : "translate-y-2"}`} />
              </span>
            </button>

            <div
              id="menu-principal"
              className={`${menuAbierto ? "flex" : "hidden"} absolute right-4 top-[calc(100%-0.25rem)] w-72 max-w-[calc(100%-2rem)] max-h-[calc(100dvh-4rem)] flex-col gap-2 overflow-y-auto rounded-tarjeta border border-white/20 bg-marca p-3 shadow-flotante lg:static lg:flex lg:w-auto lg:max-w-none lg:max-h-none lg:flex-row lg:items-center lg:overflow-visible lg:border-0 lg:p-0 lg:shadow-none lg:gap-3`}
            >
              <EnlaceNav to="/home" onClick={cerrarMenu}>Explorar clubes</EnlaceNav>
              <EnlaceNav to="/partidos-abiertos" onClick={cerrarMenu}>Partidos abiertos</EnlaceNav>
              <EnlaceNav to="/reservas" onClick={cerrarMenu}>Mis reservas</EnlaceNav>
              {["ADMIN", "CLUB_MANAGER"].includes(usuario.rolUsuario) && <EnlaceNav to="/admin" onClick={cerrarMenu}>Administración</EnlaceNav>}

              <details ref={cuenta} className="relative" onBlur={(evento) => {
                // Safari puede quitar el foco antes de activar un botón del propio desplegable.
                if (evento.relatedTarget && !evento.currentTarget.contains(evento.relatedTarget)) {
                  evento.currentTarget.open = false;
                }
              }}>
                <summary className={`${perfil} flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden`}>
                  Mi cuenta
                  <span aria-hidden="true" className="mb-1 size-2 rotate-45 border-b-2 border-r-2 border-current" />
                </summary>
                <div className="mt-2 grid min-w-44 gap-1 rounded-tarjeta bg-superficie p-2 text-marca shadow-flotante lg:absolute lg:right-0 lg:top-full">
                  <NavLink to="/mi-cuenta" onClick={cerrarMenu}
                    className={({ isActive }) => `${enlace} ${isActive ? "bg-lima" : "hover:bg-fondo"}`}>Ver perfil</NavLink>
                  <Button variant="danger" onClick={cerrarSesion} className="w-full !justify-start !px-3">Cerrar sesión</Button>
                </div>
              </details>
            </div>
          </> : (
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-3">
              {process.env.REACT_APP_DEMO_PUBLICA !== "true" && (
                <button type="button" className={`${perfil} min-h-11 !px-2 !text-xs sm:!px-4 sm:!text-sm`}
                  onClick={(evento) => abrirModal("registro", evento.currentTarget)}>Registrarse</button>
              )}
              <Button className="!px-2 !text-xs sm:!px-4 sm:!text-sm"
                onClick={(evento) => abrirModal("login", evento.currentTarget)}>Iniciar sesión</Button>
            </div>
          )}
        </nav>
      </header>
      {modal === "login" && <LoginModal onClose={cerrarModal} navigate={navegarTrasAcceso} />}
      {modal === "registro" && <RegisterModal onClose={cerrarModal} navigate={navegarTrasAcceso} />}
    </>
  );
}

export default function Navbar() {
  const { pathname } = useLocation();
  return <Navegacion key={pathname} />;
}
