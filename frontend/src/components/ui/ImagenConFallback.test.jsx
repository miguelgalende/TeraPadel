import { fireEvent, render, screen } from "@testing-library/react";
import { ImagenConFallback } from "./ImagenConFallback";

test("muestra las iniciales cuando falta la imagen", () => {
  render(<ImagenConFallback nombre="Club Verde" src=" " />);

  expect(screen.getByText("CV")).toBeVisible();
  expect(document.querySelector("img")).toBeNull();
});

test("retira la imagen rota y vuelve a intentarlo cuando cambia la URL", () => {
  const cambiarEstado = jest.fn();
  const { rerender } = render(
    <ImagenConFallback src="/rota.jpg" alt="Pista del club" nombre="Club Verde" onStatusChange={cambiarEstado} />,
  );

  const imagen = screen.getByRole("img", { name: "Pista del club" });
  expect(imagen).toHaveAttribute("loading", "lazy");
  fireEvent.error(imagen);
  expect(cambiarEstado).toHaveBeenLastCalledWith("error");
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByText("CV")).toBeVisible();

  rerender(<ImagenConFallback src="/nueva.jpg" alt="Pista del club" onStatusChange={cambiarEstado} />);
  const nuevaImagen = screen.getByRole("img", { name: "Pista del club" });
  expect(nuevaImagen).toHaveAttribute("src", "/nueva.jpg");
  fireEvent.load(nuevaImagen);
  expect(cambiarEstado).toHaveBeenLastCalledWith("lista");
  expect(nuevaImagen).toBeVisible();
});
