import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ClubCard } from "../../components/ui/ClubCard";
import { EmptyState } from "../../components/ui/EmptyState";
import { FotoPortada } from "../../components/ui/FotoPortada";
import { ImagenConFallback } from "../../components/ui/ImagenConFallback";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { listarClubs } from "../../services/clubesService";
import { buscarDisponibilidad, getPista, listarPistasDeClub } from "../../services/pistasService";
import { fechaLocal } from "../../utils/dateUtils";

const clubesPorGrupo = 6;

function normalizar(texto = "") {
  return (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

function ClubesCargando() {
  return (
    <div role="status">
      <span className="sr-only">Cargando clubes…</span>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((numero) => (
          <Card key={numero} className="overflow-hidden border border-slate-200">
            <Skeleton className="aspect-[16/10] rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-11" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function PistasClub({ pistas, reintentar, reserva, reservar, horas }) {
  if (!pistas) {
    return <p role="status" className="rounded-control bg-fondo p-3 text-sm text-secundario">Cargando pistas…</p>;
  }

  if (pistas.error) {
    return (
      <div className="space-y-2 rounded-control bg-fondo p-3">
        <p role="alert" className="text-sm text-error">No se pudieron cargar las pistas.</p>
        <Button variant="secondary" onClick={reintentar}>Reintentar pistas</Button>
      </div>
    );
  }

  if (!pistas.datos.length) {
    return <p className="rounded-control bg-fondo p-3 text-sm text-secundario">Este club todavía no tiene pistas.</p>;
  }

  return (
    <div className="space-y-3 rounded-tarjeta border border-slate-200 bg-fondo p-2.5">
      <h4 className="border-l-4 border-lima pl-2 text-sm font-semibold">Pistas del club</h4>
      <ul className="space-y-2">
        {pistas.datos.map((pista) => {
          const id = pista.idPista || pista._id;
          const cargando = reserva.id === id;
          return (
            <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-control border border-slate-200 bg-superficie p-1.5 transition-colors duration-180 focus-within:border-marca/50 hover:border-marca/50 motion-reduce:transition-none">
              <ImagenConFallback src={pista.imagenPista} nombre={pista.nombrePista} className="aspect-square w-11 shrink-0 rounded-control" />
              <p className="min-w-0 flex-1 break-words text-sm font-semibold">
                {pista.nombrePista}
                {horas?.get(id) && <span className="block font-normal text-secundario">Libre a las {horas.get(id)}</span>}
              </p>
              <Button
                className="px-2.5"
                aria-label={`Reservar ${pista.nombrePista}`}
                loading={cargando}
                disabled={Boolean(reserva.id)}
                onClick={() => reservar(id)}
              >
                {cargando ? "Abriendo…" : "Reservar"}
              </Button>
            </li>
          );
        })}
      </ul>
      {reserva.error && <p role="alert" className="text-sm text-error">{reserva.error}</p>}
    </div>
  );
}

export default function HomePage() {
  const [catalogo, setCatalogo] = useState({ estado: "cargando", clubes: [] });
  const [intento, setIntento] = useState(0);
  const [nombre, setNombre] = useState("");
  const [zona, setZona] = useState("");
  const [limite, setLimite] = useState(clubesPorGrupo);
  const [pistasPorClub, setPistasPorClub] = useState({});
  const [clubAbierto, setClubAbierto] = useState(null);
  const [reserva, setReserva] = useState({});
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [favoritos, setFavoritos] = useState(() => {
    try {
      const guardados = JSON.parse(localStorage.getItem("terapadel-favoritos") || "[]");
      return new Set(Array.isArray(guardados) ? guardados : []);
    } catch {
      return new Set();
    }
  });
  const [disponibilidad, setDisponibilidad] = useState(null);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [cerrados, setCerrados] = useState(new Set());
  const [buscandoHoras, setBuscandoHoras] = useState(false);
  const [errorHoras, setErrorHoras] = useState("");
  const consultas = useRef(new Set());
  const consultaReserva = useRef(null);
  const buscar = useRef(null);
  const navigate = useNavigate();
  const cambio = useLocation().state?.cambio;

  useEffect(() => {
    let activa = true;
    listarClubs().then(
      (clubes) => { if (activa) setCatalogo({ estado: "listo", clubes }); },
      () => { if (activa) setCatalogo({ estado: "error", clubes: [] }); },
    );
    return () => { activa = false; };
  }, [intento]);

  useEffect(() => () => {
    consultaReserva.current = null;
  }, []);

  const resultados = useMemo(() => {
    const nombreBuscado = normalizar(nombre);
    const zonaBuscada = normalizar(zona);
    return catalogo.clubes.filter((club) =>
      normalizar(club.nombreClub).includes(nombreBuscado) &&
      normalizar(club.direccionClub).includes(zonaBuscada) &&
      (!soloFavoritos || favoritos.has(club.idClub)) &&
      (!disponibilidad || disponibilidad.clubes.has(club.idClub)),
    );
  }, [catalogo.clubes, nombre, zona, soloFavoritos, favoritos, disponibilidad]);

  const visibles = useMemo(() => resultados.slice(0, limite), [resultados, limite]);

  const cargarPistas = useCallback(async (idClub, reintentar = false) => {
    if (consultas.current.has(idClub) && !reintentar) return;
    consultas.current.add(idClub);
    setPistasPorClub((actual) => ({ ...actual, [idClub]: null }));

    try {
      const datos = await listarPistasDeClub(idClub);
      if (!Array.isArray(datos)) throw new Error("No se recibió el listado de pistas.");
      setPistasPorClub((actual) => ({ ...actual, [idClub]: { datos } }));
    } catch {
      setPistasPorClub((actual) => ({ ...actual, [idClub]: { error: true } }));
    }
  }, []);

  useEffect(() => {
    visibles.forEach(({ idClub }) => cargarPistas(idClub));
  }, [visibles, cargarPistas]);

  function actualizarFiltros(nuevoNombre, nuevaZona) {
    setNombre(nuevoNombre);
    setZona(nuevaZona);
    setLimite(clubesPorGrupo);
    setClubAbierto(null);
  }

  function limpiarFiltros() {
    actualizarFiltros("", "");
    setDisponibilidad(null);
    setSoloFavoritos(false);
    buscar.current?.focus();
  }

  function marcarFavorito(id) {
    const siguientes = new Set(favoritos);
    if (siguientes.has(id)) siguientes.delete(id);
    else siguientes.add(id);
    setFavoritos(siguientes);
    try {
      localStorage.setItem("terapadel-favoritos", JSON.stringify([...siguientes]));
    } catch {
      // El favorito sigue disponible mientras se mantenga abierta esta página.
    }
  }

  async function buscarHoras(evento) {
    evento.preventDefault();
    if (buscandoHoras) return;
    const filtros = Object.fromEntries(new FormData(evento.currentTarget));
    setBuscandoHoras(true);
    setErrorHoras("");
    try {
      const datos = await buscarDisponibilidad(filtros);
      setDisponibilidad({
        fecha: filtros.fecha, bloques: Number(filtros.bloques),
        horas: new Map(datos.map(({ idPista, hora }) => [idPista, hora])),
        clubes: new Set(datos.map(({ idClub }) => idClub)),
      });
      setCerrados(new Set());
      setLimite(clubesPorGrupo);
    } catch (error) {
      setErrorHoras(error.message || "No se pudo consultar la disponibilidad.");
    } finally {
      setBuscandoHoras(false);
    }
  }

  async function reservar(id, club) {
    if (consultaReserva.current) return;
    consultaReserva.current = id;
    setReserva({ id, club });

    try {
      const pista = await getPista(id);
      if (!pista) throw new Error("La pista no está disponible.");
      if (consultaReserva.current !== id) return;

      consultaReserva.current = null;
      setReserva({});
      navigate("/pista", { state: {
        pista, cambio,
        sugerencia: disponibilidad && {
          fecha: disponibilidad.fecha, hora: disponibilidad.horas.get(id), bloques: disponibilidad.bloques,
        },
      } });
    } catch (error) {
      if (consultaReserva.current !== id) return;
      consultaReserva.current = null;
      setReserva({ club, error: error.message || "No se pudo abrir la pista. Inténtalo de nuevo." });
    }
  }

  const hayFiltros = Boolean(normalizar(nombre) || normalizar(zona) || disponibilidad || soloFavoritos);

  return (
    <div className="pt-16">
      <section aria-labelledby="titulo-home" className="bg-marca text-white">
        <div className="mx-auto grid max-w-7xl items-stretch px-4 pb-12 pt-10 sm:px-6 md:grid-cols-[1fr_1.1fr] md:pb-16 md:pt-12 lg:px-8">
          <div className="flex min-w-0 flex-col justify-center py-2 md:py-6 md:pr-8 lg:pr-14">
            <h1 id="titulo-home" className="font-display text-5xl font-bold leading-[0.95] sm:text-6xl lg:text-7xl">
              Tu próxima pista<br className="hidden sm:block" /> de pádel
            </h1>
            <p className="mt-5 max-w-sm text-base leading-relaxed text-slate-200">
              Encuentra un club, elige una pista y reserva el horario que mejor te venga.
            </p>
            <Button className="mt-6 self-start" onClick={() => buscar.current?.focus()}>
              Buscar pista
            </Button>
          </div>
          <div className="relative mt-7 min-h-44 overflow-hidden rounded-panel bg-marca md:mt-0 md:min-h-72">
            <FotoPortada className="absolute inset-0 h-full w-full object-cover object-center" />
          </div>
        </div>
      </section>

      <div className="relative mx-auto -mt-7 max-w-7xl px-4 pb-14 sm:px-6 md:-mt-9 lg:px-8">
        {cambio && <p className="mb-4 rounded-control bg-lima p-3 font-semibold">Elige el nuevo horario de tu reserva. <Link to="/reservas" className="underline">Volver a Mis reservas</Link></p>}
        <Card as="section" aria-label="Filtros de clubes" className="grid items-end gap-3 border border-slate-200 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1fr_1fr_auto]">
          <Input
            id="buscar-club"
            inputRef={buscar}
            label="Nombre del club"
            placeholder="Ej. Club Central"
            type="search"
            value={nombre}
            onChange={(evento) => actualizarFiltros(evento.target.value, zona)}
          />
          <Input
            label="Zona"
            placeholder="Calle, localidad o código postal"
            type="search"
            value={zona}
            onChange={(evento) => actualizarFiltros(nombre, evento.target.value)}
          />
          {hayFiltros && <Button variant="secondary" onClick={limpiarFiltros}>Limpiar filtros</Button>}
        </Card>
        <Card className="mt-4 border border-slate-200 p-4 sm:p-5">
          <form onSubmit={buscarHoras} aria-label="Buscar por disponibilidad" className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Fecha de juego" name="fecha" type="date" min={fechaLocal()} required
              className="control-horario" hint={fechaElegida ? undefined : "Selecciona una fecha"}
              onChange={(evento) => setFechaElegida(Boolean(evento.currentTarget.value))} />
            <Input label="A partir de" name="desde" type="time" step={1800} defaultValue="18:00" required
              className="control-horario" />
            <label className="min-w-0 space-y-1">
              <span className="block text-sm font-semibold">Duración</span>
              <select name="bloques" defaultValue="2" className="block h-11 w-full min-w-0 rounded-control border border-borde bg-superficie px-3 text-left text-base">
                <option value="1">30 minutos</option><option value="2">60 minutos</option><option value="3">90 minutos</option>
              </select>
            </label>
            <Button type="submit" loading={buscandoHoras} className="w-full sm:mt-6">Buscar horarios libres</Button>
          </form>
          {errorHoras && <p role="alert" className="mt-3 text-sm text-error">{errorHoras}</p>}
        </Card>

        <section aria-labelledby="clubes-disponibles" className="mt-9">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <h2 id="clubes-disponibles" className="text-4xl font-bold">Clubes disponibles</h2>
            <Button variant="secondary" aria-pressed={soloFavoritos} onClick={() => {
              setSoloFavoritos(!soloFavoritos);
              setLimite(clubesPorGrupo);
            }}>{soloFavoritos ? "Mostrando favoritos" : "Solo favoritos"}</Button>
            {catalogo.estado === "listo" && (
              <p role="status" className="text-sm font-semibold text-secundario">
                {resultados.length} {resultados.length === 1 ? "club" : "clubes"}
              </p>
            )}
          </div>
          {catalogo.estado === "cargando" && <ClubesCargando />}
          {catalogo.estado === "error" && (
            <Card className="space-y-3 border border-slate-200 p-6">
              <p role="alert" className="font-semibold text-error">No se pudieron cargar los clubes.</p>
              <Button variant="secondary" onClick={() => {
                setCatalogo({ estado: "cargando", clubes: [] });
                setIntento(intento + 1);
              }}>
                Reintentar
              </Button>
            </Card>
          )}
          {catalogo.estado === "listo" && !resultados.length && (
            <EmptyState
              title={hayFiltros ? "No encontramos clubes" : "Todavía no hay clubes disponibles"}
              description={hayFiltros ? "Prueba otros filtros, fecha u horario." : undefined}
              action={hayFiltros ? <Button variant="secondary" onClick={limpiarFiltros}>Ver todos los clubes</Button> : undefined}
            />
          )}
          {visibles.length > 0 && (
            <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibles.map((club) => {
                const id = club.idClub;
                const pistasClub = pistasPorClub[id];
                const pistasVisibles = disponibilidad && pistasClub?.datos ? {
                  datos: pistasClub.datos.filter((pista) => disponibilidad.horas.has(pista.idPista)),
                } : pistasClub;
                return (
                  <ClubCard
                    key={id}
                    club={club}
                    pistas={pistasVisibles}
                    favorito={favoritos.has(id)}
                    alternarFavorito={() => marcarFavorito(id)}
                    abierto={disponibilidad ? !cerrados.has(id) : clubAbierto === id}
                    onClick={() => {
                      if (!disponibilidad) return setClubAbierto(clubAbierto === id ? null : id);
                      const siguientes = new Set(cerrados);
                      if (siguientes.has(id)) siguientes.delete(id);
                      else siguientes.add(id);
                      setCerrados(siguientes);
                    }}
                  >
                    <PistasClub
                      pistas={pistasVisibles}
                      horas={disponibilidad?.horas}
                      reintentar={() => cargarPistas(id, true)}
                      reserva={{ id: reserva.id, error: reserva.club === id ? reserva.error : undefined }}
                      reservar={(pista) => reservar(pista, id)}
                    />
                  </ClubCard>
                );
              })}
            </div>
          )}
          {resultados.length > visibles.length && (
            <div className="mt-6 text-center">
              <Button variant="secondary" onClick={() => setLimite(limite + clubesPorGrupo)}>Ver más clubes</Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
