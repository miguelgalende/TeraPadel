import { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { VistaPreviaImagen } from "../../components/ui/VistaPreviaImagen";

const camposClub = [
  { name: "nombreClub", label: "Nombre del club", placeholder: "Nombre del club" },
  { name: "direccionClub", label: "Dirección", placeholder: "Dirección" },
  { name: "telefonoClub", label: "Teléfono", placeholder: "Teléfono", type: "tel" },
];

const camposPista = [
  { name: "nombrePista", label: "Nombre de la pista", placeholder: "Nombre de la pista" },
];

export default function FormularioCatalogo({ tipo, guardar, onSuccess }) {
  const pista = tipo === "pista";
  const campos = pista ? camposPista : camposClub;
  const imagen = pista ? "imagenPista" : "imagenClub";
  const nombre = pista ? "nombrePista" : "nombreClub";
  const id = useId();
  const [datos, setDatos] = useState({});
  const [errores, setErrores] = useState({});
  const [estadoImagen, setEstadoImagen] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const url = datos[imagen] || "";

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
    if (guardando || estadoImagen === "cargando") return;
    const formulario = evento.currentTarget;
    const faltan = {};
    [...campos.map(({ name }) => name), imagen].forEach((campo) => {
      if (!datos[campo]?.trim()) faltan[campo] = "Completa este campo.";
    });
    setErrores(faltan);
    const primero = Object.keys(faltan)[0];
    if (primero) {
      formulario.elements.namedItem(primero).focus();
      return;
    }

    setGuardando(true);
    setError("");
    try {
      await guardar(datos);
      setDatos({});
      setEstadoImagen("");
      onSuccess();
    } catch (fallo) {
      setError(fallo instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." : fallo.message || "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card as="section" aria-labelledby={id + "-titulo"} className="p-5">
      <h2 id={id + "-titulo"} className="mb-4 text-3xl font-bold">Crear {tipo}</h2>
      <form noValidate onSubmit={enviar}>
        <fieldset disabled={guardando} className="grid min-w-0 gap-4">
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
          <VistaPreviaImagen
            mensajeId={id + "-imagen"}
            url={url}
            nombre={datos[nombre] || ""}
            estado={estadoImagen}
            onStatusChange={setEstadoImagen}
          />
        </fieldset>
        {error && <p role="alert" className="mb-3 text-sm text-error">{error}</p>}
        <Button type="submit" className="w-full" loading={guardando} disabled={estadoImagen === "cargando"}>
          Crear {tipo}
        </Button>
      </form>
    </Card>
  );
}
