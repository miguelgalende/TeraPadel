import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { listarClubs } from "../../services/clubesService";
import { getPista, listarPistasDeClub } from "../../services/pistasService";
import HomePage from "./HomePage";

jest.mock("../../services/clubesService");
jest.mock("../../services/pistasService");

function DestinoReserva() {
  const { state } = useLocation();
  return <h1>{state.pista.nombrePista}</h1>;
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
