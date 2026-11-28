import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

test("muestra la bienvenida y permite iniciar sesión", () => {
  render(<MemoryRouter><App /></MemoryRouter>);

  expect(screen.getByRole("heading", { name: "Bienvenido" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Iniciar sesión" })).toBeInTheDocument();
});
