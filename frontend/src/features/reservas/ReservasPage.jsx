import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { Toast } from "../../components/ui/Toast";
import { getUser } from "../../services/authService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import { eliminarReserva, listarEspera, listarReservasUsuario, quitarEspera } from "../../services/reservasService";
import { descargarCalendario } from "../../utils/calendario";
import { formatearFecha, intervalo } from "../../utils/dateUtils";
import CompartirPartido from "./CompartirPartido";
import GestionPartidoAbierto from "../partidos/GestionPartidoAbierto";

const estados = {
  ACTIVA: { texto: "Activa", tono: "success" },
  CONFIRMADA: { texto: "Confirmada", tono: "success" },
  CANCELADA: { texto: "Cancelada", tono: "error" },
  CANCELANDO: { texto: "Cancelación pendiente", tono: "warning" },
};

function cargarDetalle(cache, id, cargar) {
  if (!id) return Promise.resolve(null);
  if (!cache.has(id)) cache.set(id, cargar(id).catch(() => null));
  return cache.get(id);
}

async function obtenerReservas(idUsuario) {
  const reservas = await listarReservasUsuario(idUsuario);
  const pistas = new Map();
  const clubes = new Map();
  return Promise.all(reservas.map(async (reserva) => {
    const pista = await cargarDetalle(pistas, reserva.idPista, getPista);
    const club = await cargarDetalle(clubes, pista?.idClub, getClub);
    return { ...reserva, pista, club };
  }));
}

function TarjetaReserva({ reserva, cancelar, editable }) {
  const estado = estados[reserva.estadoReserva];
  return (
    <Card as="article" className="flex min-w-0 flex-col gap-3 border border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 break-words text-2xl font-bold">{reserva.club?.nombreClub || "Club no disponible"}</h3>
        <Badge tone={estado?.tono}>{estado?.texto || reserva.estadoReserva || "Estado sin informar"}</Badge>
      </div>
      <p className="break-words font-semibold">{reserva.pista?.nombrePista || "Pista no disponible"}</p>
      <p className="text-sm text-secundario">{formatearFecha(reserva.inicioReserva.slice(0, 10))}</p>
      <p className="text-sm font-semibold tabular-nums">{intervalo(reserva.inicioReserva, reserva.finReserva)}</p>
      {editable && <div className="flex flex-wrap gap-2">
        <Link to="/home" state={{ cambio: {
          idReserva: reserva.idReserva, idPista: reserva.idPista,
          inicioReserva: reserva.inicioReserva, finReserva: reserva.finReserva,
        } }} className="inline-flex min-h-11 items-center rounded-control border border-marca px-4 text-sm font-semibold hover:bg-fondo">
          Cambiar reserva
        </Link>
        <Button variant="ghost" onClick={() => descargarCalendario(reserva, reserva.pista, reserva.club)}>Añadir al calendario</Button>
        <CompartirPartido id={reserva.idReserva} />
        <GestionPartidoAbierto reservaId={reserva.idReserva} />
      </div>}
      {cancelar && (
        <Button
          variant="secondary"
          className="mt-2 self-start"
          onClick={(evento) => cancelar(reserva, evento.currentTarget)}
        >
          Cancelar reserva
        </Button>
      )}
    </Card>
  );
}

function Listado({ id, titulo, reservas, cancelar, soloPendientes = false }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="mb-4 text-3xl font-bold">{titulo}</h2>
      {reservas.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {reservas.map((reserva) => (
            <TarjetaReserva
              key={reserva.idReserva}
              reserva={reserva}
              editable={!soloPendientes && reserva.estadoReserva !== "CANCELADA" && reserva.estadoReserva !== "CANCELANDO"}
              cancelar={reserva.estadoReserva === "CANCELADA" || (soloPendientes && reserva.estadoReserva !== "CANCELANDO")
                ? undefined : cancelar}
            />
          ))}
        </div>
      ) : <p className="text-secundario">No tienes reservas {titulo.toLowerCase()}.</p>}
    </section>
  );
}

function EsperaUsuario() {
  const [avisos, setAvisos] = useState([]);
  const [error, setError] = useState("");
  const [quitando, setQuitando] = useState(null);

  useEffect(() => {
    let vigente = true;
    let enCurso = false;
    async function consultar() {
      if (enCurso) return;
      enCurso = true;
      try {
        const datos = await listarEspera();
        if (vigente && Array.isArray(datos)) {
          setAvisos(datos);
          setError("");
        }
      } catch {
        if (vigente) setError("No se pudieron actualizar los avisos.");
      } finally {
        enCurso = false;
      }
    }
    consultar();
    const intervaloConsulta = setInterval(consultar, 30000);
    return () => { vigente = false; clearInterval(intervaloConsulta); };
  }, []);

  async function quitar(id) {
    if (quitando) return;
    setQuitando(id);
    setError("");
    try {
      await quitarEspera(id);
      setAvisos((actuales) => actuales.filter((aviso) => aviso.id !== id));
    } catch (fallo) {
      setError(fallo.message || "No se pudo quitar el aviso.");
    } finally {
      setQuitando(null);
    }
  }

  const disponibles = avisos.filter((aviso) => aviso.disponible).length;
  return (
    <section aria-labelledby="titulo-espera" className="mt-8">
      <h2 id="titulo-espera" className="mb-3 text-3xl font-bold">Lista de espera</h2>
      <p role="status" className="text-sm font-semibold text-exito">{disponibles > 0 && `Franjas libres en tu lista: ${disponibles}.`}</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {!avisos.length && !error && <p className="text-sm text-secundario">Puedes guardar un aviso desde una pista con un horario ocupado.</p>}
      <ul className="mt-3 space-y-3">
        {avisos.map((aviso) => (
          <Card as="li" key={aviso.id} className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 p-4">
            <div className="space-y-1">
              <p className="font-semibold">{aviso.nombrePista}</p>
              <p className="text-sm text-secundario">{formatearFecha(aviso.inicio.slice(0, 10))} · {aviso.inicio.slice(11, 16)} · {aviso.bloques * 30} min</p>
              <Badge tone={aviso.disponible ? "success" : "neutral"}>{aviso.disponible ? "Franja libre" : aviso.notificadaEn ? "Se liberó y se volvió a ocupar" : "En espera"}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {aviso.disponible && <Link to="/pista" state={{ idPista: aviso.idPista, sugerencia: {
                fecha: aviso.inicio.slice(0, 10), hora: aviso.inicio.slice(11, 16), bloques: aviso.bloques,
              } }} className="inline-flex min-h-11 items-center rounded-control bg-lima px-4 text-sm font-semibold">Ver horario</Link>}
              <Button variant="ghost" loading={quitando === aviso.id} disabled={Boolean(quitando)} onClick={() => quitar(aviso.id)}>Quitar aviso</Button>
            </div>
          </Card>
        ))}
      </ul>
    </section>
  );
}

function ReservasUsuario({ idUsuario }) {
  const [reservas, setReservas] = useState([]);
  const [estado, setEstado] = useState("cargando");
  const [intento, setIntento] = useState(0);
  const [objetivo, setObjetivo] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  const [errorCancelacion, setErrorCancelacion] = useState("");
  const [aviso, setAviso] = useState(null);
  const titulo = useRef(null);
  const botonOrigen = useRef(null);

  useEffect(() => {
    let activo = true;
    obtenerReservas(idUsuario).then(
      (datos) => {
        if (!activo) return;
        setReservas(datos);
        setEstado("listo");
      },
      () => { if (activo) setEstado("error"); },
    );
    return () => { activo = false; };
  }, [idUsuario, intento]);

  function abrirCancelacion(reserva, boton) {
    botonOrigen.current = boton;
    setAviso(null);
    setErrorCancelacion("");
    setObjetivo(reserva);
  }

  function cerrarCancelacion() {
    if (!cancelando) setObjetivo(null);
  }

  useEffect(() => {
    if (aviso?.tone === "success" && !botonOrigen.current?.isConnected) titulo.current?.focus();
  }, [aviso]);

  async function confirmarCancelacion() {
    if (cancelando || !objetivo) return;
    setCancelando(true);
    setErrorCancelacion("");
    try {
      await eliminarReserva(objetivo.idReserva);
      setReservas((actuales) => actuales.map((reserva) => reserva.idReserva === objetivo.idReserva
        ? { ...reserva, estadoReserva: "CANCELADA" }
        : reserva));
      setObjetivo(null);
      setAviso({ tone: "success", message: "Reserva cancelada." });
    } catch (error) {
      setErrorCancelacion(error.message || "No se pudo cancelar la reserva. Inténtalo de nuevo.");
    } finally {
      setCancelando(false);
    }
  }

  const ahora = new Date();
  const esPasada = (reserva) => new Date(reserva.inicioReserva) < ahora;
  const porInicio = (a, b) => new Date(a.inicioReserva) - new Date(b.inicioReserva);
  const proximas = reservas.filter((reserva) => !esPasada(reserva)).sort(porInicio);
  const pasadas = reservas.filter(esPasada).sort((a, b) => porInicio(b, a));
  const faltanDetalles = reservas.some(({ pista, club }) => !pista || !club);

  function reintentar() {
    setEstado("cargando");
    setIntento((actual) => actual + 1);
  }

  return (
    <>
      <h1 ref={titulo} tabIndex={-1} className="mb-6 text-5xl font-bold">Mis reservas</h1>

      {estado === "cargando" && (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">Cargando reservas…</span>
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      )}
      {estado === "error" && (
        <Card className="space-y-3 p-5">
          <p role="alert" className="font-semibold text-error">No se pudieron cargar tus reservas.</p>
          <Button variant="secondary" onClick={reintentar}>Reintentar</Button>
        </Card>
      )}
      {estado === "listo" && !reservas.length && (
        <EmptyState title="Todavía no tienes reservas" action={<ExplorarClubes />} />
      )}
      {estado === "listo" && reservas.length > 0 && (
        <>
          {faltanDetalles && (
            <Card className="flex flex-wrap items-center gap-3 p-4">
              <p className="text-sm text-secundario">Algunos datos de los clubes o pistas no están disponibles.</p>
              <Button variant="secondary" onClick={reintentar}>Actualizar datos</Button>
            </Card>
          )}
          <Listado id="proximas" titulo="Próximas" reservas={proximas} cancelar={abrirCancelacion} />
          <Listado id="pasadas" titulo="Pasadas" reservas={pasadas} cancelar={abrirCancelacion} soloPendientes />
        </>
      )}
      {objetivo && (
        <Modal
          title="¿Cancelar la reserva?"
          description="Se liberará este horario para que otra persona pueda reservarlo."
          onClose={cerrarCancelacion}
          closeDisabled={cancelando}
        >
          <p className="break-words font-semibold">{objetivo.pista?.nombrePista || "Pista reservada"}</p>
          <p className="mt-1 text-sm text-secundario">
            {formatearFecha(objetivo.inicioReserva.slice(0, 10))} · {intervalo(objetivo.inicioReserva, objetivo.finReserva)}
          </p>
          {errorCancelacion && <p role="alert" className="mt-4 text-sm text-error">{errorCancelacion}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={cancelando} onClick={cerrarCancelacion}>Mantener reserva</Button>
            <Button variant="danger" loading={cancelando} onClick={confirmarCancelacion}>
              {cancelando ? "Cancelando…" : "Confirmar cancelación"}
            </Button>
          </div>
        </Modal>
      )}
      <EsperaUsuario />
      <Toast {...aviso} onClose={() => setAviso(null)} />
    </>
  );
}

function ExplorarClubes() {
  return <Link to="/home" className="inline-flex min-h-11 items-center rounded-control bg-lima px-4 text-sm font-semibold text-marca hover:bg-lima-hover">Explorar clubes</Link>;
}

export default function ReservasPage() {
  const idUsuario = getUser()?.idUsuario;
  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 lg:px-8">
      {idUsuario ? <ReservasUsuario key={idUsuario} idUsuario={idUsuario} /> : (
        <>
          <h1 className="mb-6 text-5xl font-bold">Mis reservas</h1>
          <EmptyState title="Inicia sesión para ver tus reservas" description="Puedes acceder desde el menú principal." action={<ExplorarClubes />} />
        </>
      )}
    </div>
  );
}
