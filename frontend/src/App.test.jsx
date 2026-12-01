import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

const portada = "Tu próxima pista te espera";
const perfil = { idUsuario: "u1", nombreUsuario: "Ana", rolUsuario: "USER" };
const fetchOriginal = global.fetch;
const jwt = (vencimiento = Date.now() + 60000) => `cabecera.${btoa(JSON.stringify({ exp: Math.floor(vencimiento / 1000) }))}.firma`;
const respuesta = (cuerpo, status = 200) => ({ status, ok: status < 400, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

afterEach(() => {
  global.fetch = fetchOriginal;
  localStorage.clear();
});

test("muestra la portada pública con los dos botones en el header y un pie legal", () => {
  render(<MemoryRouter><App /></MemoryRouter>);

  const cabecera = within(screen.getByRole("banner"));
  const cuerpo = within(screen.getByRole("main"));
  const pie = within(screen.getByRole("contentinfo"));
  expect(cuerpo.getByRole("heading", { name: portada })).toBeInTheDocument();
  expect(cuerpo.queryByRole("link")).not.toBeInTheDocument();
  expect(cuerpo.queryByRole("button")).not.toBeInTheDocument();
  expect(cabecera.getAllByRole("button").map((boton) => boton.textContent)).toEqual(["Registrarse", "Iniciar sesión"]);
  expect(cabecera.queryByRole("link", { name: "Explorar clubes" })).not.toBeInTheDocument();
  expect(pie.queryByRole("link", { name: "Mis reservas" })).not.toBeInTheDocument();
  expect(pie.getByRole("link", { name: "Aviso legal" })).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

test.each(["/home", "/pista?club=uno", "/partidos-abiertos", "/partido/codigo", "/reservas", "/mi-cuenta", "/admin"])(
  "redirige %s a la portada sin consultar recursos privados",
  async (ruta) => {
    render(<MemoryRouter initialEntries={[ruta]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  },
);

test("el pie enlaza a políticas con información de la aplicación", async () => {
  render(<MemoryRouter><App /></MemoryRouter>);

  const pie = within(screen.getByRole("contentinfo"));
  fireEvent.click(pie.getByRole("link", { name: "Política de cookies" }));
  expect(await screen.findByRole("heading", { name: "Política de cookies y almacenamiento" })).toBeInTheDocument();
  expect(screen.getByText("token", { exact: true })).toBeInTheDocument();
  fireEvent.click(pie.getByRole("link", { name: "Política de privacidad" }));
  expect(await screen.findByRole("heading", { name: "Política de privacidad" })).toBeInTheDocument();
});

test("el login entra en la app y el cierre de sesión vuelve a la portada", async () => {
  const token = jwt();
  const datosPersonales = { ...perfil, apellidosUsuario: "Pérez", telefonoUsuario: "600123456" };
  fetch.mockImplementation(async (ruta, opciones) => {
    if (ruta === "/api/usuarios/login") return respuesta({ token, usuario: perfil });
    if (ruta === "/api/usuarios/perfil") return respuesta(opciones.method === "PUT"
      ? { ...datosPersonales, ...JSON.parse(opciones.body) } : datosPersonales);
    return respuesta({ content: [] });
  });
  render(<MemoryRouter><App /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@terapadel.test" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "clavecorrecta" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

  expect(await screen.findByRole("heading", { name: "Clubes disponibles" })).toBeInTheDocument();
  expect(within(screen.getByRole("banner")).getByRole("link", { name: "Mis reservas" })).toBeInTheDocument();
  expect(localStorage.getItem("token")).toBe(token);
  const cabecera = within(screen.getByRole("banner"));
  fireEvent.click(cabecera.getByText("Mi cuenta", { selector: "summary" }));
  fireEvent.click(cabecera.getByRole("link", { name: "Ver perfil" }));
  expect(await screen.findByRole("heading", { name: "Datos personales" })).toBeInTheDocument();
  expect(await screen.findByText("600123456")).toBeInTheDocument();
  expect(screen.getByText("Pérez")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Editar datos" }));
  fireEvent.change(screen.getByLabelText("DNI"), { target: { value: "12345678Z" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("12345678Z")).toBeInTheDocument();
  const cabeceraPerfil = within(screen.getByRole("banner"));
  const cuenta = cabeceraPerfil.getByText("Mi cuenta", { selector: "summary" });
  fireEvent.click(cuenta);
  fireEvent.keyDown(cuenta, { key: "Escape" });
  expect(cuenta.parentElement).not.toHaveAttribute("open");
  expect(cuenta).toHaveFocus();
  fireEvent.click(cuenta);
  fireEvent.click(cabeceraPerfil.getByRole("button", { name: "Cerrar sesión" }));
  expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("usuario")).toBeNull();
});

test("cierra sesión desde el menú móvil aunque el toque quite el foco sin indicar destino", async () => {
  const token = jwt();
  localStorage.setItem("token", token);
  localStorage.setItem("usuario", JSON.stringify(perfil));
  fetch.mockImplementation(async (ruta) => ruta === "/api/usuarios/sesion"
    ? respuesta(perfil) : respuesta({ content: [] }));
  render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: "Clubes disponibles" })).toBeInTheDocument();

  const nav = within(screen.getByRole("navigation", { name: "Navegación principal" }));
  const menuMovil = nav.getByRole("button", { name: "Menú" });
  fireEvent.click(menuMovil);
  expect(menuMovil).toHaveAttribute("aria-expanded", "true");
  const cuenta = nav.getByText("Mi cuenta", { selector: "summary" });
  fireEvent.click(cuenta);
  fireEvent.pointerDown(screen.getByRole("heading", { name: "Clubes disponibles" }));
  expect(cuenta.parentElement).not.toHaveAttribute("open");
  fireEvent.click(cuenta);

  // Safari puede perder el foco antes del clic sin transferirlo al botón.
  fireEvent.blur(cuenta, { relatedTarget: null });
  expect(cuenta.parentElement).toHaveAttribute("open");
  fireEvent.click(nav.getByRole("button", { name: "Cerrar sesión" }));

  expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
  const navPublica = within(screen.getByRole("navigation", { name: "Navegación principal" }));
  expect(navPublica.getByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
  expect(navPublica.queryByRole("button", { name: "Cerrar sesión" })).not.toBeInTheDocument();
  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("usuario")).toBeNull();
});

test("borra un JWT caducado al abrir una ruta privada", async () => {
  localStorage.setItem("token", jwt(Date.now() - 60000));
  localStorage.setItem("usuario", JSON.stringify(perfil));
  render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
  expect(localStorage.getItem("token")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

test("vuelve a la portada si el JWT caduca mientras la app sigue abierta", async () => {
  const vencimiento = Date.now() + 60000;
  localStorage.setItem("token", jwt(vencimiento));
  fetch.mockImplementation(async (ruta) => ruta === "/api/usuarios/sesion"
    ? respuesta(perfil) : respuesta({ content: [] }));
  render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: "Clubes disponibles" })).toBeInTheDocument();

  const reloj = jest.spyOn(Date, "now").mockReturnValue(vencimiento + 1000);
  try {
    fireEvent.focus(window);
    expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  } finally {
    reloj.mockRestore();
  }
});

test("espera al servidor antes de montar contenido privado y expulsa la sesión si la API devuelve 401", async () => {
  const token = jwt();
  localStorage.setItem("token", token);
  let confirmar;
  fetch.mockImplementation((ruta) => ruta === "/api/usuarios/sesion"
    ? new Promise((resolve) => { confirmar = resolve; })
    : Promise.resolve(respuesta({}, 401)));
  render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
  expect(screen.getByRole("status")).toHaveTextContent("Comprobando sesión");
  expect(screen.queryByRole("heading", { name: "Clubes disponibles" })).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${token}`);
  confirmar(respuesta(perfil));
  expect(await screen.findByRole("heading", { name: portada })).toBeInTheDocument();
  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("usuario")).toBeNull();
});

test.each(["USER", "ADMIN"])("la ruta de administración usa el rol %s validado en el servidor", async (rolUsuario) => {
  const otroRol = rolUsuario === "ADMIN" ? "USER" : "ADMIN";
  localStorage.setItem("token", jwt());
  localStorage.setItem("usuario", JSON.stringify({ ...perfil, rolUsuario: otroRol }));
  fetch.mockImplementation(async (ruta) => ruta === "/api/usuarios/sesion"
    ? respuesta({ ...perfil, rolUsuario }) : respuesta({ content: [] }));
  render(<MemoryRouter initialEntries={["/admin"]}><App /></MemoryRouter>);
  const autorizado = rolUsuario === "ADMIN";
  expect(await screen.findByRole("heading", { name: autorizado ? "Administración" : "Clubes disponibles" })).toBeInTheDocument();
  await waitFor(() => {
    expect(fetch.mock.calls.some(([ruta]) => ruta.startsWith("/api/admin/dashboard"))).toBe(autorizado);
  });
});
