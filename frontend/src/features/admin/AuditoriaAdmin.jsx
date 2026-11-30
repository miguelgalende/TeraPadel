import { useEffect, useState } from "react";
import { api } from "../../api/api";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";

const acciones = {
  PISTA_CREADA: "Pista creada", PISTA_EDITADA: "Pista editada", PISTA_ELIMINADA: "Pista eliminada",
  HORARIO_MODIFICADO: "Horario modificado", BLOQUEO_CREADO: "Franja bloqueada",
  BLOQUEO_RETIRADO: "Bloqueo retirado", RESERVA_CANCELADA: "Reserva cancelada",
};
const fecha = new Intl.DateTimeFormat("es-ES", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Madrid" });

export default function AuditoriaAdmin() {
  const [resultado, setResultado] = useState(null);
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let activo = true;
    api("/admin/auditoria").then(
      (datos) => { if (activo) setResultado({ datos }); },
      () => { if (activo) setResultado({ error: true }); },
    );
    return () => { activo = false; };
  }, [intento]);

  return (
    <section aria-labelledby="titulo-auditoria" className="space-y-4">
      <div>
        <h2 id="titulo-auditoria" className="text-3xl font-bold">Historial de administración</h2>
        <p className="mt-1 text-sm text-secundario">Últimas 100 acciones registradas.</p>
      </div>
      {!resultado ? <p role="status">Cargando historial…</p> : resultado.error ? (
        <Card className="space-y-2 p-4">
          <p role="alert" className="text-error">No se pudo cargar el historial.</p>
          <Button onClick={() => { setResultado(null); setIntento((valor) => valor + 1); }}>Reintentar</Button>
        </Card>
      ) : !resultado.datos?.length ? <EmptyState title="Todavía no hay acciones registradas" /> : (
        <ol className="space-y-2">
          {resultado.datos.map((accion) => <Card key={accion.id} as="li" className="border border-slate-200 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{acciones[accion.accion] || accion.accion}</p>
              <time dateTime={accion.fecha} className="text-sm text-secundario">{fecha.format(new Date(accion.fecha))}</time>
            </div>
            <p className="mt-1 break-words text-sm">{accion.detalle}</p>
            <p className="mt-1 break-words text-sm text-secundario">{accion.actor}</p>
          </Card>)}
        </ol>
      )}
    </section>
  );
}
