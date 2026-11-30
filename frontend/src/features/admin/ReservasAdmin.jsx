import { useEffect, useRef, useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { listarReservasAdmin, listarUsuariosAdmin } from "../../services/adminService";
import { getClub } from "../../services/clubesService";
import { getPista } from "../../services/pistasService";
import { eliminarReserva } from "../../services/reservasService";
import { fechaLocal } from "../../utils/dateUtils";

const tamanoPagina = 20;
const estados = {
  ACTIVA: ["Activa", "success"],
  CONFIRMADA: ["Confirmada", "success"],
  CANCELADA: ["Cancelada", "error"],
  CANCELANDO: ["Cancelación pendiente", "warning"],
};
const fechaVisible = new Intl.DateTimeFormat("es-ES", { dateStyle: "short", timeStyle: "short" });

function consultarDetalle(cache, id, consultar) {
  if (!id) return Promise.resolve(null);
  if (!cache.has(id)) {
    cache.set(id, consultar(id).catch(() => {
      cache.delete(id);
      return null;
    }));
  }
  return cache.get(id);
}

async function cargarPagina(cache, pagina, clubGestionado) {
  const resultado = await listarReservasAdmin(pagina, tamanoPagina, clubGestionado);
  if (!Array.isArray(resultado?.content) || !Number.isInteger(resultado.page?.totalPages)) {
    throw new Error("La API no devolvió una página de reservas válida.");
  }

  if (!resultado.content.length) return { reservas: [], ...resultado.page };

  const usuarios = clubGestionado ? null : await consultarDetalle(cache.usuarios, "usuarios", async () => {
    const datos = await listarUsuariosAdmin();
    return new Map(datos.map((usuario) => [usuario.idUsuario, usuario]));
  });

  const reservas = await Promise.all(resultado.content.map(async (reserva) => {
    const pista = await consultarDetalle(cache.pistas, reserva.idPista, getPista);
    const club = await consultarDetalle(cache.clubes, pista?.idClub, getClub);
    const usuario = usuarios?.get(reserva.idUsuario);
    const nombre = [usuario?.nombreUsuario, usuario?.apellidosUsuario].filter(Boolean).join(" ");
    return {
      ...reserva,
      nombreUsuario: nombre || reserva.nombreUsuario,
      emailUsuario: usuario?.emailUsuario,
      nombrePista: pista?.nombrePista,
      nombreClub: club?.nombreClub,
    };
  }));
  return { reservas, ...resultado.page };
}

function celdaCsv(valor) {
  let texto = String(valor ?? "");
  // Algunos programas ejecutan fórmulas aunque las celdas del CSV tengan comillas.
  if (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(texto) || /^[\t\r\n]/u.test(texto)) texto = "'" + texto;
  return '"' + texto.replaceAll('"', '""') + '"';
}

function descargarCsv(reservas) {
  const cabeceras = ["ID reserva", "ID usuario", "Usuario", "Correo electrónico", "ID pista", "Pista", "Club", "Inicio", "Fin", "Estado"];
  const filas = reservas.map((r) => [
    r.idReserva, r.idUsuario, r.nombreUsuario, r.emailUsuario, r.idPista, r.nombrePista, r.nombreClub,
    r.inicioReserva, r.finReserva, etiquetaEstado(r.estadoReserva)[0],
  ]);
  const csv = [cabeceras, ...filas].map((fila) => fila.map(celdaCsv).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv, "\r\n"], { type: "text/csv;charset=utf-8" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "terapadel-reservas-" + fechaLocal() + ".csv";
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
}

function etiquetaEstado(estado) {
  return estados[estado] ?? [estado || "Sin estado", "neutral"];
}

function FechaReserva({ fecha }) {
  const valor = fecha ? new Date(fecha) : null;
  return valor && Number.isFinite(valor.getTime())
    ? <time dateTime={fecha}>{fechaVisible.format(valor)}</time>
    : "—";
}

function TablaReservas({ reservas, solicitarCancelacion }) {
  return (
    <div role="region" aria-label="Tabla desplazable de reservas" tabIndex={0} className="overflow-x-auto rounded-control">
      <table className="w-full min-w-[42rem] text-left text-sm">
        <caption className="sr-only">Reservas de todos los usuarios, ordenadas de más recientes a más antiguas</caption>
        <thead className="bg-fondo text-secundario">
          <tr>
            {["Usuario", "Club y pista", "Inicio", "Fin", "Estado"].map((columna) => (
              <th key={columna} scope="col" className="px-4 py-3 font-semibold">{columna}</th>
            ))}
            {solicitarCancelacion && <th scope="col" className="px-4 py-3 font-semibold">Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {reservas.map((reserva) => {
            const [etiqueta, tono] = etiquetaEstado(reserva.estadoReserva);
            return (
              <tr key={reserva.idReserva}>
                <th scope="row" className="max-w-56 break-words px-4 py-3 font-semibold">
                  {reserva.nombreUsuario || reserva.idUsuario || "Usuario sin identificar"}
                  {reserva.emailUsuario && <span className="block font-normal text-secundario">{reserva.emailUsuario}</span>}
                </th>
                <td className="max-w-48 break-words px-4 py-3">
                  {reserva.nombreClub || "Club sin identificar"}
                  <span className="block text-secundario">{reserva.nombrePista || reserva.idPista || "Pista sin identificar"}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3"><FechaReserva fecha={reserva.inicioReserva} /></td>
                <td className="whitespace-nowrap px-4 py-3"><FechaReserva fecha={reserva.finReserva} /></td>
                <td className="px-4 py-3"><Badge tone={tono}>{etiqueta}</Badge></td>
                {solicitarCancelacion && <td className="px-4 py-3">
                  {reserva.estadoReserva !== "CANCELADA" && (reserva.estadoReserva === "CANCELANDO" || new Date(reserva.finReserva) >= new Date())
                    && <Button variant="ghost" aria-label={"Cancelar reserva " + reserva.idReserva} onClick={() => solicitarCancelacion(reserva)}>Cancelar</Button>}
                </td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ReservasAdmin({ club } = {}) {
  const cache = useRef({ usuarios: new Map(), pistas: new Map(), clubes: new Map() });
  const [consulta, setConsulta] = useState({ pagina: 0, intento: 0 });
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [exportando, setExportando] = useState(false);
  const [errorCsv, setErrorCsv] = useState("");
  const [aviso, setAviso] = useState("");
  const [objetivo, setObjetivo] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  const [errorCancelar, setErrorCancelar] = useState("");

  useEffect(() => {
    let vigente = true;
    cargarPagina(cache.current, consulta.pagina, club).then(
      (pagina) => { if (vigente) setDatos(pagina); },
      () => { if (vigente) setError("No se pudieron cargar las reservas."); },
    );
    return () => { vigente = false; };
  }, [consulta, club]);

  function verPagina(pagina) {
    setDatos(null);
    setError("");
    setConsulta({ pagina, intento: consulta.intento + 1 });
  }

  async function exportar() {
    if (exportando) return;
    setExportando(true);
    setErrorCsv("");
    setAviso("");
    try {
      const primera = await cargarPagina(cache.current, 0, club);
      const reservas = new Map(primera.reservas.map((reserva) => [reserva.idReserva, reserva]));
      for (let pagina = 1; pagina < primera.totalPages; pagina++) {
        const siguiente = await cargarPagina(cache.current, pagina, club);
        if (siguiente.totalElements !== primera.totalElements) throw new Error("El listado cambió durante la exportación.");
        siguiente.reservas.forEach((reserva) => reservas.set(reserva.idReserva, reserva));
      }
      if (reservas.size !== primera.totalElements) throw new Error("La exportación no contiene todas las reservas.");
      descargarCsv([...reservas.values()]);
      setAviso("CSV preparado con " + reservas.size + " reservas.");
    } catch {
      setErrorCsv("No se pudo exportar el listado completo. Vuelve a intentarlo.");
    } finally {
      setExportando(false);
    }
  }

  async function cancelar() {
    if (!objetivo || cancelando) return;
    setCancelando(true);
    setErrorCancelar("");
    try {
      await eliminarReserva(objetivo.idReserva);
      setDatos((actuales) => actuales && ({
        ...actuales,
        reservas: actuales.reservas.map((reserva) => reserva.idReserva === objetivo.idReserva
          ? { ...reserva, estadoReserva: "CANCELADA" } : reserva),
      }));
      setObjetivo(null);
      setAviso("Reserva cancelada.");
    } catch (fallo) {
      setErrorCancelar(fallo.message || "No se pudo cancelar la reserva.");
    } finally {
      setCancelando(false);
    }
  }

  return (
    <section aria-labelledby="reservas-admin" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="reservas-admin" className="text-3xl font-bold">Reservas</h2>
          <p className="mt-1 text-sm text-secundario">{club ? "Reservas del club seleccionado, incluidas las canceladas." : "Consulta las reservas de todos los usuarios, incluidas las canceladas."}</p>
        </div>
        <Button loading={exportando} disabled={!datos?.totalElements} onClick={exportar}>
          {exportando ? "Preparando CSV…" : "Descargar CSV"}
        </Button>
      </div>
      <p role="status" className={aviso ? "text-sm text-exito" : "sr-only"}>{aviso}</p>
      {errorCsv && <p role="alert" className="text-error">{errorCsv}</p>}
      {error ? (
        <Card className="space-y-3 p-5">
          <p role="alert" className="text-error">{error}</p>
          <Button variant="secondary" onClick={() => verPagina(consulta.pagina)}>Reintentar</Button>
        </Card>
      ) : !datos ? (
        <div role="status"><span className="sr-only">Cargando reservas…</span><Skeleton className="h-32" /></div>
      ) : datos.totalElements === 0 ? <EmptyState title="Todavía no hay reservas" /> : (
        <Card className="p-3 sm:p-4">
          <TablaReservas reservas={datos.reservas} solicitarCancelacion={club ? (reserva) => {
            setErrorCancelar("");
            setObjetivo(reserva);
          } : undefined} />
          <nav aria-label="Páginas de reservas" className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-secundario">Página {datos.number + 1} de {datos.totalPages} · {datos.totalElements} reservas</span>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={datos.number === 0} onClick={() => verPagina(datos.number - 1)}>Anterior</Button>
              <Button variant="secondary" disabled={datos.number + 1 >= datos.totalPages} onClick={() => verPagina(datos.number + 1)}>Siguiente</Button>
            </div>
          </nav>
        </Card>
      )}
      {objetivo && <Modal title="¿Cancelar la reserva?" description="Se liberará el horario de esta pista." closeDisabled={cancelando} onClose={() => setObjetivo(null)}>
        {errorCancelar && <p role="alert" className="mb-3 text-sm text-error">{errorCancelar}</p>}
        <Button variant="danger" loading={cancelando} onClick={cancelar}>Confirmar cancelación</Button>
      </Modal>}
    </section>
  );
}
