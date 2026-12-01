import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { getUser } from "../../services/authService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import { actualizarReserva, crearReserva } from "../../services/reservasService";
import PistaPage from "./PistaPage";

jest.mock("../../services/authService");
jest.mock("../../services/clubesService");
jest.mock("../../services/pistasService");
jest.mock("../../services/reservasService");

test("valida los bloques, confirma el intervalo y actualiza las horas ocupadas", async () => {
  const fecha = "2099-12-31";
  const pista = {
    idPista: "p1", idClub: "c1", nombrePista: "Pista central",
    horario: ["09:00", "15:00", "22:00", "22:30", "23:00", "23:30"],
    ocupadasPorDia: { [fecha]: ["15:00"] },
  };
  getUser.mockReturnValue({ idUsuario: "u1" });
  getClub.mockResolvedValue({ nombreClub: "Club Central" });
  crearReserva.mockResolvedValue({});
  render(<MemoryRouter initialEntries={[{ pathname: "/pista", state: { pista } }]}><PistaPage /></MemoryRouter>);

  expect(await screen.findAllByText("Club Central")).toHaveLength(2);
  const normas = screen.getByRole("region", { name: "Normas de reserva" });
  expect(within(normas).getByText("Una reserva por pista y franja horaria.")).toBeInTheDocument();
  expect(within(normas).getByText("Hasta 3 bloques consecutivos.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: fecha } });
  const horarios = screen.getByRole("group", { name: "Horarios de la pista" });
  expect(within(horarios).getAllByRole("button")).toHaveLength(6);
  expect(screen.queryByRole("group", { name: /mañana|tarde|noche/i })).toBeNull();
  expect(screen.getByRole("button", { name: "15:00 Ocupada" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "22:30 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "23:30 Libre" }));
  expect(screen.getByText("Solo puedes seleccionar horas consecutivas.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "23:00 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "23:30 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "22:00 Libre" }));
  expect(screen.getByText("Puedes reservar hasta 3 bloques de 30 minutos.")).toBeInTheDocument();
  expect(screen.getByText("22:30 – 00:00 (día siguiente)")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar reserva" }));

  expect(await screen.findByText("Reserva confirmada. Puedes consultarla en Mis reservas.")).toBeInTheDocument();
  expect(crearReserva).toHaveBeenCalledWith({
    idPista: "p1", idUsuario: "u1", inicioReserva: fecha + "T22:30:00",
    finReserva: "2100-01-01T00:00:00", estadoReserva: "ACTIVA",
  }, expect.stringMatching(/^[a-f0-9]{32}$/));
  expect(screen.getByRole("button", { name: "23:30 Ocupada" })).toBeDisabled();
});

test("reutiliza la clave al fallar la conexión y la cambia al editar la selección", async () => {
  const fecha = "2099-12-30";
  const pista = { idPista: "p2", nombrePista: "Pista norte", horario: ["09:00", "09:30"] };
  getUser.mockReturnValue({ idUsuario: "u1" });
  getClub.mockResolvedValue(null);
  crearReserva.mockClear()
    .mockRejectedValueOnce(new TypeError("Conexión interrumpida"))
    .mockRejectedValueOnce(new TypeError("Vuelve a intentarlo"))
    .mockResolvedValueOnce({ idReserva: "r1" });
  render(<MemoryRouter initialEntries={[{ pathname: "/pista", state: { pista } }]}><PistaPage /></MemoryRouter>);

  fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: fecha } });
  fireEvent.click(screen.getByRole("button", { name: "09:00 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar reserva" }));
  expect(screen.getByRole("button", { name: "Confirmando…" })).toBeDisabled();
  await screen.findByText("Conexión interrumpida");
  fireEvent.click(screen.getByRole("button", { name: "Confirmar reserva" }));
  await screen.findByText("Vuelve a intentarlo");
  expect(crearReserva.mock.calls[0]).toEqual(crearReserva.mock.calls[1]);

  fireEvent.click(screen.getByRole("button", { name: "09:30 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar reserva" }));
  await screen.findByText("Reserva confirmada. Puedes consultarla en Mis reservas.");
  expect(crearReserva.mock.calls[2][1]).not.toBe(crearReserva.mock.calls[0][1]);
});

test("conserva la fecha y consulta de nuevo la pista si el servidor devuelve un conflicto", async () => {
  const fecha = "2099-12-30";
  const pista = { idPista: "p2", nombrePista: "Pista norte", horario: ["09:00", "09:30"] };
  getUser.mockReturnValue({ idUsuario: "u1" });
  crearReserva.mockRejectedValueOnce(Object.assign(new Error("Hora ocupada"), { status: 409 }));
  getPista.mockResolvedValue({ ...pista, ocupadasPorDia: { [fecha]: ["09:00"] } });
  render(<MemoryRouter initialEntries={[{ pathname: "/pista", state: { pista } }]}><PistaPage /></MemoryRouter>);

  fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: fecha } });
  fireEvent.click(screen.getByRole("button", { name: "09:00 Libre" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar reserva" }));

  expect(await screen.findByRole("button", { name: "09:00 Ocupada" })).toBeDisabled();
  expect(screen.getByLabelText("Fecha")).toHaveValue(fecha);
  expect(getPista).toHaveBeenCalledWith("p2");
});

test("confirma el cambio de una reserva con el horario sugerido", async () => {
  const pista = { idPista: "p2", nombrePista: "Pista norte", horario: ["09:00", "09:30"] };
  getUser.mockReturnValue({ idUsuario: "u1" });
  actualizarReserva.mockResolvedValue({ idReserva: "r1" });
  render(<MemoryRouter initialEntries={[{ pathname: "/pista", state: {
    pista, cambio: { idReserva: "r1", idPista: "p1" },
    sugerencia: { fecha: "2099-12-30", hora: "09:00", bloques: 2 },
  } }]}><PistaPage /></MemoryRouter>);

  expect(screen.getByRole("button", { name: "09:00 Seleccionada" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cambio" }));
  expect(await screen.findByText("Reserva modificada. Puedes consultarla en Mis reservas.")).toBeInTheDocument();
  expect(actualizarReserva).toHaveBeenCalledWith(expect.objectContaining({
    idReserva: "r1", idPista: "p2", inicioReserva: "2099-12-30T09:00:00", finReserva: "2099-12-30T10:00:00",
  }));
  expect(screen.getByRole("button", { name: "Añadir al calendario" })).toBeInTheDocument();
});
