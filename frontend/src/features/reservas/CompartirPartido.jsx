import { useState } from "react";
import { api } from "../../api/api";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";

export default function CompartirPartido({ id }) {
  const [enlace, setEnlace] = useState("");
  const [codigo, setCodigo] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [tarea, setTarea] = useState("");
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");

  async function abrir() {
    if (tarea) return;
    setAbierto(true);
    setTarea("creando");
    setAviso("");
    setError("");
    try {
      const datos = await api("/reservas/" + encodeURIComponent(id) + "/enlace", { method: "POST" });
      setCodigo(datos.codigo);
      setEnlace(new URL("/partido/" + encodeURIComponent(datos.codigo), window.location.origin).href);
    } catch (fallo) {
      setError(fallo.message || "No se pudo preparar el enlace.");
    } finally {
      setTarea("");
    }
  }

  async function copiar() {
    setAviso("");
    try {
      await navigator.clipboard.writeText(enlace);
      setAviso("Enlace copiado.");
    } catch {
      setAviso("Selecciona y copia el enlace desde el campo.");
    }
  }

  async function revocar() {
    setTarea("revocando");
    setError("");
    try {
      await api("/reservas/" + encodeURIComponent(id) + "/enlace", { method: "DELETE" });
      setCodigo("");
      setEnlace("");
      setAviso("Enlace desactivado.");
    } catch (fallo) {
      setError(fallo.message || "No se pudo desactivar el enlace.");
    } finally {
      setTarea("");
    }
  }

  return (
    <>
      <Button variant="ghost" disabled={!id} onClick={abrir}>Compartir partido</Button>
      {abierto && <Modal title="Compartir partido" description="Quien tenga el enlace podrá consultar los detalles del partido al iniciar sesión en TeraPadel." closeDisabled={Boolean(tarea)} onClose={() => setAbierto(false)}>
        {tarea === "creando" && <p role="status" className="text-sm">Preparando el enlace…</p>}
        {error && <p role="alert" className="mb-3 text-sm text-error">{error}</p>}
        {codigo && <>
          <Input label="Enlace del partido" value={enlace} readOnly onFocus={(evento) => evento.currentTarget.select()} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={copiar} disabled={Boolean(tarea)}>Copiar enlace</Button>
            <Button variant="secondary" onClick={revocar} loading={tarea === "revocando"}>Desactivar enlace</Button>
          </div>
        </>}
        {aviso && <p role="status" className="mt-3 text-sm text-secundario">{aviso}</p>}
      </Modal>}
    </>
  );
}
