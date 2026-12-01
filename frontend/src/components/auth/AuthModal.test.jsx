import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import useAuth from "../../hooks/useAuth";
import AuthModal from "./AuthModal";

jest.mock("../../hooks/useAuth");

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

test("permite mostrar la contraseña y presenta el error de acceso", async () => {
  const login = jest.fn().mockRejectedValue(new Error("Email o contraseña incorrectos"));
  useAuth.mockReturnValue({ login });
  render(<MemoryRouter><AuthModal onClose={jest.fn()} navigate={jest.fn()} /></MemoryRouter>);

  const clave = screen.getByLabelText("Contraseña");
  const mostrar = screen.getByRole("button", { name: "Mostrar contraseña" });
  expect(clave.parentElement).toContainElement(mostrar);
  expect(clave).toHaveAttribute("type", "password");
  fireEvent.change(clave, { target: { value: "secreta" } });
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ejemplo@correo.test" } });
  fireEvent.click(mostrar);
  expect(clave).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(clave).toHaveAttribute("type", "password");
  expect(clave).toHaveValue("secreta");
  expect(login).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos");
  expect(screen.queryByRole("link", { name: "Reenviar correo de verificación" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "¿Has olvidado tu contraseña?" })).toHaveAttribute("href", "/recuperar-contrasena");
});

test("valida la contraseña de registro y conserva los campos de la API", async () => {
  const register = jest.fn().mockResolvedValue({});
  const login = jest.fn();
  const navegar = jest.fn();
  useAuth.mockReturnValue({ register, login });
  render(<MemoryRouter><AuthModal registro onClose={jest.fn()} navigate={navegar} /></MemoryRouter>);

  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@correo.test" } });
  const clave = screen.getByLabelText("Contraseña");
  fireEvent.change(clave, { target: { value: "corta" } });
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(clave).toHaveAccessibleDescription("La contraseña debe tener al menos 8 caracteres.");
  expect(register).not.toHaveBeenCalled();
  fireEvent.change(clave, { target: { value: "clavecorrecta" } });
  const mostrar = screen.getByRole("button", { name: "Mostrar contraseña" });
  expect(clave.parentElement).toContainElement(mostrar);
  fireEvent.click(mostrar);
  expect(clave).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(clave).toHaveAttribute("type", "password");
  expect(clave).toHaveValue("clavecorrecta");
  expect(register).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Revisa tu correo para activar tu cuenta");
  expect(login).not.toHaveBeenCalled();
  expect(navegar).not.toHaveBeenCalled();
  expect(register).toHaveBeenCalledWith({
    nombreUsuario: "Ana", apellidosUsuario: "", telefonoUsuario: "",
    emailUsuario: "ana@correo.test", contraseñaUsuario: "clavecorrecta",
  });
});

test("ofrece el reenvío cuando el backend confirma que el correo está pendiente", async () => {
  const error = Object.assign(new Error("Revisa tu correo para activar tu cuenta."), { status: 403 });
  useAuth.mockReturnValue({ login: jest.fn().mockRejectedValue(error) });
  render(<MemoryRouter><AuthModal onClose={jest.fn()} navigate={jest.fn()} /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@correo.test" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "clavecorrecta" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("link", { name: "Reenviar correo de verificación" })).toHaveAttribute("href", "/verificar-correo");
});
