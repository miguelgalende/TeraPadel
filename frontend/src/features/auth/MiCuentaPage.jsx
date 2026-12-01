import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/api";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import useAuth from "../../hooks/useAuth";

const campos = [
  { name: "nombreUsuario", label: "Nombre", autoComplete: "given-name", required: true },
  { name: "apellidosUsuario", label: "Apellidos", autoComplete: "family-name" },
  { name: "dniUsuario", label: "DNI", autoComplete: "off", maxLength: 9, pattern: "[0-9]{8}[A-Za-z]", hint: "Opcional. Ocho dígitos y una letra." },
  { name: "telefonoUsuario", label: "Teléfono", autoComplete: "tel", type: "tel", pattern: "[0-9+ ]{9,15}" },
];
const rutaPerfil = "/usuarios/perfil";

export default function MiCuentaPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState(null);
  const [edicion, setEdicion] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errores, setErrores] = useState({});
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const consulta = new AbortController();
    api(rutaPerfil, { signal: consulta.signal }).then((datos) => {
      if (!consulta.signal.aborted) setPerfil(datos);
    }).catch((fallo) => {
      if (!consulta.signal.aborted) setError(fallo.message || "No se pudo consultar tu perfil.");
    });
    return () => consulta.abort();
  }, [intento]);

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError("");
    setErrores({});
    try {
      const datos = await api(rutaPerfil, { method: "PUT", body: JSON.stringify(edicion) });
      setPerfil(datos);
      setEdicion(null);
      setAviso("Datos guardados.");
    } catch (fallo) {
      setErrores(fallo.detalles || {});
      setError(fallo.detalles ? "Revisa los campos indicados." : fallo.message || "No se pudieron guardar tus datos.");
    } finally {
      setGuardando(false);
    }
  }

  function editar() {
    setAviso("");
    setEdicion(Object.fromEntries(campos.map(({ name }) => [name, perfil[name] || ""])));
  }

  function cancelar() {
    setError("");
    setErrores({});
    setEdicion(null);
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-14 pt-24 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-5xl font-bold">Mi cuenta</h1>
        <Button variant="danger" onClick={() => { logout(); navigate("/", { replace: true }); }}>Cerrar sesión</Button>
      </div>
      <Card className="border border-slate-200 p-5 sm:p-8">
        <h2 className="mb-4 text-3xl font-bold">Datos personales</h2>
        {error && <p role="alert" className="mb-4 text-sm text-error">{error}</p>}
        {!perfil && (error ? <Button onClick={() => { setError(""); setIntento((i) => i + 1); }}>Reintentar</Button> :
          <p role="status">Cargando tus datos…</p>)}
        {perfil && (edicion ? (
          <form onSubmit={guardar}>
            <fieldset disabled={guardando} className="grid gap-4 sm:grid-cols-2">
              {campos.map((campo) => <Input key={campo.name} {...campo} value={edicion[campo.name]}
                error={errores[campo.name]} onChange={(evento) => {
                  const valor = evento.target.value;
                  setEdicion((actual) => ({ ...actual, [campo.name]: valor }));
                }} />)}
            </fieldset>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button type="submit" loading={guardando}>Guardar cambios</Button>
              <Button variant="ghost" disabled={guardando} onClick={cancelar}>Cancelar</Button>
            </div>
          </form>
        ) : (
          <>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {[...campos, { name: "emailUsuario", label: "Correo electrónico" }].map(({ name, label }) => (
                <div key={name}>
                  <dt className="text-sm font-semibold text-secundario">{label}</dt>
                  <dd className="mt-1 break-words">{perfil[name] || "Sin indicar"}</dd>
                </div>
              ))}
            </dl>
            {process.env.REACT_APP_DEMO_PUBLICA !== "true" && (
              <Button className="mt-5" variant="secondary" onClick={editar}>Editar datos</Button>
            )}
          </>
        ))}
        {aviso && <p role="status" className="mt-4 text-sm text-exito">{aviso}</p>}
      </Card>
    </div>
  );
}
