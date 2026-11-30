import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { restablecerClave, solicitarRecuperacion } from "../../services/authService";

export default function RecuperacionPage({ restablecer = false }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [valor, setValor] = useState("");
  const [visible, setVisible] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setError("");
    setEnviando(true);
    try {
      if (restablecer) {
        await restablecerClave(token, valor);
        setValor("");
        setMensaje("Contraseña actualizada. Ya puedes iniciar sesión.");
        navigate("/restablecer-contrasena", { replace: true });
      } else {
        await solicitarRecuperacion(valor.trim());
        setMensaje("Si el correo está registrado, recibirás un enlace válido durante 30 minutos.");
      }
    } catch (fallo) {
      setError(fallo instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." : fallo.message || "No se pudo completar la solicitud.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-24">
      <Card className="p-5 sm:p-7">
        <h1 className="text-4xl font-bold">{restablecer ? "Nueva contraseña" : "Recuperar contraseña"}</h1>
        {mensaje ? <p role="status" className="mt-4 text-exito">{mensaje}</p> : restablecer && !token ? (
          <p className="mt-4">Abre el enlace de recuperación del correo o <Link className="underline" to="/recuperar-contrasena">solicita otro enlace</Link>.</p>
        ) : (
          <form onSubmit={enviar} className="mt-5 space-y-4">
            <Input
              label={restablecer ? "Nueva contraseña" : "Correo electrónico"}
              type={restablecer ? (visible ? "text" : "password") : "email"}
              autoComplete={restablecer ? "new-password" : "email"}
              minLength={restablecer ? 8 : undefined}
              maxLength={restablecer ? 72 : 254}
              required disabled={enviando} value={valor}
              onChange={(evento) => setValor(evento.target.value)}
              hint={restablecer ? "Al menos 8 caracteres." : undefined}
            />
            {restablecer && <Button variant="ghost" disabled={enviando} onClick={() => setVisible((actual) => !actual)}>
              {visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            </Button>}
            {error && <p role="alert" className="text-error">{error}</p>}
            <Button type="submit" className="w-full" loading={enviando}>
              {restablecer ? "Guardar contraseña" : "Enviar enlace"}
            </Button>
          </form>
        )}
        <Link to="/" className="mt-4 inline-flex min-h-11 items-center underline">Volver al inicio</Link>
      </Card>
    </div>
  );
}
