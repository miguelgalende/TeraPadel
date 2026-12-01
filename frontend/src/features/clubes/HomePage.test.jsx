import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { listarClubs } from "../../services/clubesService";
import { buscarDisponibilidad, getPista, listarPistasDeClub } from "../../services/pistasService";
import HomePage from "./HomePage";

jest.mock("../../services/clubesService");
jest.mock("../../services/pistasService");

function DestinoReserva() {
  const { state } = useLocation();
  return <><h1>{state.pista.nombrePista}</h1>{state.sugerencia && <p>{state.sugerencia.fecha} {state.sugerencia.hora}</p>}</>;
}

function mostrarHome() {
  render(
    <MemoryRouter initialEntries={["/home"]}>
      <Routes>
        <Route path="/home" element={<HomePage />} />
        <Route path="/pista" element={<DestinoReserva />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("combina los filtros, muestra el número de pistas y abre la pista elegida", async () => {
  const pista = { idPista: "p1", nombrePista: "Pista central" };
  listarClubs.mockResolvedValue([
    { idClub: "sur", nombreClub: "Pádel Sur", direccionClub: "Calle del Río" },
    { idClub: "norte", nombreClub: "Pádel Norte", direccionClub: "Avenida Norte" },
    { idClub: "tenis", nombreClub: "Club de Tenis", direccionClub: "Calle del Río" },
  ]);
  listarPistasDeClub.mockImplementation(async (id) => id === "sur" ? [pista] : []);
  getPista.mockResolvedValue(pista);
  mostrarHome();

  const nombre = screen.getByRole("searchbox", { name: "Nombre del club" });
  fireEvent.click(screen.getByRole("button", { name: "Buscar pista" }));
  expect(nombre).toHaveFocus();
  fireEvent.change(nombre, { target: { value: "padel" } });
  fireEvent.change(screen.getByRole("searchbox", { name: "Zona" }), { target: { value: "rio" } });

  const tarjeta = await screen.findByRole("article");
  expect(within(tarjeta).getByRole("heading", { name: "Pádel Sur" })).toBeInTheDocument();
  expect(await within(tarjeta).findByText("1 pista")).toBeInTheDocument();
  const desplegar = within(tarjeta).getByRole("button", { name: "Ver pistas y reservar en Pádel Sur" });
  const panel = document.getElementById(desplegar.getAttribute("aria-controls"));
  fireEvent.click(desplegar);
  expect(desplegar).toHaveAttribute("aria-expanded", "true");
  expect(panel).not.toHaveAttribute("inert");
  fireEvent.click(desplegar);
  expect(desplegar).toHaveAttribute("aria-expanded", "false");
  expect(panel).toHaveAttribute("inert");
  expect(within(tarjeta).queryByRole("button", { name: "Reservar Pista central" })).toBeNull();
  fireEvent.click(desplegar);
  fireEvent.click(within(tarjeta).getByRole("button", { name: "Reservar Pista central" }));
  expect(await screen.findByRole("heading", { name: "Pista central" })).toBeInTheDocument();
  expect(getPista).toHaveBeenCalledWith("p1");
});

test("distingue un error de red de un catálogo vacío y permite reintentar", async () => {
  listarClubs.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValueOnce([]);
  mostrarHome();

  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar los clubes");
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByRole("heading", { name: "Todavía no hay clubes disponibles" })).toBeInTheDocument();
});

test("filtra pistas disponibles, conserva la fecha sugerida y guarda favoritos en el navegador", async () => {
  localStorage.clear();
  const reservas = [{ idClub: "c1", idPista: "p1", hora: "18:30" }];
  const pista = { idPista: "p1", nombrePista: "Pista Norte" };
  listarClubs.mockResolvedValue([
    { idClub: "c1", nombreClub: "Club Norte" },
    { idClub: "c2", nombreClub: "Club Sur" },
  ]);
  buscarDisponibilidad.mockResolvedValue(reservas);
  listarPistasDeClub.mockImplementation(async (id) => id === "c1" ? [pista] : []);
  getPista.mockResolvedValue(pista);
  mostrarHome();

  fireEvent.click(await screen.findByRole("button", { name: "Club favorito: Club Norte" }));
  expect(JSON.parse(localStorage.getItem("terapadel-favoritos"))).toEqual(["c1"]);
  const fecha = screen.getByLabelText("Fecha de juego");
  const hora = screen.getByLabelText("A partir de");
  const duracion = screen.getByLabelText("Duración");
  expect(fecha).toHaveValue("");
  expect(fecha).toHaveAccessibleDescription("Selecciona una fecha");
  expect(hora).toHaveValue("18:00");
  expect(duracion).toHaveValue("2");
  fireEvent.change(fecha, { target: { value: "2099-12-30" } });
  expect(screen.queryByText("Selecciona una fecha")).not.toBeInTheDocument();
  fireEvent.change(fecha, { target: { value: "" } });
  expect(fecha).toHaveAccessibleDescription("Selecciona una fecha");
  fireEvent.change(fecha, { target: { value: "2099-12-30" } });
  fireEvent.change(hora, { target: { value: "17:30" } });
  fireEvent.change(duracion, { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar horarios libres" }));
  expect(await screen.findByText("Libre a las 18:30")).toBeInTheDocument();
  expect(buscarDisponibilidad).toHaveBeenCalledWith({ fecha: "2099-12-30", desde: "17:30", bloques: "3" });
  expect(screen.queryByRole("heading", { name: "Club Sur" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reservar Pista Norte" }));
  expect(await screen.findByText("2099-12-30 18:30")).toBeInTheDocument();
  localStorage.clear();
});
