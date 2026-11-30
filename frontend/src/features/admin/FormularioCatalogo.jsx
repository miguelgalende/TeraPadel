import { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { VistaPreviaImagen } from "../../components/ui/VistaPreviaImagen";
import { subirImagen } from "../../services/adminService";

const camposClub = [
  { name: "nombreClub", label: "Nombre del club", placeholder: "Nombre del club" },
  { name: "direccionClub", label: "Dirección", placeholder: "Dirección" },
  { name: "telefonoClub", label: "Teléfono", placeholder: "Teléfono", type: "tel" },
];

const camposPista = [
  { name: "nombrePista", label: "Nombre de la pista", placeholder: "Nombre de la pista" },
];

const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const horasDelDia = Array.from({ length: 48 }, (_, bloque) =>
  String(Math.floor(bloque / 2)).padStart(2, "0") + (bloque % 2 ? ":30" : ":00"),
);

function leerHoras(texto) {
  const horas = texto.split(",").flatMap((parte) => {
    const [desde, hasta, ...resto] = parte.trim().split("-");
    const inicio = horasDelDia.indexOf(desde);
    if (inicio < 0 || resto.length) throw new Error("Utiliza horas de media en media, como 09:00 o 09:00-12:00.");
    if (!hasta) return [desde];
    const fin = hasta === "24:00" ? 48 : horasDelDia.indexOf(hasta);
    if (fin <= inicio) throw new Error("La hora final debe ser posterior a la hora inicial.");
    return horasDelDia.slice(inicio, fin);
  });
  return [...new Set(horas)].sort();
}

function leerBloqueos(texto) {
  const bloqueos = {};
  for (const linea of texto.split("\n").map((valor) => valor.trim()).filter(Boolean)) {
    const [, dia, horario] = linea.match(/^(\d{4}-\d{2}-\d{2})(?:\s+(.+))?$/) ?? [];
    if (!dia) throw new Error("Escribe una fecha por línea, como 2027-05-01.");
    const horas = horario ? leerHoras(horario) : horasDelDia;
    bloqueos[dia] = [...new Set([...(bloqueos[dia] || []), ...horas])].sort();
  }
  return bloqueos;
}

export default function FormularioCatalogo({ tipo, guardar, onSuccess, inicial, cancelar }) {
  const pista = tipo === "pista";
  const campos = pista ? camposPista : camposClub;
  const imagen = pista ? "imagenPista" : "imagenClub";
  const nombre = pista ? "nombrePista" : "nombreClub";
  const id = useId();
  const camposIniciales = () => Object.fromEntries([...campos.map(({ name }) => name), imagen]
    .map((campo) => [campo, inicial?.[campo] ?? ""]));
  const [datos, setDatos] = useState(camposIniciales);
  const [semana, setSemana] = useState(() => Object.fromEntries(Object.entries(inicial?.horarioSemanal || {})
    .map(([dia, horas]) => [dia, horas.join(", ") || "cerrado"])));
  const [bloqueos, setBloqueos] = useState(() => Object.entries(inicial?.bloqueosPorDia || {})
    .map(([dia, horas]) => dia + (horas.length === 48 ? "" : " " + horas.join(", "))).join("\n"));
  const [subiendo, setSubiendo] = useState(false);
  const [errores, setErrores] = useState({});
  const [estadoImagen, setEstadoImagen] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const url = datos[imagen] || "";
  const accion = inicial ? "Guardar cambios" : "Crear " + tipo;

  function cambiar(campo, valor) {
    if (campo === imagen && valor.trim() !== url.trim()) {
      setEstadoImagen(valor.trim() ? "cargando" : "");
    }
    setDatos((actuales) => ({ ...actuales, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setError("");
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (guardando || subiendo || estadoImagen === "cargando") return;
    const formulario = evento.currentTarget;
    const faltan = {};
    [...campos.map(({ name }) => name), imagen].forEach((campo) => {
      if (!datos[campo]?.trim()) faltan[campo] = "Completa este campo.";
    });
    const payload = { ...datos };
    if (pista) {
      payload.horarioSemanal = {};
      for (const [dia, texto] of Object.entries(semana)) {
        if (!texto.trim()) continue;
        try {
          payload.horarioSemanal[dia] = texto.trim().toLowerCase() === "cerrado" ? [] : leerHoras(texto);
        } catch (fallo) {
          faltan["dia-" + dia] = fallo.message;
        }
      }
      try {
        payload.bloqueosPorDia = leerBloqueos(bloqueos);
      } catch (fallo) {
        faltan.bloqueos = fallo.message;
      }
    }
    setErrores(faltan);
    const primero = Object.keys(faltan)[0];
    if (primero) {
      formulario.elements.namedItem(primero).focus();
      return;
    }

    setGuardando(true);
    setError("");
    try {
      await guardar(payload);
      setDatos({});
      setSemana({});
      setBloqueos("");
      setEstadoImagen("");
      onSuccess();
    } catch (fallo) {
      setError(fallo instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." : fallo.message || "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  async function seleccionarArchivo(evento) {
    const control = evento.currentTarget;
    const archivo = control.files[0];
    if (!archivo) return;
    setSubiendo(true);
    setError("");
    try {
      cambiar(imagen, await subirImagen(archivo));
    } catch (fallo) {
      setError(fallo.message || "No se pudo subir la imagen.");
    } finally {
      setSubiendo(false);
      control.value = "";
    }
  }

  return (
    <Card as="section" aria-labelledby={id + "-titulo"} className="p-5">
      <h2 id={id + "-titulo"} className="mb-4 text-3xl font-bold">{inicial ? "Editar" : "Crear"} {tipo}</h2>
      <form noValidate onSubmit={enviar}>
        <fieldset disabled={guardando || subiendo} className="grid min-w-0 gap-4">
          {campos.map((campo) => (
            <Input
              {...campo}
              key={campo.name}
              required
              value={datos[campo.name] || ""}
              error={errores[campo.name]}
              onChange={(evento) => cambiar(campo.name, evento.target.value)}
            />
          ))}
          <Input
            required
            type="text"
            inputMode="url"
            label={pista ? "URL de la imagen de la pista" : "URL de la imagen del club"}
            name={imagen}
            aria-describedby={id + "-imagen"}
            value={url}
            error={errores[imagen]}
            onChange={(evento) => cambiar(imagen, evento.target.value)}
          />
          <Input type="file" label="Subir imagen JPG o PNG" accept="image/jpeg,image/png" onChange={seleccionarArchivo} />
          <VistaPreviaImagen
            mensajeId={id + "-imagen"}
            url={url}
            nombre={datos[nombre] || ""}
            estado={estadoImagen}
            onStatusChange={setEstadoImagen}
          />
          {pista && (
            <fieldset className="grid min-w-0 gap-2">
              <legend className="font-semibold">Horario por día</legend>
              <p className="text-sm text-secundario">Deja un día vacío para usar el horario habitual. Escribe «cerrado» o un tramo como 09:00-22:00.</p>
              {dias.map((dia, indice) => (
                <Input key={dia} label={dia} name={"dia-" + (indice + 1)} value={semana[indice + 1] || ""}
                  error={errores["dia-" + (indice + 1)]}
                  onChange={(evento) => setSemana({ ...semana, [indice + 1]: evento.target.value })} />
              ))}
              <label htmlFor={id + "-bloqueos"} className="font-semibold">Bloqueos por fecha</label>
              <textarea id={id + "-bloqueos"} name="bloqueos" value={bloqueos}
                onChange={(evento) => setBloqueos(evento.target.value)}
                aria-describedby={id + "-ayuda-bloqueos"} aria-invalid={Boolean(errores.bloqueos)}
                rows={4} className="w-full rounded-control border border-borde p-2" />
              <p id={id + "-ayuda-bloqueos"} className={errores.bloqueos ? "text-sm text-error" : "text-sm text-secundario"}>
                {errores.bloqueos || "Una fecha por línea. Usa 2027-05-01 para todo el día o 2027-05-01 09:00-12:00 para una franja."}
              </p>
            </fieldset>
          )}
        </fieldset>
        {error && <p role="alert" className="mb-3 text-sm text-error">{error}</p>}
        {subiendo && <p role="status" className="mb-3 text-sm">Subiendo imagen…</p>}
        <Button type="submit" className="w-full" loading={guardando} disabled={subiendo || estadoImagen === "cargando"}>
          {accion}
        </Button>
        {inicial && <Button variant="ghost" className="mt-2 w-full" onClick={cancelar} disabled={guardando || subiendo}>Cancelar edición</Button>}
      </form>
    </Card>
  );
}
