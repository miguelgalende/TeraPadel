import { useEffect, useState } from "react";
import { api } from "../../api/api";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { fechaLocal, formatearFecha, intervalo } from "../../utils/dateUtils";

const estilos = {
  LIBRE: "border-green-200 bg-green-50 text-exito",
  RESERVADA: "border-amber-200 bg-amber-50 text-aviso",
  BLOQUEADA: "border-red-200 bg-red-50 text-error",
};
const titulo = { LIBRE: "Libre", RESERVADA: "Reservada", BLOQUEADA: "Bloqueada" };
const fechaCorta = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" });

function lunes(fecha) {
  const dia = new Date(fecha + "T12:00:00");
  dia.setDate(dia.getDate() - ((dia.getDay() + 6) % 7));
  return fechaLocal(dia);
}

function rejilla(pista) {
  const dias = pista.dias.map((dia) => ({ ...dia, horas: new Map(dia.franjas.map((franja) => [franja.hora, franja])) }));
  const horas = [...new Set(pista.dias.flatMap((dia) => dia.franjas.map((franja) => franja.hora)))].sort();
  return { dias, horas };
}

export default function CalendarioAdmin({ clubes }) {
  const [idClub, setIdClub] = useState(clubes[0]?.idClub ?? "");
  const [fecha, setFecha] = useState(fechaLocal());
  const [dias, setDias] = useState(7);
  const [idPista, setIdPista] = useState("");
  const [respuesta, setRespuesta] = useState(null);
  const [recarga, setRecarga] = useState(0);
  const [detalle, setDetalle] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const desde = dias === 7 && fecha ? lunes(fecha) : fecha;
  const consulta = idClub && desde ? "/admin/clubes-gestionados/" + encodeURIComponent(idClub) + "/calendario?" + new URLSearchParams({ desde, dias }) : "";
  useEffect(() => {
    if (!consulta) return;
    let vigente = true;
    api(consulta).then(
      (datos) => { if (vigente) setRespuesta({ consulta, recarga, datos }); },
      () => { if (vigente) setRespuesta({ consulta, recarga, error: true }); },
    );
    return () => { vigente = false; };
  }, [consulta, recarga]);

  const actual = respuesta?.consulta === consulta && respuesta.recarga === recarga ? respuesta : null;
  const pista = actual?.datos?.find((elemento) => elemento.id === idPista) || actual?.datos?.[0];
  const tabla = pista && rejilla(pista);
  const bloqueoPermitido = detalle && detalle.estado !== "RESERVADA" && new Date(detalle.inicio) > new Date();

  function abrir(franja, dia) {
    setError("");
    setAviso("");
    setDetalle({ ...franja, fecha: dia, pista: pista.nombre, idPista: pista.id });
  }

  async function guardarBloqueo() {
    if (!bloqueoPermitido || guardando) return;
    setGuardando(true);
    setError("");
    const bloquear = detalle.estado === "LIBRE";
    try {
      await api("/admin/clubes-gestionados/" + encodeURIComponent(idClub) + "/bloqueos", {
        method: "PUT",
        body: JSON.stringify({ idPista: detalle.idPista, fecha: detalle.fecha, hora: detalle.hora, bloquear }),
      });
      setDetalle(null);
      setAviso(bloquear ? "Franja bloqueada." : "Bloqueo retirado.");
      setRecarga((valor) => valor + 1);
    } catch (fallo) {
      setError(fallo.message || "No se pudo modificar la franja.");
    } finally {
      setGuardando(false);
    }
  }

  if (!clubes.length) return <EmptyState title="Todavía no hay clubes para consultar" />;

  return (
    <section aria-labelledby="titulo-calendario" className="space-y-4">
      <h2 id="titulo-calendario" className="text-3xl font-bold">Calendario de ocupación</h2>
      <Card className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm font-semibold">Club
          <select value={idClub} onChange={(evento) => { setIdClub(evento.target.value); setIdPista(""); }} className="mt-1 block min-h-11 w-full rounded-control border border-borde px-2">
            {clubes.map((club) => <option key={club.idClub} value={club.idClub}>{club.nombreClub}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Pista
          <select value={pista?.id || ""} disabled={!pista} onChange={(evento) => setIdPista(evento.target.value)} className="mt-1 block min-h-11 w-full rounded-control border border-borde px-2">
            {actual?.datos?.map((elemento) => <option key={elemento.id} value={elemento.id}>{elemento.nombre}</option>)}
          </select>
        </label>
        <Input label="Fecha" type="date" min="1900-01-01" max="2200-12-31" value={fecha} onChange={(evento) => setFecha(evento.target.value)} />
        <label className="block text-sm font-semibold">Vista
          <select value={dias} onChange={(evento) => setDias(Number(evento.target.value))} className="mt-1 block min-h-11 w-full rounded-control border border-borde px-2">
            <option value={7}>Semana</option><option value={1}>Día</option>
          </select>
        </label>
      </Card>
      {aviso && <p role="status" className="text-sm font-semibold text-exito">{aviso}</p>}
      {!fecha ? <p className="text-secundario">Selecciona una fecha.</p> : !actual ? <p role="status">Cargando calendario…</p> : actual.error ? (
        <div className="space-y-2"><p role="alert" className="text-error">No se pudo cargar el calendario.</p>
          <Button variant="secondary" onClick={() => setRecarga((valor) => valor + 1)}>Reintentar</Button>
        </div>
      ) : !tabla?.horas.length ? <EmptyState title={pista ? "Este periodo no tiene franjas" : "El club todavía no tiene pistas"} /> : (
        <Card className="p-3">
          <div role="region" tabIndex={0} aria-label="Cuadrícula desplazable del calendario" className="overflow-x-auto rounded-control">
            <table className={`w-full text-left text-sm ${dias === 7 ? "min-w-[48rem]" : ""}`}>
              <caption className="sr-only">{pista.nombre}: ocupación desde {formatearFecha(desde)}</caption>
              <thead className="bg-fondo">
                <tr><th scope="col" className="p-2">Hora</th>
                  {tabla.dias.map((dia) => <th key={dia.fecha} scope="col" className="whitespace-nowrap p-2 capitalize">{fechaCorta.format(new Date(dia.fecha + "T12:00:00"))}</th>)}
                </tr>
              </thead>
              <tbody>
                {tabla.horas.map((hora) => <tr key={hora} className="border-t border-slate-200">
                  <th scope="row" className="p-2 font-semibold">{hora}</th>
                  {tabla.dias.map((dia) => {
                    const franja = dia.horas.get(hora);
                    return <td key={dia.fecha} className="p-1">
                      {franja ? <button type="button" onClick={() => abrir(franja, dia.fecha)} aria-label={`${titulo[franja.estado]} · ${formatearFecha(dia.fecha)} · ${hora}`}
                        className={`min-h-11 w-full rounded-control border px-2 text-xs font-semibold hover:underline ${estilos[franja.estado]}`}>{titulo[franja.estado]}</button>
                        : <span className="p-2 text-secundario">—</span>}
                    </td>;
                  })}
                </tr>)}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {detalle && (
        <Modal title={titulo[detalle.estado]} description={detalle.pista} closeDisabled={guardando} onClose={() => setDetalle(null)}>
          <p className="font-semibold">{formatearFecha(detalle.fecha)} · {intervalo(detalle.inicio, detalle.fin)}</p>
          {detalle.reserva && <p className="mt-2 break-words text-sm text-secundario">Reserva {detalle.reserva}</p>}
          {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
          {bloqueoPermitido && <Button variant={detalle.estado === "LIBRE" ? "danger" : "secondary"} loading={guardando} className="mt-4" onClick={guardarBloqueo}>
            {detalle.estado === "LIBRE" ? "Bloquear franja" : "Quitar bloqueo"}
          </Button>}
        </Modal>
      )}
    </section>
  );
}
