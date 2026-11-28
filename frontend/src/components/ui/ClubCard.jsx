import { useId } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { ImagenConFallback } from "./ImagenConFallback";

export function ClubCard({ club, pistas, abierto, onClick, children }) {
  const panel = useId();
  const cantidad = pistas?.datos?.length;

  return (
    <Card as="article" className="min-w-0 border border-slate-200">
      <ImagenConFallback
        src={club.imagenClub}
        nombre={club.nombreClub}
        className="aspect-[16/10] w-full rounded-t-tarjeta"
      />
      <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5">
        <h3 className="min-w-0 break-words text-3xl font-bold">{club.nombreClub}</h3>
        <Badge>{cantidad === undefined ? pistas?.error ? "Pistas sin confirmar" : "Cargando pistas…" : `${cantidad} ${cantidad === 1 ? "pista" : "pistas"}`}</Badge>
      </div>
      <div className="px-5 pb-5 pt-2">
        {club.direccionClub && <p className="break-words text-sm text-secundario">{club.direccionClub}</p>}
        {club.telefonoClub && <p className="mt-1 break-words text-sm text-secundario">{club.telefonoClub}</p>}
        <Button
          variant="secondary"
          className="mt-5 w-full"
          aria-label={`${abierto ? "Ocultar pistas" : "Ver pistas y reservar"} en ${club.nombreClub}`}
          aria-controls={panel}
          aria-expanded={abierto}
          onClick={onClick}
        >
          {abierto ? "Ocultar pistas" : "Ver pistas y reservar"}
        </Button>
        <div id={panel} hidden={!abierto}>
          {abierto && children}
        </div>
      </div>
    </Card>
  );
}
