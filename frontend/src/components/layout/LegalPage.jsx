import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth";

const correo = process.env.REACT_APP_CONTACTO_PUBLICO?.trim();
const estiloEnlace = "font-semibold underline underline-offset-4";

function CorreoPublico() {
  return correo
    ? <a className={estiloEnlace} href={"mailto:" + correo}>{correo}</a>
    : <span>El correo de contacto de esta instalación está pendiente de publicación.</span>;
}

function EnlaceApp({ to, children }) {
  const { user } = useAuth();
  return user ? <Link className={estiloEnlace} to={to}>{children}</Link> : <strong>{children}</strong>;
}

const documentos = {
  aviso: {
    titulo: "Aviso legal",
    introduccion: "TeraPadel es un proyecto académico de Miguel Ángel Galende Verdes para la gestión de reservas de pistas de pádel.",
    bloques: [
      ["Identificación y contacto", <p>Autor del proyecto original: Miguel Ángel Galende Verdes. <CorreoPublico /></p>],
      ["Alcance del servicio", <p>El catálogo permite consultar clubes, pistas y horarios. La cuenta permite confirmar reservas y consultar las reservas asociadas. La disponibilidad puede cambiar mientras se consulta un horario.</p>],
      ["Documentos relacionados", <p>Consulta las <Link className={estiloEnlace} to="/condiciones-de-uso">condiciones de uso</Link> y la <Link className={estiloEnlace} to="/privacidad">política de privacidad</Link> para conocer cómo funciona el servicio.</p>],
    ],
  },
  privacidad: {
    titulo: "Política de privacidad",
    introduccion: "Esta página describe los datos que maneja la aplicación y para qué se usan.",
    bloques: [
      ["Responsable y contacto", <p>La persona o entidad que opera esta instalación debe facilitar sus datos de contacto para las consultas de privacidad. <CorreoPublico /></p>],
      ["Cuenta y reservas", <p>Al registrarte se usan tu nombre, correo electrónico y contraseña, además de los apellidos y teléfono si los facilitas. Puedes guardar tu DNI de forma opcional para consultarlo y actualizarlo en tu perfil. La contraseña se guarda con hash. Al reservar, la aplicación guarda la cuenta asociada, la pista, las fechas y el estado. Estos datos se utilizan para gestionar tu cuenta y prestar el servicio de reservas.</p>],
      ["Conservación y acceso", <p>El cierre de sesión borra los datos de sesión del navegador. La cuenta y las reservas guardadas en el servidor se gestionan por separado. La aplicación no fija un plazo automático de borrado. La administración dispone de acceso a los datos necesarios para gestionar el servicio.</p>],
      ["Recursos externos", <p>Al consultar el catálogo, el navegador puede descargar fotos desde los servidores indicados por la administración. Esos proveedores reciben datos técnicos de la conexión, como la dirección IP. Su tratamiento depende de cada proveedor.</p>],
      ["Derechos sobre tus datos", <p>Puedes solicitar acceso, rectificación, supresión, limitación, oposición y portabilidad cuando proceda. Para una consulta de privacidad, utiliza el contacto del responsable del servicio. También puedes dirigirte a la <a className={estiloEnlace} href="https://www.aepd.es/">Agencia Española de Protección de Datos</a>.</p>],
    ],
  },
  cookies: {
    titulo: "Política de cookies y almacenamiento",
    introduccion: "TeraPadel utiliza almacenamiento local del navegador para mantener la sesión iniciada. La aplicación no incluye cookies de analítica ni publicidad.",
    bloques: [
      ["Qué se guarda en tu navegador", (
        <dl className="grid gap-3">
          <div><dt className="font-semibold">token</dt><dd>Identificador de autenticación que se envía a la API al usar funciones que requieren una cuenta.</dd></div>
          <div><dt className="font-semibold">usuario</dt><dd>Datos del perfil que la interfaz utiliza para mostrar la cuenta y sus opciones.</dd></div>
          <div><dt className="font-semibold">terapadel-favoritos</dt><dd>Identificadores de los clubes que marcas como favoritos. Puedes quitarlos desde el catálogo.</dd></div>
        </dl>
      )],
      ["Cómo eliminar estos datos", <p>La sesión se borra al cerrarla o cuando la aplicación detecta que ha caducado. Los favoritos se conservan en este navegador entre visitas y puedes desmarcarlos en el catálogo. Los ajustes del navegador permiten borrar todos los datos del sitio.</p>],
      ["Recursos de terceros", <p>El catálogo puede solicitar fotografías externas a sus proveedores. Para más información sobre esas conexiones, consulta la <Link className={estiloEnlace} to="/privacidad">política de privacidad</Link>.</p>],
    ],
  },
  condiciones: {
    titulo: "Condiciones de uso",
    introduccion: "Inicia sesión para consultar el catálogo, confirmar una reserva y ver tus reservas.",
    bloques: [
      ["Cuenta", <p>Utiliza datos correctos y mantén tu contraseña en privado. Cierra sesión al terminar si utilizas un equipo compartido.</p>],
      ["Reserva y cancelación", <p>Comprueba la pista, el día y el horario antes de confirmar. Una selección de horas no bloquea la pista hasta que la aplicación confirma la reserva. Puedes consultar tus reservas y cancelar una reserva próxima desde <EnlaceApp to="/reservas">Mis reservas</EnlaceApp>.</p>],
      ["Uso del servicio", <p>Reserva las franjas que vayas a utilizar y cancela si tus planes cambian. Para las normas de acceso y uso de una instalación, consulta con el club.</p>],
    ],
  },
  ayuda: {
    titulo: "Ayuda y contacto",
    introduccion: "Consulta cómo reservar, cancelar o comunicar un problema.",
    bloques: [
      ["Cómo reservar", <p>En <EnlaceApp to="/home">Explorar clubes</EnlaceApp>, elige un club y una pista. Selecciona fecha y horario y comprueba el resumen antes de confirmar.</p>],
      ["Cómo cancelar", <p>En <EnlaceApp to="/reservas">Mis reservas</EnlaceApp>, busca la reserva en Próximas, pulsa «Cancelar reserva» y confirma la acción.</p>],
      ["Contacto", <p><CorreoPublico /> Si comunicas una incidencia técnica, incluye la pantalla y el mensaje de error. Evita compartir contraseñas, tokens o datos de otras personas.</p>],
    ],
  },
};

export default function LegalPage({ documento }) {
  const { titulo, introduccion, bloques } = documentos[documento];
  const { user } = useAuth();

  return (
    <article className="mx-auto max-w-3xl px-4 pb-16 pt-24 sm:px-6">
      <h1 className="text-4xl font-bold sm:text-5xl">{titulo}</h1>
      <p className="mt-4 text-lg leading-relaxed text-secundario">{introduccion}</p>
      <div className="mt-7 space-y-6 rounded-panel bg-superficie p-5 shadow-tarjeta sm:p-8">
        {bloques.map(([subtitulo, contenido]) => (
          <section key={subtitulo}>
            <h2 className="mb-2 text-2xl font-bold">{subtitulo}</h2>
            <div className="break-words leading-relaxed text-secundario">{contenido}</div>
          </section>
        ))}
      </div>
      <Link to={user ? "/home" : "/"} className="mt-6 inline-flex min-h-11 items-center rounded-control font-semibold underline underline-offset-4">
        {user ? "Volver a explorar clubes" : "Volver a la portada"}
      </Link>
    </article>
  );
}
