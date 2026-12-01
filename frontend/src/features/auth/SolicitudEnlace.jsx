import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

export default function SolicitudEnlace({ solicitar, textoBoton, mensajeConfirmacion, emailInicial = "" }) {
  const [email, setEmail] = useState(emailInicial);
  const [enviando, setEnviando] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [error, setError] = useState("");

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setError("");
    setEnviando(true);
    try {
      const resultado = await solicitar(email.trim());
      setConfirmacion(resultado?.message || mensajeConfirmacion);
    } catch (fallo) {
      setError(fallo instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." :
        fallo.detalles?.emailUsuario || fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  if (confirmacion) return <p role="status" className="mt-4 text-exito">{confirmacion}</p>;

  return (
    <form onSubmit={enviar} className="mt-5 space-y-4">
      <Input label="Correo electrónico" type="email" autoComplete="email" maxLength={254}
        required disabled={enviando} value={email} onChange={(evento) => setEmail(evento.target.value)} />
      {error && <p role="alert" className="text-error">{error}</p>}
      <Button type="submit" className="w-full" loading={enviando}>{textoBoton}</Button>
    </form>
  );
}
