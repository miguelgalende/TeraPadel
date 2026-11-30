import { fireEvent, render, screen, within } from "@testing-library/react";
import { api } from "../../api/api";
import CalendarioAdmin from "./CalendarioAdmin";

jest.mock("../../api/api");

test("abre una franja y actualiza el calendario al bloquearla", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  const fecha = "2099-12-30";
  const pista = (estado) => ({
    id: "p1", nombre: "Pista central", dias: [{ fecha, franjas: [
      { hora: "18:00", estado, inicio: fecha + "T18:00:00", fin: fecha + "T18:30:00" },
    ] }],
  });
  api.mockResolvedValueOnce([pista("LIBRE")]).mockResolvedValueOnce(null).mockResolvedValueOnce([pista("BLOQUEADA")]);
  render(<CalendarioAdmin clubes={[{ idClub: "c1", nombreClub: "Club central" }]} />);

  fireEvent.click(await screen.findByRole("button", { name: /^Libre/ }));
  const modal = screen.getByRole("dialog", { name: "Libre" });
  fireEvent.click(within(modal).getByRole("button", { name: "Bloquear franja" }));
  expect(await screen.findByRole("button", { name: /^Bloqueada/ })).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith("/admin/clubes-gestionados/c1/bloqueos", {
    method: "PUT", body: JSON.stringify({ idPista: "p1", fecha, hora: "18:00", bloquear: true }),
  });
});
