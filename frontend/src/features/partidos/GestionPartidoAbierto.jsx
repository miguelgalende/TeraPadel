import { useId, useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { configurarPartido, decidirSolicitud, gestionarPartido } from "../../services/partidosAbiertosService";
import { estadosSolicitud, niveles, textoPlazas } from "./partidosTextos";

const estiloSelect = "w-full rounded-control border border-slate-400 bg-superficie p-2 text-sm";

export default function GestionPartidoAbierto({ reservaId }) {
  const campo = useId();
  const [mostrar, setMostrar] = useState(false);
  const [partido, setPartido] = useState(null);
  const [plazas, setPlazas] = useState(1);
  const [nivel, setNivel] = useState("CUALQUIERA");
  const [tarea, setTarea] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  async function ejecutar(nombre, operacion, resultado) {
    if (tarea) return;
    setTarea(nombre);
    setError("");
    setAviso("");
    try {
      const datos = await operacion();
      setPartido(datos);
      setPlazas(datos.plazas);
      setNivel(datos.nivel);
      setAviso(resultado);
    } catch (fallo) {
      setError(fallo.message || "No se pudo actualizar el partido.");
    } finally {
      setTarea("");
    }
  }

  function cargar() {
    return ejecutar("cargar", () => gestionarPartido(reservaId), "");
  }

  function configurar(publicado) {
    const datos = publicado ? { publicado, plazas, nivel } :
      { publicado, plazas: partido.plazas, nivel: partido.nivel };
    return ejecutar("configurar", () => configurarPartido(reservaId, datos),
      publicado ? "Partido publicado." : "Publicación pausada.");
  }

  return (
    <>
      <Button variant="secondary" onClick={() => { setMostrar(true); setPartido(null); cargar(); }}>Gestionar partido abierto</Button>
      {mostrar && <Modal title="Partido abierto" description="Publica las plazas que faltan para completar el partido. Si cambias el horario o la pista, se cierra la publicación y tendrás que publicarla de nuevo para recibir solicitudes."
        closeDisabled={Boolean(tarea)} onClose={() => setMostrar(false)}>
        {tarea === "cargar" && <p role="status">Cargando partido…</p>}
        {error && <div role="alert" className="mb-3 text-sm text-error">
          <p>{error}</p>
          <Button variant="ghost" disabled={Boolean(tarea)} onClick={cargar}>Actualizar datos</Button>
        </div>}
        {partido && <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge tone={partido.publicado ? "success" : undefined}>{partido.publicado ? "Publicado" : "Sin publicar"}</Badge>
            {partido.publicado && <span className="text-sm">{partido.plazasLibres ? textoPlazas(partido.plazasLibres) : "Completo"}</span>}
          </div>
          <form onSubmit={(evento) => { evento.preventDefault(); configurar(true); }}>
            <fieldset disabled={Boolean(tarea)} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${campo}-plazas`} className="mb-1 block text-sm font-semibold">Plazas que quieres cubrir</label>
                <select id={`${campo}-plazas`} className={estiloSelect} value={plazas} onChange={(e) => setPlazas(Number(e.target.value))}>
                  {[1, 2, 3].map((valor) => <option key={valor} value={valor}>{valor}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${campo}-nivel`} className="mb-1 block text-sm font-semibold">Nivel orientativo</label>
                <select id={`${campo}-nivel`} className={estiloSelect} value={nivel} onChange={(e) => setNivel(e.target.value)}>
                  {Object.entries(niveles).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
                </select>
              </div>
            </fieldset>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="submit" disabled={Boolean(tarea)}>{partido.publicado ? "Guardar cambios" : "Publicar partido"}</Button>
              {partido.publicado && <Button variant="secondary" disabled={Boolean(tarea)} onClick={() => configurar(false)}>Pausar publicación</Button>}
            </div>
          </form>
          <section className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="text-xl font-bold">Solicitudes</h3>
            {partido.solicitudes.length === 0 ? <p className="mt-1 text-sm text-secundario">Todavía no hay solicitudes.</p> :
              <ul className="mt-2 divide-y divide-slate-200">
                {partido.solicitudes.map((solicitud) => {
                  const estado = estadosSolicitud[solicitud.estado];
                  function decidir(aceptar) {
                    ejecutar(solicitud.id, () => decidirSolicitud(reservaId, solicitud.id, aceptar),
                      aceptar ? "Solicitud aceptada." : "Solicitud rechazada.");
                  }
                  return <li key={solicitud.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <p className="min-w-0 break-words text-sm font-semibold">{solicitud.nombre || "Jugador"}</p>
                    {solicitud.estado === "PENDIENTE" ? <div className="flex flex-wrap gap-1">
                      <Button disabled={Boolean(tarea) || partido.plazasLibres === 0} onClick={() => decidir(true)} aria-label={`Aceptar a ${solicitud.nombre}`}>Aceptar</Button>
                      <Button variant="ghost" disabled={Boolean(tarea)} onClick={() => decidir(false)} aria-label={`Rechazar a ${solicitud.nombre}`}>Rechazar</Button>
                    </div> : <Badge tone={estado.tono}>{estado.texto}</Badge>}
                  </li>;
                })}
              </ul>}
          </section>
        </>}
        {aviso && <p role="status" className="mt-4 text-sm text-secundario">{aviso}</p>}
      </Modal>}
    </>
  );
}
