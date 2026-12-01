import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { HourButton } from "../../components/ui/HourButton";
import { ImagenConFallback } from "../../components/ui/ImagenConFallback";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { Toast } from "../../components/ui/Toast";
import { getUser } from "../../services/authService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import { actualizarReserva, apuntarEspera, crearReserva } from "../../services/reservasService";
import { descargarCalendario } from "../../utils/calendario";
import CompartirPartido from "../reservas/CompartirPartido";
import { fechaLocal, finDelBloque, formatearFecha, intervalo } from "../../utils/dateUtils";

function Horarios({ horario, ocupadas, seleccion, pasada, seleccionar, guardando }) {
  return (
    <fieldset className="mt-5 min-w-0">
      <legend className="mb-2 text-base font-semibold">Horarios de la pista</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
        {horario.map((hora) => (
          <HourButton
            key={hora}
            time={hora}
            busy={ocupadas.includes(hora)}
            past={pasada(hora)}
            selected={seleccion.includes(hora)}
            disabled={guardando}
            onClick={seleccionar}
          />
        ))}
      </div>
    </fieldset>
  );
}

function NormasReserva() {
  return (
    <Card as="section" aria-labelledby="titulo-normas" className="border border-slate-200 border-l-4 border-l-marca bg-fondo p-4 sm:p-5">
      <h2 id="titulo-normas" className="text-2xl font-bold">Normas de reserva</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-secundario marker:text-marca">
        <li><strong className="text-marca">Una reserva por pista y franja horaria.</strong> Puedes elegir los bloques marcados como libres.</li>
        <li><strong className="text-marca">Hasta 3 bloques consecutivos.</strong> Cada bloque dura 30 minutos y puedes reservar hasta 90 minutos seguidos.</li>
        <li>Inicia sesión para confirmar. Puedes consultar o cancelar tus próximas reservas en <Link to="/reservas" className="font-semibold text-marca underline underline-offset-4">Mis reservas</Link>.</li>
      </ul>
    </Card>
  );
}

function horarioParaDia(pista, fecha) {
  const dia = fecha ? new Date(fecha + "T12:00:00").getDay() || 7 : null;
  return [...(pista.horarioSemanal?.[dia] ?? pista.horario ?? [])].sort();
}

function bloquesIniciales(pista, sugerencia) {
  if (!sugerencia?.hora || !sugerencia.fecha || ![1, 2, 3].includes(sugerencia.bloques)) return [];
  const primerBloque = new Date(sugerencia.fecha + "T" + sugerencia.hora + ":00Z");
  if (!Number.isFinite(primerBloque.getTime())) return [];
  const bloques = Array.from({ length: sugerencia.bloques }, (_, indice) =>
    new Date(primerBloque.getTime() + indice * 30 * 60000).toISOString().slice(11, 16));
  const ocupadas = pista.ocupadasPorDia?.[sugerencia.fecha] ?? [];
  const bloqueadas = pista.bloqueosPorDia?.[sugerencia.fecha] ?? [];
  const horario = horarioParaDia(pista, sugerencia.fecha);
  return bloques.every((hora) => horario.includes(hora) && !ocupadas.includes(hora) && !bloqueadas.includes(hora)
    && new Date(sugerencia.fecha + "T" + hora + ":00") > new Date()) ? bloques : [];
}

function EsperaPista({ fecha, idPista, horas, avisar }) {
  const [cargando, setCargando] = useState(false);
  if (!horas.length) return null;

  async function apuntar(evento) {
    evento.preventDefault();
    if (!getUser()) {
      avisar({ tone: "warning", message: "Inicia sesión para apuntarte a la lista de espera." });
      return;
    }
    const datos = new FormData(evento.currentTarget);
    setCargando(true);
    try {
      await apuntarEspera({ idPista, inicio: fecha + "T" + datos.get("hora") + ":00", bloques: Number(datos.get("bloques")) });
      avisar({ tone: "success", message: "Franja guardada. Consulta el aviso en Mis reservas si se libera." });
    } catch (error) {
      avisar({ tone: "error", message: error.message || "No se pudo guardar el aviso." });
    } finally {
      setCargando(false);
    }
  }

  return (
    <details className="mt-5 rounded-control border border-slate-200 p-3">
      <summary className="cursor-pointer font-semibold">Avisarme si se libera una franja</summary>
      <form onSubmit={apuntar} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">Hora ocupada
          <select name="hora" className="mt-1 block min-h-11 rounded-control border border-borde bg-superficie px-3">
            {horas.map((hora) => <option key={hora}>{hora}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Duración
          <select name="bloques" className="mt-1 block min-h-11 rounded-control border border-borde bg-superficie px-3">
            <option value="1">30 minutos</option><option value="2">60 minutos</option><option value="3">90 minutos</option>
          </select>
        </label>
        <Button type="submit" variant="secondary" loading={cargando}>Guardar aviso</Button>
      </form>
    </details>
  );
}

function ReservaPista({ pista, setPista, cambio, sugerencia }) {
  const [fecha, setFecha] = useState(sugerencia?.fecha || "");
  const [seleccion, setSeleccion] = useState(() => bloquesIniciales(pista, sugerencia));
  const [guardada, setGuardada] = useState(null);
  const cambioCompleto = Boolean(cambio && guardada);
  const [club, setClub] = useState(null);
  const [intentoClub, setIntentoClub] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const intento = useRef(null);
  const enCurso = useRef(false);
  const idClub = pista.idClub;
  const horario = horarioParaDia(pista, fecha);
  const mismoDia = cambio?.idPista === pista.idPista && cambio.inicioReserva?.slice(0, 10) === fecha;
  const todasOcupadas = pista.ocupadasPorDia?.[fecha] ?? [];
  const ocupadas = mismoDia ? todasOcupadas.filter((hora) => {
    const bloque = fecha + "T" + hora + ":00";
    return bloque < cambio.inicioReserva || bloque >= cambio.finReserva;
  }) : todasOcupadas;
  const bloqueadas = pista.bloqueosPorDia?.[fecha] ?? [];
  const hoy = fechaLocal();
  const inicio = seleccion.length ? fecha + "T" + seleccion[0] + ":00" : "";
  const fin = inicio ? finDelBloque(fecha, seleccion.at(-1)) : "";

  useEffect(() => {
    if (!idClub) return;
    let activo = true;
    getClub(idClub).then(
      (datos) => { if (activo) setClub(datos || false); },
      () => { if (activo) setClub(false); },
    );
    return () => { activo = false; };
  }, [idClub, intentoClub]);

  function horaPasada(hora) {
    return new Date(fecha + "T" + hora + ":00") <= new Date();
  }

  function seleccionar(hora) {
    setAviso(null);
    if (seleccion.includes(hora)) {
      intento.current = null;
      setSeleccion([]);
      return;
    }

    const esConsecutiva = !seleccion.length ||
      finDelBloque(fecha, hora) === inicio ||
      fin === fecha + "T" + hora + ":00";
    if (!esConsecutiva) {
      setAviso({ tone: "warning", message: "Solo puedes seleccionar horas consecutivas." });
      return;
    }
    if (seleccion.length >= 3) {
      setAviso({ tone: "warning", message: "Puedes reservar hasta 3 bloques de 30 minutos." });
      return;
    }

    intento.current = null;
    setSeleccion([...seleccion, hora].sort((a, b) => horario.indexOf(a) - horario.indexOf(b)));
  }

  async function confirmar() {
    if (enCurso.current || cambioCompleto || !inicio) return;
    const usuario = getUser();
    if (!usuario) {
      setAviso({ tone: "warning", message: "Inicia sesión desde el menú para confirmar la reserva." });
      return;
    }
    const datos = {
      idPista: pista.idPista,
      idUsuario: usuario.idUsuario,
      inicioReserva: inicio,
      finReserva: fin,
      estadoReserva: "ACTIVA",
    };
    const firma = JSON.stringify(datos);
    const reintento = !cambio && intento.current?.firma === firma;
    if (!reintento && seleccion.some(horaPasada)) {
      setSeleccion([]);
      setAviso({ tone: "warning", message: "La hora seleccionada ya ha pasado. Elige otro horario." });
      return;
    }

    enCurso.current = true;
    setGuardando(true);
    setAviso(null);
    try {
      if (!cambio && !reintento) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        intento.current = { firma, clave: Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("") };
      }
      const resultado = cambio
        ? await actualizarReserva({ ...datos, idReserva: cambio.idReserva, estadoReserva: null })
        : await crearReserva(datos, intento.current.clave);
      intento.current = null;
      setSeleccion([]);
      if (["CANCELADA", "CANCELANDO"].includes(resultado?.estadoReserva)) {
        setGuardada(null);
        setAviso({ tone: "warning", message: "La reserva original está cancelada o en proceso de cancelación." });
        return;
      }
      setGuardada({ ...datos, ...resultado });
      if (!resultado?.inicioReserva || (resultado.inicioReserva === inicio && resultado.finReserva === fin
          && resultado.idPista === pista.idPista)) {
        setPista((actual) => ({
          ...actual,
          ocupadasPorDia: {
            ...actual.ocupadasPorDia,
            [fecha]: [...new Set([...ocupadas, ...seleccion])],
          },
        }));
      }
      setAviso({ tone: "success", message: cambio ? "Reserva modificada. Puedes consultarla en Mis reservas." : "Reserva confirmada. Puedes consultarla en Mis reservas." });
    } catch (error) {
      if (error.status === 409) {
        intento.current = null;
        try {
          const actualizada = await getPista(pista.idPista);
          if (actualizada) setPista(actualizada);
          setSeleccion([]);
          setAviso({ tone: "warning", message: "Ese horario ya no está disponible. Elige otra franja." });
        } catch {
          setSeleccion([]);
          setAviso({ tone: "error", message: "El horario cambió. Vuelve a abrir la pista para consultar la disponibilidad." });
        }
      } else {
        setAviso({ tone: "error", message: error.message || "No se pudo crear la reserva." });
      }
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <>
      <header className="my-6 grid overflow-hidden rounded-panel bg-marca text-white md:grid-cols-2">
        <div className="self-center p-6 sm:p-8">
          {club && <p className="mb-2 text-sm font-semibold text-lima">{club.nombreClub}</p>}
          <h1 className="break-words text-5xl font-bold">{pista.nombrePista}</h1>
          {club?.direccionClub && <p className="mt-2 break-words text-slate-200">{club.direccionClub}</p>}
        </div>
        <ImagenConFallback src={pista.imagenPista} nombre={pista.nombrePista} className="aspect-[2/1] min-h-36 w-full" />
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]">
        <Card as="section" aria-labelledby="titulo-horario" className="p-4 sm:p-6">
          <h2 id="titulo-horario" className="mb-4 text-3xl font-bold">Elige fecha y hora</h2>
          {cambio && <p className="mb-4 rounded-control bg-lima p-3 text-sm">
            Estás cambiando una reserva. Tu horario actual se conserva hasta que confirmes el cambio.
          </p>}
          <div className="max-w-xs">
            <Input
              label="Fecha"
              type="date"
              min={hoy}
              value={fecha}
              disabled={guardando || cambioCompleto}
              onChange={(evento) => {
                intento.current = null;
                setFecha(evento.target.value);
                setSeleccion([]);
                setGuardada(null);
                setAviso(null);
              }}
            />
          </div>
          {!fecha && <p className="mt-5 text-secundario">Selecciona una fecha para ver los horarios.</p>}
          {fecha && !horario.length && <p className="mt-5 text-secundario">Esta pista todavía no tiene horarios configurados.</p>}
          {fecha && horario.length > 0 && (
            <Horarios horario={horario} ocupadas={[...ocupadas, ...bloqueadas]} seleccion={seleccion} pasada={horaPasada} seleccionar={seleccionar} guardando={guardando || cambioCompleto} />
          )}
          <EsperaPista key={fecha} fecha={fecha} idPista={pista.idPista}
            horas={fecha ? ocupadas.filter((hora) => horario.includes(hora) && !bloqueadas.includes(hora) && !horaPasada(hora)) : []}
            avisar={setAviso} />
        </Card>

        <div className="grid gap-4 lg:sticky lg:top-20">
          <NormasReserva />
          <Card as="section" aria-labelledby="titulo-resumen" className="border border-slate-200 p-4 sm:p-6">
            <h2 id="titulo-resumen" className="text-3xl font-bold">Tu reserva</h2>
            <dl className="my-5 grid gap-3 text-sm">
              <div><dt className="font-semibold">Club</dt><dd className="break-words text-secundario">
                {club?.nombreClub || (idClub && club === null ? "Cargando club…" : "Club no disponible")}
              </dd></div>
              <div><dt className="font-semibold">Pista</dt><dd className="break-words text-secundario">{pista.nombrePista}</dd></div>
              <div><dt className="font-semibold">Fecha</dt><dd className="text-secundario">{fecha ? formatearFecha(fecha) : "Por elegir"}</dd></div>
              <div><dt className="font-semibold">Horario</dt><dd className="text-secundario">{inicio ? intervalo(inicio, fin) : "Por elegir"}</dd></div>
            </dl>
            {club === false && <Button variant="ghost" className="mb-2" onClick={() => {
              setClub(null);
              setIntentoClub((actual) => actual + 1);
            }}>Reintentar datos del club</Button>}
            <Button className="w-full" loading={guardando} disabled={!inicio || cambioCompleto} onClick={confirmar}>
              {guardando ? "Confirmando…" : cambio ? "Confirmar cambio" : "Confirmar reserva"}
            </Button>
            {inicio && <Button variant="ghost" className="mt-2 w-full" disabled={guardando} onClick={() => {
              intento.current = null;
              setSeleccion([]);
              setAviso(null);
            }}>Limpiar selección</Button>}
            {aviso?.tone === "success" && <Link to="/reservas" className="mt-3 inline-flex min-h-11 items-center font-semibold underline">Ir a Mis reservas</Link>}
            {guardada && <Button variant="secondary" className="mt-2 w-full" onClick={() => descargarCalendario(guardada, pista, club)}>Añadir al calendario</Button>}
            {guardada?.idReserva && <CompartirPartido id={guardada.idReserva} />}
          </Card>
        </div>
      </div>
      <Toast {...aviso} onClose={() => setAviso(null)} />
    </>
  );
}

function FichaPista({ inicial, idPista, cambio, sugerencia }) {
  const [pista, setPista] = useState(inicial);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (inicial || !idPista) return;
    let activo = true;
    getPista(idPista).then(
      (datos) => { if (activo) datos ? setPista(datos) : setError(true); },
      () => { if (activo) setError(true); },
    );
    return () => { activo = false; };
  }, [inicial, idPista, intento]);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 lg:px-8">
      <Link to="/home" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Volver a clubes</Link>
      {!pista && <h1 className="my-4 text-5xl font-bold">Reserva de pista</h1>}
      {pista ? <ReservaPista pista={pista} setPista={setPista} cambio={cambio} sugerencia={sugerencia} /> : error ? (
        <EmptyState title="No se pudo cargar la pista" action={<Button onClick={() => {
          setError(false);
          setIntento((actual) => actual + 1);
        }}>Reintentar</Button>} />
      ) : idPista ? (
        <div role="status" className="mt-5 space-y-4">
          <span className="sr-only">Cargando pista…</span>
          <Skeleton className="h-44" />
          <Skeleton className="h-32" />
        </div>
      ) : <EmptyState title="Elige una pista" description="Explora los clubes para elegir la pista que quieres reservar." />}
    </div>
  );
}

export default function PistaPage() {
  const { key, state } = useLocation();
  return <FichaPista key={key} inicial={state?.pista} idPista={state?.idPista} cambio={state?.cambio} sugerencia={state?.sugerencia} />;
}
