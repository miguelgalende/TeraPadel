import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ImagenConFallback } from "../../components/ui/ImagenConFallback";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { Toast } from "../../components/ui/Toast";
import {
  crearClub, crearPista, eliminarClub, eliminarPista,
  listarClubs, listarPistasDeClub, obtenerDashboard,
} from "../../services/adminService";
import FormularioCatalogo from "./FormularioCatalogo";

const secciones = [["resumen", "Resumen"], ["clubes", "Clubes"], ["pistas", "Pistas"]];
const indicadores = [["clubes", "Clubes"], ["pistas", "Pistas"], ["reservas", "Reservas"], ["usuarios", "Usuarios"]];
const numeros = new Intl.NumberFormat("es-ES");

function useConsulta(cargar, activa = true) {
  const [consulta, setConsulta] = useState({ datos: null, estado: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!activa) return;
    let vigente = true;
    async function consultar() {
      try {
        const datos = await cargar();
        if (datos == null) throw new Error("Respuesta vacía.");
        if (vigente) setConsulta({ datos, estado: "lista" });
      } catch {
        if (vigente) setConsulta({ datos: null, estado: "error" });
      }
    }
    consultar();
    return () => { vigente = false; };
  }, [cargar, activa, intento]);

  function recargar() {
    setConsulta({ datos: null, estado: "cargando" });
    setIntento((actual) => actual + 1);
  }

  return { ...consulta, recargar };
}

function ResultadoConsulta({ consulta, nombre, children }) {
  if (consulta.estado === "error") {
    return (
      <Card className="space-y-3 p-5">
        <p role="alert" className="text-error">No se pudo cargar {nombre}.</p>
        <Button variant="secondary" onClick={consulta.recargar}>Reintentar</Button>
      </Card>
    );
  }
  if (consulta.estado === "cargando") {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Cargando {nombre}…</span>
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }
  return children(consulta.datos);
}

function Resumen({ consulta }) {
  return (
    <ResultadoConsulta consulta={consulta} nombre="el resumen">
      {(datos) => (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {indicadores.map(([campo, etiqueta]) => (
            <Card key={campo} className="border border-slate-200 p-4 sm:p-5">
              <dt className="text-sm font-semibold text-secundario">{etiqueta}</dt>
              <dd className="mt-2 break-words font-display text-4xl font-bold tabular-nums">{Number.isFinite(datos[campo]) ? numeros.format(datos[campo]) : "—"}</dd>
            </Card>
          ))}
        </dl>
      )}
    </ResultadoConsulta>
  );
}

function ElementoCatalogo({ nombre, imagen, detalle, gestionar, solicitarEliminar }) {
  return (
    <Card as="li" className="flex flex-wrap items-center gap-3 border border-slate-200 p-3 sm:p-4">
      <ImagenConFallback src={imagen} nombre={nombre} className="aspect-square w-14 shrink-0 rounded-control sm:w-16" />
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-2xl font-bold">{nombre}</h3>
        {detalle && <p className="break-words text-sm text-secundario">{detalle}</p>}
      </div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        {gestionar && <Button variant="secondary" onClick={gestionar}>Gestionar pistas</Button>}
        <Button variant="ghost" className="text-error" aria-label={"Eliminar " + nombre} onClick={solicitarEliminar}>Eliminar</Button>
      </div>
    </Card>
  );
}

const columnas = "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]";

function Clubes({ consulta, cambiarClub, confirmar, actualizado }) {
  return (
    <div className={columnas}>
      <section aria-labelledby="listado-clubes">
        <h2 id="listado-clubes" className="mb-4 text-3xl font-bold">Clubes registrados</h2>
        <ResultadoConsulta consulta={consulta} nombre="el listado de clubes">
          {(clubes) => clubes.length ? (
            <ul className="space-y-3">
              {clubes.map((club) => (
                <ElementoCatalogo
                  key={club.idClub}
                  nombre={club.nombreClub}
                  imagen={club.imagenClub}
                  detalle={club.direccionClub}
                  gestionar={() => cambiarClub(club.idClub)}
                  solicitarEliminar={() => confirmar({
                    tipo: "club", nombre: club.nombreClub,
                    ejecutar: () => eliminarClub(club.idClub),
                    actualizar: () => actualizado("Club eliminado.", club.idClub),
                  })}
                />
              ))}
            </ul>
          ) : <EmptyState title="Todavía no hay clubes" />}
        </ResultadoConsulta>
      </section>
      <FormularioCatalogo tipo="club" guardar={crearClub} onSuccess={() => actualizado("Club creado.")} />
    </div>
  );
}

function PistasClub({ idClub, confirmar, actualizado }) {
  const cargar = useCallback(() => listarPistasDeClub(idClub), [idClub]);
  const consulta = useConsulta(cargar);

  function actualizar(mensaje) {
    consulta.recargar();
    actualizado(mensaje);
  }

  return (
    <div className={columnas}>
      <section aria-labelledby="listado-pistas">
        <h2 id="listado-pistas" className="mb-4 text-3xl font-bold">Pistas del club</h2>
        <ResultadoConsulta consulta={consulta} nombre="el listado de pistas">
          {(pistas) => pistas.length ? (
            <ul className="space-y-3">
              {pistas.map((pista) => (
                <ElementoCatalogo
                  key={pista.idPista}
                  nombre={pista.nombrePista}
                  imagen={pista.imagenPista}
                  solicitarEliminar={() => confirmar({
                    tipo: "pista", nombre: pista.nombrePista,
                    ejecutar: () => eliminarPista(pista.idPista),
                    actualizar: () => actualizar("Pista eliminada."),
                  })}
                />
              ))}
            </ul>
          ) : <EmptyState title="Este club todavía no tiene pistas" />}
        </ResultadoConsulta>
      </section>
      <FormularioCatalogo
        tipo="pista"
        guardar={(datos) => crearPista({ ...datos, idClub })}
        onSuccess={() => actualizar("Pista creada.")}
      />
    </div>
  );
}

export default function AdminPanelPage() {
  const [seccion, setSeccion] = useState("resumen");
  const [idClub, setIdClub] = useState("");
  const [objetivo, setObjetivo] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState("");
  const [aviso, setAviso] = useState(null);
  const titulo = useRef(null);
  const dashboard = useConsulta(obtenerDashboard);
  const clubes = useConsulta(listarClubs, seccion !== "resumen");

  function cambiarSeccion(destino) {
    setSeccion(destino);
    setAviso(null);
  }

  function gestionarPistas(club) {
    setIdClub(club);
    cambiarSeccion("pistas");
  }

  function actualizar(mensaje, clubEliminado) {
    dashboard.recargar();
    if (seccion === "clubes") clubes.recargar();
    if (clubEliminado === idClub) setIdClub("");
    setAviso({ mensaje });
  }

  function confirmar(datos) {
    setAviso(null);
    setErrorEliminar("");
    setObjetivo(datos);
  }

  async function eliminar() {
    if (!objetivo || eliminando) return;
    setEliminando(true);
    setErrorEliminar("");
    try {
      await objetivo.ejecutar();
      objetivo.actualizar();
      setObjetivo(null);
      setAviso((actual) => ({ ...actual, enfocar: true }));
    } catch (error) {
      setErrorEliminar(error instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." : error.message || "No se pudo eliminar el elemento.");
    } finally {
      setEliminando(false);
    }
  }

  useEffect(() => {
    if (aviso?.enfocar) titulo.current?.focus();
  }, [aviso]);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 lg:px-8">
      <h1 ref={titulo} tabIndex={-1} className="mb-6 text-5xl font-bold">Administración</h1>
      <div className="grid items-start gap-6 md:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="Secciones de administración" className="flex flex-wrap gap-2 rounded-tarjeta bg-marca p-2 md:sticky md:top-20 md:grid">
          {secciones.map(([destino, etiqueta]) => (
            <button
              key={destino}
              type="button"
              aria-current={seccion === destino ? "true" : undefined}
              onClick={() => cambiarSeccion(destino)}
              className={`min-h-11 rounded-control px-3 text-left text-sm font-semibold transition-colors duration-180 motion-reduce:transition-none ${seccion === destino ? "bg-lima text-marca" : "text-white hover:bg-white/10"}`}
            >
              {etiqueta}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {seccion === "resumen" && <Resumen consulta={dashboard} />}
          {seccion === "clubes" && <Clubes consulta={clubes} cambiarClub={gestionarPistas} confirmar={confirmar} actualizado={actualizar} />}
          {seccion === "pistas" && (
            <ResultadoConsulta consulta={clubes} nombre="el listado de clubes">
              {(lista) => lista.length ? (
                <>
                  <label htmlFor="club-pistas" className="block text-sm font-semibold">Club</label>
                  <select id="club-pistas" value={idClub} onChange={(evento) => setIdClub(evento.target.value)} className="mb-5 mt-1 min-h-11 w-full max-w-sm rounded-control border border-borde bg-superficie px-3">
                    <option value="">Selecciona un club</option>
                    {lista.map((club) => <option key={club.idClub} value={club.idClub}>{club.nombreClub}</option>)}
                  </select>
                  {idClub && lista.some((club) => club.idClub === idClub)
                    ? <PistasClub key={idClub} idClub={idClub} confirmar={confirmar} actualizado={actualizar} />
                    : <EmptyState title="Selecciona un club para gestionar sus pistas" />}
                </>
              ) : <EmptyState title="Todavía no hay clubes" action={<Button onClick={() => cambiarSeccion("clubes")}>Ir a Clubes</Button>} />}
            </ResultadoConsulta>
          )}
        </div>
      </div>
      {objetivo && (
        <Modal title={"¿Eliminar " + objetivo.tipo + "?"} description={objetivo.nombre} closeDisabled={eliminando} onClose={() => setObjetivo(null)}>
          {errorEliminar && <p role="alert" className="mb-4 text-sm text-error">{errorEliminar}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" disabled={eliminando} onClick={() => setObjetivo(null)}>Volver</Button>
            <Button variant="danger" loading={eliminando} onClick={eliminar}>Confirmar eliminación</Button>
          </div>
        </Modal>
      )}
      <Toast message={aviso?.mensaje} tone="success" onClose={() => setAviso(null)} />
    </main>
  );
}
