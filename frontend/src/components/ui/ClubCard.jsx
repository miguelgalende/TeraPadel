import { useId, useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { ImagenConFallback } from "./ImagenConFallback";

export function ClubCard({ club, pistas, abierto, onClick, favorito, alternarFavorito, children }) {
  const panel = useId();
  const [visitado, setVisitado] = useState(false);
  const cantidad = pistas?.datos?.length;

  return (
    <Card as="article" className={`min-w-0 border transition-colors duration-180 motion-reduce:transition-none ${abierto ? "border-marca/40" : "border-slate-200"}`}>
      <ImagenConFallback
        src={club.imagenClub}
        nombre={club.nombreClub}
        className="aspect-[16/10] w-full rounded-t-tarjeta"
      />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-5 pt-5">
        <h3 className="min-w-0 break-words text-3xl font-bold">{club.nombreClub}</h3>
        <Button variant="ghost" aria-pressed={favorito} aria-label={"Club favorito: " + club.nombreClub} onClick={alternarFavorito} className="px-3 text-lg">
          <span aria-hidden="true">{favorito ? "★" : "☆"}</span>
        </Button>
        <div className="col-span-2">
          <Badge>{cantidad === undefined ? pistas?.error ? "Pistas sin confirmar" : "Cargando pistas…" : `${cantidad} ${cantidad === 1 ? "pista" : "pistas"}`}</Badge>
        </div>
      </div>
      <div className="px-5 pb-5 pt-2">
        <div className="min-h-5">
          {club.direccionClub && <p className="break-words text-sm text-secundario">{club.direccionClub}</p>}
          {club.telefonoClub && <p className="mt-1 break-words text-sm text-secundario">{club.telefonoClub}</p>}
        </div>
        <Button
          variant="secondary"
          className="mt-5 w-full justify-between"
          aria-label={`${abierto ? "Ocultar pistas" : "Ver pistas y reservar"} en ${club.nombreClub}`}
          aria-controls={panel}
          aria-expanded={abierto}
          onClick={() => {
            setVisitado(true);
            onClick();
          }}
        >
          <span>{abierto ? "Ocultar pistas" : "Ver pistas y reservar"}</span>
          <span
            aria-hidden="true"
            className={`mr-1 size-2 shrink-0 border-b-2 border-r-2 border-current transition-transform duration-180 motion-reduce:transition-none ${abierto ? "-rotate-[135deg]" : "rotate-45"}`}
          />
        </Button>
        <div
          id={panel}
          inert={!abierto}
          aria-hidden={!abierto}
          className={`grid transition-[grid-template-rows] duration-[220ms] ease-out motion-reduce:transition-none ${abierto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
        >
          <div className="min-h-0 overflow-hidden">
            {(abierto || visitado) && (
              <div className={`px-1 pt-4 transition-[opacity,transform] duration-[220ms] ease-out motion-reduce:translate-y-0 motion-reduce:transition-none ${abierto ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"}`}>
                {children}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
