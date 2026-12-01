import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { logout, reenviarVerificacion, restablecerClave, solicitarRecuperacion, verificarCorreo } from "../../services/authService";
import RecuperacionPage from "./RecuperacionPage";
import VerificacionPage from "./VerificacionPage";

jest.mock("../../services/authService");

beforeEach(() => jest.clearAllMocks());

test("solicita un enlace de recuperación con un mensaje neutro", async () => {
  solicitarRecuperacion.mockResolvedValue({ message: "Si hay una cuenta asociada a ese correo, recibirás un enlace." });
  render(<MemoryRouter><RecuperacionPage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@correo.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar enlace" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Si hay una cuenta asociada a ese correo, recibirás un enlace.");
  expect(solicitarRecuperacion).toHaveBeenCalledWith("ana@correo.test");
});

test("valida la confirmación de contraseña y vuelve al login tras guardarla", async () => {
  restablecerClave.mockResolvedValue(null);
  render(<MemoryRouter initialEntries={["/restablecer-contrasena#token=token-prueba"]}>
    <Routes>
      <Route path="/restablecer-contrasena" element={<RecuperacionPage restablecer />} />
      <Route path="/login" element={<h1>Login</h1>} />
    </Routes>
  </MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Nueva contraseña"), { target: { value: "nueva-clave" } });
  const confirmacion = screen.getByLabelText("Confirma la nueva contraseña");
  fireEvent.change(confirmacion, { target: { value: "otra-clave" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar contraseña" }));
  expect(confirmacion).toHaveAccessibleDescription("Las contraseñas no coinciden.");
  expect(restablecerClave).not.toHaveBeenCalled();
  fireEvent.change(confirmacion, { target: { value: "nueva-clave" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar contraseña" }));
  expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
  expect(restablecerClave).toHaveBeenCalledWith("token-prueba", "nueva-clave");
  expect(logout).toHaveBeenCalled();
});

test("confirma el correo usando el enlace", async () => {
  verificarCorreo.mockResolvedValue(null);
  render(<MemoryRouter initialEntries={["/verificar-correo#token=token-prueba"]}><VerificacionPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar correo" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Tu cuenta está activa.");
  expect(verificarCorreo).toHaveBeenCalledWith("token-prueba");
});

test("muestra la caducidad y permite reenviar el correo", async () => {
  verificarCorreo.mockRejectedValue({ status: 410 });
  reenviarVerificacion.mockResolvedValue(null);
  render(<MemoryRouter initialEntries={["/verificar-correo#token=token-prueba"]}><VerificacionPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar correo" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("El enlace de verificación ha caducado.");
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "ana@correo.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Reenviar correo de verificación" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Si hay una cuenta pendiente asociada");
  expect(reenviarVerificacion).toHaveBeenCalledWith("ana@correo.test");
});
