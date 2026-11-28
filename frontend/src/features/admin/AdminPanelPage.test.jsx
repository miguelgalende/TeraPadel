import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { crearClub, eliminarClub, listarClubs, obtenerDashboard } from "../../services/adminService";
import AdminPanelPage from "./AdminPanelPage";

jest.mock("../../services/adminService", () => ({
  listarClubs: jest.fn(),
  crearClub: jest.fn(),
  eliminarClub: jest.fn(),
  obtenerDashboard: jest.fn(),
}));

beforeEach(() => {
  obtenerDashboard.mockResolvedValue({ clubes: 2, pistas: 5, reservas: 8, usuarios: 4 });
});

test("avisa de una URL rota antes de permitir guardar el club", async () => {
  listarClubs.mockResolvedValue([]);
  crearClub.mockResolvedValue({});
  render(<AdminPanelPage />);
  expect(await screen.findByText("8")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clubes" }));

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

test("pide confirmación antes de eliminar un club y actualiza el listado", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  listarClubs.mockResolvedValueOnce([{ idClub: "club1", nombreClub: "Club Central" }]).mockResolvedValueOnce([]);
  eliminarClub.mockResolvedValue(undefined);
  render(<AdminPanelPage />);
  fireEvent.click(screen.getByRole("button", { name: "Clubes" }));
  fireEvent.click(await screen.findByRole("button", { name: "Eliminar Club Central" }));

  const dialogo = screen.getByRole("dialog", { name: "¿Eliminar club?" });
  expect(eliminarClub).not.toHaveBeenCalled();
  fireEvent.click(within(dialogo).getByRole("button", { name: "Confirmar eliminación" }));
  expect(await screen.findByText("Club eliminado.")).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Todavía no hay clubes" })).toBeInTheDocument();
  expect(eliminarClub).toHaveBeenCalledWith("club1");
});
