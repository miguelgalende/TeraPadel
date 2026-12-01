import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import LoginModal from "../../components/auth/LoginModal";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { getUser } from "../../services/authService";
import { cambiarSolicitud, listarPartidos } from "../../services/partidosAbiertosService";
import { formatearFecha, intervalo } from "../../utils/dateUtils";
import { estadosSolicitud, niveles, textoPlazas } from "./partidosTextos";

function Tarjeta({ partido, mostrarRetirada, ocupado, iniciarSolicitud, retirarSolicitud }) {
  const estado = estadosSolicitud[partido.miSolicitud];
  return (
    <Card as="article" className="flex flex-col gap-3 border border-slate-200 p-5">
      <div className="flex flex-wrap gap-2">
        <Badge>{niveles[partido.nivel]}</Badge>
        {partido.plazasLibres > 0 && <Badge tone="success">{textoPlazas(partido.plazasLibres)}</Badge>}
      </div>
      <div>
        <h2 className="text-2xl font-bold">{partido.club}</h2>
        <p className="font-semibold">{partido.pista}</p>
        {partido.direccion && <p className="text-sm text-secundario">{partido.direccion}</p>}
      </div>
      <p className="text-sm">
        <time dateTime={partido.inicio}>{formatearFecha(partido.inicio.slice(0, 10))}</time>{" · "}
        <span className="font-semibold">{intervalo(partido.inicio, partido.fin)}</span>
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {partido.propio ? <Badge>Organizas este partido</Badge> :
          estado ? <Badge tone={estado.tono}>Solicitud {estado.texto.toLowerCase()}</Badge> :
          <Button disabled={ocupado} onClick={iniciarSolicitud}>Solicitar unirme</Button>}
        {mostrarRetirada && (partido.miSolicitud === "PENDIENTE" || partido.miSolicitud === "ACEPTADA") &&
          <Button variant="ghost" disabled={ocupado} onClick={retirarSolicitud}>
            {partido.miSolicitud === "ACEPTADA" ? "Dejar mi plaza" : "Retirar solicitud"}
          </Button>}
      </div>
    </Card>
  );
}

export default function PartidosAbiertosPage() {
  const navigate = useNavigate();
  const usuario = Boolean(getUser());
  const [mostrarAcceso, setMostrarAcceso] = useState(false);
  const [propias, setPropias] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [revision, setRevision] = useState(0);
  const [datos, setDatos] = useState(null);
  const [errorListado, setErrorListado] = useState("");
  const [errorAccion, setErrorAccion] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const misSolicitudes = usuario && propias;

  useEffect(() => {
    const peticion = new AbortController();
    listarPartidos(pagina, misSolicitudes, peticion.signal).then(
      (respuesta) => { if (!peticion.signal.aborted) setDatos(respuesta); },
      (fallo) => { if (!peticion.signal.aborted) setErrorListado(fallo.message || "No se pudieron cargar los partidos."); },
    );
    return () => peticion.abort();
  }, [pagina, misSolicitudes, revision, usuario]);

  function cargar(nuevaPagina, mostrarPropias) {
    setDatos(null);
    setErrorListado("");
    setErrorAccion("");
    setAviso("");
    setPagina(nuevaPagina);
    setPropias(mostrarPropias);
    setRevision((valor) => valor + 1);
  }

  async function solicitar(partido, retirar) {
    if (!usuario) {
      setMostrarAcceso(true);
      return;
    }
    if (ocupado) return;
    setOcupado(true);
    setErrorAccion("");
    setAviso("");
    try {
      await cambiarSolicitud(partido.id, retirar);
      if (retirar && pagina > 0 && datos.partidos.length === 1 && !datos.haySiguiente) setPagina(pagina - 1);
      setAviso(retirar ? "Ya no participas en este partido." : "Solicitud enviada. Puedes seguirla en Mis solicitudes.");
    } catch (fallo) {
      setErrorAccion(fallo.message || "No se pudo actualizar tu solicitud.");
    } finally {
      setRevision((valor) => valor + 1);
      setOcupado(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 lg:px-8">
      <h1 className="text-5xl font-bold">Partidos abiertos</h1>
      <p className="mt-2 text-secundario">Encuentra un partido con plazas libres o publica el tuyo desde Mis reservas.</p>
      {usuario && <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Vista de partidos">
        <Button variant={misSolicitudes ? "ghost" : "secondary"} aria-pressed={!misSolicitudes} disabled={ocupado}
          onClick={() => cargar(0, false)}>Partidos disponibles</Button>
        <Button variant={misSolicitudes ? "secondary" : "ghost"} aria-pressed={misSolicitudes} disabled={ocupado}
          onClick={() => cargar(0, true)}>Mis solicitudes</Button>
      </div>}
      {aviso && <p className="mt-4 text-sm font-semibold" role="status">{aviso}</p>}
      {errorAccion && <p className="mt-4 text-sm text-error" role="alert">{errorAccion}</p>}
      <div className="mt-6">
        {errorListado ? <EmptyState title="No se pudieron cargar los partidos" description={errorListado}
          action={<Button onClick={() => cargar(pagina, misSolicitudes)}>Reintentar</Button>} /> :
          !datos ? <p role="status">Cargando partidos…</p> :
          datos.partidos.length === 0 ? <EmptyState title={misSolicitudes ? "No tienes solicitudes para partidos próximos" : "No hay partidos disponibles"} /> :
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {datos.partidos.map((partido) => <Tarjeta key={partido.id} partido={partido} mostrarRetirada={misSolicitudes}
              ocupado={ocupado} iniciarSolicitud={() => solicitar(partido, false)}
              retirarSolicitud={() => solicitar(partido, true)} />)}
          </div>}
        {datos && (pagina > 0 || datos.haySiguiente) && <nav aria-label="Páginas de partidos" className="mt-6 flex items-center gap-3">
          <Button variant="secondary" disabled={ocupado || pagina === 0} onClick={() => cargar(pagina - 1, misSolicitudes)}>Anterior</Button>
          <span className="text-sm">Página {pagina + 1}</span>
          <Button variant="secondary" disabled={ocupado || !datos.haySiguiente} onClick={() => cargar(pagina + 1, misSolicitudes)}>Siguiente</Button>
        </nav>}
      </div>
      {mostrarAcceso && <LoginModal onClose={() => setMostrarAcceso(false)}
        navigate={() => { cargar(0, false); navigate("/partidos-abiertos", { replace: true }); }} />}
    </div>
  );
}
