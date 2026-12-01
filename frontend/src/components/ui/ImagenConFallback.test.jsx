import { fireEvent, render, screen } from "@testing-library/react";
import { api } from "../../api/api";
import { ImagenConFallback } from "./ImagenConFallback";

jest.mock("../../api/api");

test("muestra las iniciales cuando falta la imagen", () => {
  render(<ImagenConFallback nombre="Club Verde" src=" " />);

  expect(screen.getByText("CV")).toBeVisible();
  expect(document.querySelector("img")).toBeNull();
});

test("carga imágenes del catálogo a través del cliente autenticado y libera la URL temporal", async () => {
  const crear = URL.createObjectURL;
  const liberar = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => "blob:imagen-club");
  URL.revokeObjectURL = jest.fn();
  api.mockResolvedValue(new Blob(["imagen"], { type: "image/png" }));
  try {
    const { unmount } = render(<ImagenConFallback src="/imagenes/foto.png" alt="Foto del club" />);
    const imagen = await screen.findByRole("img", { name: "Foto del club" });
    expect(api).toHaveBeenCalledWith("/imagenes/foto.png", { signal: expect.anything(), tipoRespuesta: "blob" });
    expect(imagen).toHaveAttribute("src", "blob:imagen-club");
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:imagen-club");
  } finally {
    URL.createObjectURL = crear;
    URL.revokeObjectURL = liberar;
  }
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
