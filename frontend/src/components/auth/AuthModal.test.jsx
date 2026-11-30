import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(clave).toHaveAttribute("type", "text");
  fireEvent.change(clave, { target: { value: "secreta" } });
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ejemplo@correo.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos");
});

test("valida la contraseña de registro y conserva los campos de la API", async () => {
  const register = jest.fn().mockResolvedValue({});
  const navegar = jest.fn();
  useAuth.mockReturnValue({ register });
  render(<AuthModal registro onClose={jest.fn()} navigate={navegar} />);

  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@correo.test" } });
  const clave = screen.getByLabelText("Contraseña");
  fireEvent.change(clave, { target: { value: "corta" } });
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(clave).toHaveAccessibleDescription("La contraseña debe tener al menos 8 caracteres.");
  expect(register).not.toHaveBeenCalled();
  fireEvent.change(clave, { target: { value: "clavecorrecta" } });
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  await waitFor(() => expect(navegar).toHaveBeenCalledWith("/home"));
  expect(register).toHaveBeenCalledWith({
    nombreUsuario: "Ana", apellidosUsuario: "", telefonoUsuario: "",
    emailUsuario: "ana@correo.test", contraseñaUsuario: "clavecorrecta",
  });
});
