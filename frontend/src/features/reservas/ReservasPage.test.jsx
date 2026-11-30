import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { getUser } from "../../services/authService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import { eliminarReserva, listarReservasUsuario } from "../../services/reservasService";
import ReservasPage from "./ReservasPage";

jest.mock("../../services/authService");
jest.mock("../../services/clubesService");
jest.mock("../../services/pistasService");
jest.mock("../../services/reservasService");

test("separa próximas y pasadas y cancela solo después de confirmarlo en el modal", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  getUser.mockReturnValue({ idUsuario: "u1" });
  getPista.mockResolvedValue({ idClub: "c1", nombrePista: "Pista central" });
  getClub.mockResolvedValue({ nombreClub: "Club Central" });
  listarReservasUsuario.mockResolvedValue([
    { idReserva: "r1", idPista: "p1", inicioReserva: "2099-01-01T10:00:00", finReserva: "2099-01-01T10:30:00", estadoReserva: "ACTIVA" },
    { idReserva: "r2", idPista: "p1", inicioReserva: "2020-01-01T10:00:00", finReserva: "2020-01-01T10:30:00", estadoReserva: "CANCELADA" },
  ]);
  eliminarReserva.mockRejectedValueOnce(new Error("Error temporal")).mockResolvedValueOnce(null);
  render(<MemoryRouter><ReservasPage /></MemoryRouter>);

  const proximas = await screen.findByRole("region", { name: "Próximas" });
  const pasadas = screen.getByRole("region", { name: "Pasadas" });
  expect(within(pasadas).getByText("Cancelada")).toBeInTheDocument();
  expect(within(pasadas).queryByRole("button")).toBeNull();
  fireEvent.click(within(proximas).getByRole("button", { name: "Cancelar reserva" }));
  const modal = screen.getByRole("dialog", { name: "¿Cancelar la reserva?" });
  expect(eliminarReserva).not.toHaveBeenCalled();
  fireEvent.click(within(modal).getByRole("button", { name: "Confirmar cancelación" }));
  expect(await within(modal).findByRole("alert")).toHaveTextContent("Error temporal");
  fireEvent.click(within(modal).getByRole("button", { name: "Confirmar cancelación" }));
  expect(await screen.findByText("Reserva cancelada.")).toBeInTheDocument();
  expect(eliminarReserva).toHaveBeenCalledWith("r1");
  expect(within(proximas).getByText("Cancelada")).toBeInTheDocument();
  expect(within(proximas).queryByRole("button", { name: "Cancelar reserva" })).toBeNull();
});
