import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

test("muestra la bienvenida y permite iniciar sesión", () => {
  render(<MemoryRouter><App /></MemoryRouter>);

  expect(screen.getByRole("heading", { name: "Bienvenido" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
});

test("el pie enlaza a políticas con información de la aplicación", async () => {
  render(<MemoryRouter><App /></MemoryRouter>);

  const pie = within(screen.getByRole("contentinfo"));
  fireEvent.click(pie.getByRole("link", { name: "Política de cookies" }));
  expect(await screen.findByRole("heading", { name: "Política de cookies y almacenamiento" })).toBeInTheDocument();
  expect(screen.getByText("token", { exact: true })).toBeInTheDocument();
  fireEvent.click(pie.getByRole("link", { name: "Política de privacidad" }));
  expect(await screen.findByRole("heading", { name: "Política de privacidad" })).toBeInTheDocument();
});
