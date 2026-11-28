import { Link } from "react-router-dom";

const secciones = [
  {
    titulo: "TeraPadel",
    enlaces: [["/home", "Explorar clubes"], ["/reservas", "Mis reservas"], ["/ayuda", "Ayuda y contacto"]],
  },
  {
    titulo: "Información legal",
    enlaces: [
      ["/aviso-legal", "Aviso legal"],
      ["/condiciones-de-uso", "Condiciones de uso"],
      ["/privacidad", "Política de privacidad"],
      ["/cookies", "Política de cookies"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-white/15 bg-marca text-white">
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
          <div>
            <Link to="/home" className="inline-flex min-h-11 items-center rounded-control font-display text-3xl font-bold tracking-wide">TeraPadel</Link>
            <p className="mt-1 text-sm text-slate-200">Reservas de pistas de pádel</p>
          </div>
          <nav aria-label="Enlaces del pie de página" className="grid grid-cols-2 gap-4">
            {secciones.map(({ titulo, enlaces }) => (
              <div key={titulo}>
                <p className="mb-1 text-sm font-bold text-lima">{titulo}</p>
                <ul>
                  {enlaces.map(([ruta, texto]) => (
                    <li key={ruta}>
                      <Link to={ruta} className="inline-flex min-h-11 items-center rounded-control text-sm text-white underline decoration-white/50 underline-offset-4 hover:text-lima">
                        {texto}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="mt-5 border-t border-white/20 pt-5 text-sm text-slate-200">© {new Date().getFullYear()} Miguel Ángel Galende Verdes</p>
      </div>
    </footer>
  );
}
