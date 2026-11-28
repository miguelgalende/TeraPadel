import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { crearClub, listarClubs } from "../../services/adminService";
import AdminPanelPage from "./AdminPanelPage";

jest.mock("../../services/adminService", () => ({
  listarClubs: jest.fn(),
  crearClub: jest.fn(),
}));

test("avisa de una URL rota antes de permitir guardar el club", async () => {
  listarClubs.mockResolvedValue([]);
  crearClub.mockResolvedValue({});
  render(<AdminPanelPage />);

  const campoUrl = screen.getByLabelText("URL de la imagen del club");
  const formulario = within(campoUrl.form);
  fireEvent.change(formulario.getByPlaceholderText("Nombre del club"), { target: { value: "Club Verde" } });
  fireEvent.change(formulario.getByPlaceholderText("Dirección"), { target: { value: "Calle Mayor" } });
  fireEvent.change(formulario.getByPlaceholderText("Teléfono"), { target: { value: "600000000" } });
  fireEvent.change(campoUrl, { target: { value: "https://example.com/rota.jpg" } });

  const guardar = formulario.getByRole("button", { name: "Crear club" });
  expect(guardar).toBeDisabled();
  const vistaPrevia = formulario.getByRole("img", { name: "Vista previa de la imagen" });
  expect(vistaPrevia).toHaveAttribute("loading", "eager");
  fireEvent.error(vistaPrevia);

  expect(formulario.getByRole("status")).toHaveTextContent("No se pudo cargar la imagen");
  expect(guardar).toBeEnabled();
  fireEvent.click(guardar);
  await waitFor(() => expect(campoUrl).toHaveValue(""));
  expect(crearClub).toHaveBeenCalledWith({
    nombreClub: "Club Verde",
    direccionClub: "Calle Mayor",
    telefonoClub: "600000000",
    imagenClub: "https://example.com/rota.jpg",
  });
});
