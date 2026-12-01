import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { reenviarVerificacion, verificarCorreo } from "../../services/authService";
import SolicitudEnlace from "./SolicitudEnlace";

const erroresEnlace = {
  400: "El enlace de verificación no es válido.",
  409: "Este enlace de verificación ya se usó. Puedes iniciar sesión.",
  410: "El enlace de verificación ha caducado.",
};

export default function VerificacionPage() {
  const { hash, state } = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [enviando, setEnviando] = useState(false);
  const [verificado, setVerificado] = useState(false);
  const [error, setError] = useState("");

  async function confirmar() {
    if (enviando) return;
    setEnviando(true);
    setError("");
    try {
      await verificarCorreo(token);
      setVerificado(true);
      navigate("/verificar-correo", { replace: true });
    } catch (fallo) {
      const estado = erroresEnlace[fallo.status];
      setError(estado || "No se pudo verificar el correo. Inténtalo de nuevo.");
      if (estado) navigate("/verificar-correo", { replace: true });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-24">
      <Card className="p-5 sm:p-7">
        <h1 className="text-4xl font-bold">Verificar correo</h1>
        {verificado && <p role="status" className="mt-4 text-exito">Tu cuenta está activa. Ya puedes iniciar sesión.</p>}
        {error && <p role="alert" className="mt-4 text-error">{error}</p>}
        {!verificado && (token ? (
          <Button className="mt-5" loading={enviando} onClick={confirmar}>Confirmar correo</Button>
        ) : (
          <SolicitudEnlace solicitar={reenviarVerificacion} emailInicial={state?.email}
            textoBoton="Reenviar correo de verificación"
            mensajeConfirmacion="Si hay una cuenta pendiente asociada a ese correo, recibirás un enlace." />
        ))}
        <Link to="/login" className="mt-4 inline-flex min-h-11 items-center underline">Iniciar sesión</Link>
      </Card>
    </div>
  );
}
