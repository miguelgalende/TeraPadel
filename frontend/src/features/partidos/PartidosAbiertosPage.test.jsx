import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { api } from "../../api/api";
import GestionPartidoAbierto from "./GestionPartidoAbierto";
import PartidosAbiertosPage from "./PartidosAbiertosPage";

jest.mock("../../api/api");

afterEach(() => {
  api.mockReset();
  localStorage.clear();
});

test("solicita unirse y permite consultar y retirar la solicitud", async () => {
  localStorage.setItem("usuario", JSON.stringify({ nombreUsuario: "Ana" }));
  const ficha = {
    id: "r1", club: "Club Norte", pista: "Pista Central", nivel: "INTERMEDIO", plazasLibres: 1,
    inicio: "2099-12-30T18:00:00", fin: "2099-12-30T19:00:00",
  };
  let solicitud = null;
  api.mockImplementation((ruta, opciones) => {
    if (opciones.method === "PUT") solicitud = "PENDIENTE";
    if (opciones.method === "DELETE") solicitud = null;
    if (opciones.method) return Promise.resolve(null);
    return Promise.resolve({
      partidos: ruta.includes("mis-solicitudes") && !solicitud ? [] : [{ ...ficha, miSolicitud: solicitud }],
      haySiguiente: false,
    });
  });
  render(<MemoryRouter><PartidosAbiertosPage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole("button", { name: "Solicitar unirme" }));
  expect(await screen.findByText("Solicitud pendiente")).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith("/partidos-abiertos/r1/solicitud", { method: "PUT" });
  fireEvent.click(screen.getByRole("button", { name: "Mis solicitudes" }));
  fireEvent.click(await screen.findByRole("button", { name: "Retirar solicitud" }));
  expect(await screen.findByText("No tienes solicitudes para partidos próximos")).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith("/partidos-abiertos/r1/solicitud", { method: "DELETE" });
});

test("publica un partido y permite aceptar una solicitud", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  const inicial = { publicado: false, plazas: 1, nivel: "CUALQUIERA", plazasLibres: 1, solicitudes: [] };
  const publicado = { ...inicial, publicado: true, nivel: "INTERMEDIO" };
  const solicitud = { id: "s1", nombre: "Ana", estado: "PENDIENTE" };
  api.mockResolvedValueOnce(inicial)
    .mockResolvedValueOnce({ ...publicado, solicitudes: [solicitud] })
    .mockResolvedValueOnce({ ...publicado, plazasLibres: 0, solicitudes: [{ ...solicitud, estado: "ACEPTADA" }] });
  render(<GestionPartidoAbierto reservaId="r1" />);

  fireEvent.click(screen.getByRole("button", { name: "Gestionar partido abierto" }));
  const modal = within(screen.getByRole("dialog"));
  fireEvent.change(await modal.findByLabelText("Nivel orientativo"), { target: { value: "INTERMEDIO" } });
  fireEvent.click(modal.getByRole("button", { name: "Publicar partido" }));
  expect(api).toHaveBeenCalledWith("/partidos-abiertos/r1/gestion", {
    method: "PUT", body: JSON.stringify({ publicado: true, plazas: 1, nivel: "INTERMEDIO" }),
  });
  fireEvent.click(await modal.findByRole("button", { name: "Aceptar a Ana" }));
  expect(await modal.findByText("Completo")).toBeInTheDocument();
  expect(modal.getByText("Aceptada")).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith("/partidos-abiertos/r1/solicitudes/s1", {
    method: "PUT", body: JSON.stringify({ aceptar: true }),
  });
});
