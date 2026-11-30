import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/api";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { formatearFecha, intervalo } from "../../utils/dateUtils";

export default function PartidoPage() {
  const { codigo } = useParams();
  const [partido, setPartido] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    api("/partidos/" + encodeURIComponent(codigo), { headers: {} }).then(
      (datos) => { if (activo) datos ? setPartido(datos) : setError(true); },
      () => { if (activo) setError(true); },
    );
    return () => { activo = false; };
  }, [codigo]);

  return (
    <div className="mx-auto max-w-xl px-4 pb-14 pt-24">
      {error ? <EmptyState title="El partido ya no está disponible" description="Pide a quien te invitó un enlace actualizado." /> :
        !partido ? <p role="status">Cargando partido…</p> : (
          <Card className="border border-slate-200 p-6">
            <h1 className="mb-4 text-4xl font-bold">Partido de pádel</h1>
            <dl className="grid gap-3 text-sm">
              <div><dt className="font-semibold">Club</dt><dd>{partido.club}</dd></div>
              <div><dt className="font-semibold">Pista</dt><dd>{partido.pista}</dd></div>
              <div><dt className="font-semibold">Dirección</dt><dd>{partido.direccion || "Consulta con el club"}</dd></div>
              <div><dt className="font-semibold">Fecha</dt><dd>{formatearFecha(partido.inicio.slice(0, 10))}</dd></div>
              <div><dt className="font-semibold">Horario</dt><dd>{intervalo(partido.inicio, partido.fin)}</dd></div>
            </dl>
          </Card>
        )}
      <Link to="/home" className="mt-4 inline-flex min-h-11 items-center underline">Explorar clubes</Link>
    </div>
  );
}
