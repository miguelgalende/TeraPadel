import { fireEvent, render, screen } from "@testing-library/react";
import { listarReservasAdmin, listarUsuariosAdmin } from "../../services/adminService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import ReservasAdmin from "./ReservasAdmin";

jest.mock("../../services/adminService");
jest.mock("../../services/clubesService");
jest.mock("../../services/pistasService");

function texto(blob) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(lector.error);
    lector.readAsText(blob, "UTF-8");
  });
}

test("pagina el historial y exporta todas las páginas sin interpretar las celdas como fórmulas", async () => {
  const reserva = {
    idUsuario: "u1", idPista: "p1",
    inicioReserva: "2026-11-30T10:00:00", finReserva: "2026-11-30T10:30:00",
  };
  listarReservasAdmin.mockImplementation(async (number) => ({
    content: [{ ...reserva, idReserva: number === 0 ? "r1" : "r2", estadoReserva: number === 0 ? "ACTIVA" : "CANCELADA" }],
    page: { number, totalPages: 2, totalElements: 2 },
  }));
  listarUsuariosAdmin.mockResolvedValue([{ idUsuario: "u1", nombreUsuario: "=1+1", emailUsuario: "ana@correo.test" }]);
  getPista.mockResolvedValue({ idClub: "c1", nombrePista: "Pista 1" });
  getClub.mockResolvedValue({ nombreClub: 'Club; "Central"' });

  const crearUrl = URL.createObjectURL;
  const revocarUrl = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => "blob:reservas");
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  try {
    render(<ReservasAdmin />);
    expect(await screen.findByText("Activa")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Cancelada")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Descargar CSV" }));
    expect(await screen.findByText("CSV preparado con 2 reservas.")).toBeInTheDocument();
    expect(click).toHaveBeenCalledTimes(1);
    const contenido = await texto(URL.createObjectURL.mock.calls[0][0]);
    expect(contenido).toContain('"r1"');
    expect(contenido).toContain('"r2"');
    expect(contenido).toContain('"Cancelada"');
    expect(contenido).toContain('"\'=1+1"');
    expect(contenido).toContain('"Club; ""Central"""');
    expect(listarReservasAdmin.mock.calls.map(([pagina]) => pagina)).toEqual([0, 1, 0, 1]);
  } finally {
    click.mockRestore();
    URL.createObjectURL = crearUrl;
    URL.revokeObjectURL = revocarUrl;
  }
});
