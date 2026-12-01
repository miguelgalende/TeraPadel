import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { logout, restablecerClave, solicitarRecuperacion } from "../../services/authService";
import SolicitudEnlace from "./SolicitudEnlace";
import { validarClave } from "./validarClave";

function NuevaContrasena() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [clave, setClave] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [visible, setVisible] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [errorConfirmacion, setErrorConfirmacion] = useState("");

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    const errorClave = validarClave(clave);
    const noCoinciden = clave !== confirmacion ? "Las contraseñas no coinciden." : "";
    setError(errorClave);
    setErrorConfirmacion(noCoinciden);
    if (errorClave || noCoinciden) return;

    setEnviando(true);
    try {
      await restablecerClave(token, clave);
      logout();
      navigate("/login", { replace: true, state: { contrasenaActualizada: true } });
    } catch (fallo) {
      setError(fallo instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." :
        fallo.detalles?.contraseñaUsuario || fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  const solicitarOtro = <Link className="underline" to="/recuperar-contrasena">Solicitar otro enlace</Link>;
  if (!token) return <p className="mt-4">Abre el enlace de recuperación del correo. {solicitarOtro}</p>;

  const tipo = visible ? "text" : "password";
  return (
    <form onSubmit={enviar} className="mt-5 space-y-4">
      <Input label="Nueva contraseña" type={tipo} autoComplete="new-password" required disabled={enviando}
        value={clave} onChange={(evento) => { setClave(evento.target.value); setError(""); setErrorConfirmacion(""); }}
        hint="Al menos 8 caracteres." />
      <Input label="Confirma la nueva contraseña" type={tipo} autoComplete="new-password" required disabled={enviando}
        value={confirmacion} error={errorConfirmacion}
        onChange={(evento) => { setConfirmacion(evento.target.value); setErrorConfirmacion(""); }} />
      <Button variant="ghost" disabled={enviando} onClick={() => setVisible((actual) => !actual)}>
        {visible ? "Ocultar contraseñas" : "Mostrar contraseñas"}
      </Button>
      {error && <p role="alert" className="text-error">{error}</p>}
      <Button type="submit" className="w-full" loading={enviando}>Guardar contraseña</Button>
      <p className="text-sm">{solicitarOtro}</p>
    </form>
  );
}

export default function RecuperacionPage({ restablecer = false }) {
  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-24">
      <Card className="p-5 sm:p-7">
        <h1 className="text-4xl font-bold">{restablecer ? "Nueva contraseña" : "Recuperar contraseña"}</h1>
        {restablecer ? <NuevaContrasena /> : <SolicitudEnlace solicitar={solicitarRecuperacion}
          textoBoton="Enviar enlace" mensajeConfirmacion="Si hay una cuenta asociada a ese correo, recibirás un enlace." />}
        <Link to="/login" className="mt-4 inline-flex min-h-11 items-center underline">Volver al login</Link>
      </Card>
    </div>
  );
}
