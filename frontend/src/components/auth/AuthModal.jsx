import { useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth";
import { validarClave } from "../../features/auth/validarClave";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";

const perfil = [
  { name: "nombreUsuario", label: "Nombre", autoComplete: "given-name", required: true },
  { name: "apellidosUsuario", label: "Apellidos", autoComplete: "family-name" },
  { name: "telefonoUsuario", label: "Teléfono (opcional)", autoComplete: "tel", type: "tel", pattern: "[0-9+ ]{9,15}" },
];

const correo = { name: "emailUsuario", label: "Correo electrónico", type: "email", autoComplete: "email", required: true };
const clave = { name: "contraseñaUsuario", label: "Contraseña", autoComplete: "current-password", required: true };

function validar(campo, control, registro) {
  if (campo.required && !control.value.trim()) return "Completa este campo.";
  if (control.validity.typeMismatch) return "Escribe un correo electrónico válido.";
  if (control.validity.patternMismatch) return "Introduce entre 9 y 15 caracteres. Puedes usar números, espacios y +.";
  if (registro && campo.name === clave.name) return validarClave(control.value);
  return "";
}

export default function AuthModal({ registro = false, onClose, navigate, aviso }) {
  const { login, register } = useAuth();
  const [visible, setVisible] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState("");
  const [correoPendiente, setCorreoPendiente] = useState("");
  const [registroCompleto, setRegistroCompleto] = useState(false);
  const campos = registro ? [...perfil, correo, { ...clave, autoComplete: "new-password" }] : [correo, clave];

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    const formulario = evento.currentTarget;
    const erroresLocales = {};
    const datos = {};
    campos.forEach((campo) => {
      const control = formulario.elements.namedItem(campo.name);
      const error = validar(campo, control, registro);
      if (error) erroresLocales[campo.name] = error;
      datos[campo.name] = control.value;
    });
    setMensaje("");
    setCorreoPendiente("");
    setErrores(erroresLocales);
    const primerError = Object.keys(erroresLocales)[0];
    if (primerError) {
      formulario.elements.namedItem(primerError).focus();
      return;
    }

    setEnviando(true);
    try {
      if (registro) {
        await register(datos);
        setCorreoPendiente(datos.emailUsuario);
        setRegistroCompleto(true);
      } else {
        await login(datos);
        onClose();
        navigate("/home");
      }
    } catch (error) {
      if (!registro && error.status === 403) setCorreoPendiente(datos.emailUsuario);
      setErrores(error.detalles || {});
      setMensaje(error.detalles ? "Revisa los campos indicados." :
        error instanceof TypeError ? "No se pudo conectar. Inténtalo de nuevo." :
          error.message || "No se pudo completar la solicitud.");
    } finally {
      setEnviando(false);
    }
  }

  function propiedades(campo) {
    return {
      ...campo,
      error: errores[campo.name],
      onBlur: (evento) => {
        const error = validar(campo, evento.currentTarget, registro);
        if (error && evento.currentTarget.value) {
          setErrores((actuales) => ({ ...actuales, [campo.name]: error }));
        }
      },
      onChange: () => {
        setErrores((actuales) => ({ ...actuales, [campo.name]: "" }));
        setMensaje("");
        setCorreoPendiente("");
      },
    };
  }

  return (
    <Modal
      title={registro ? "Crea tu cuenta" : "Iniciar sesión"}
      description={registro ? "Crea una cuenta para reservar pistas y gestionar tus reservas." : "Accede para reservar pistas y consultar tus reservas."}
      onClose={onClose}
      closeDisabled={enviando}
    >
      {aviso && <p role="status" className="mb-4 text-sm text-exito">{aviso}</p>}
      {registroCompleto ? <p role="status" className="text-exito">Revisa tu correo para activar tu cuenta</p> :
      <form noValidate onSubmit={enviar}>
        <fieldset disabled={enviando} className={`grid min-w-0 grid-cols-2 ${registro ? "gap-3" : "gap-4"}`}>
          {campos.slice(0, -1).map((campo, indice) => (
            <div key={campo.name} className={registro && indice < 2 ? "col-span-2 min-w-0 min-[360px]:col-span-1" : "col-span-2 min-w-0"}>
              <Input {...propiedades(campo)} />
            </div>
          ))}
          <div className="col-span-2 min-w-0">
            <Input {...propiedades(campos.at(-1))} type={visible ? "text" : "password"} hint={registro ? "Al menos 8 caracteres." : undefined}
              accion={registro ? (
                <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setVisible((actual) => !actual)}
                  className="grid size-11 shrink-0 place-items-center rounded-control text-marca hover:bg-fondo focus-visible:-outline-offset-2">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
                    strokeLinecap="round" strokeLinejoin="round" className="size-5">
                    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                    {visible && <path d="m3 3 18 18" />}
                  </svg>
                </button>
              ) : undefined} />
          </div>
          {!registro && <Button variant="ghost" className="col-span-2 justify-self-start" onClick={() => setVisible((actual) => !actual)}>
            {visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          </Button>}
        </fieldset>
        {mensaje && <p role="alert" className="mt-3 rounded-control bg-red-50 p-3 text-sm text-error">{mensaje}</p>}
        <Button type="submit" loading={enviando} className="mt-4 w-full">
          {registro ? "Crear cuenta" : "Entrar"}
        </Button>
        {!registro && !enviando && process.env.REACT_APP_DEMO_PUBLICA !== "true" && <Link to="/recuperar-contrasena" onClick={onClose} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
          ¿Has olvidado tu contraseña?
        </Link>}
      </form>}
      {correoPendiente && <Link to="/verificar-correo" state={{ email: correoPendiente }} onClick={onClose}
        className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
        Reenviar correo de verificación
      </Link>}
    </Modal>
  );
}
