import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-white/15 bg-marca text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <Link to="/home" className="rounded-control font-display text-3xl font-bold tracking-wide">TeraPadel</Link>
          <p className="mt-2 text-sm text-slate-200">© {new Date().getFullYear()} Miguel Ángel Galende Verdes</p>
        </div>
        <nav aria-label="Información legal" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link to="/aviso-legal" className="flex min-h-11 items-center rounded-control text-sm underline decoration-white/50 underline-offset-4 hover:text-lima">
            Aviso legal
          </Link>
          <Link to="/privacidad" className="flex min-h-11 items-center rounded-control text-sm underline decoration-white/50 underline-offset-4 hover:text-lima">
            Política de privacidad
          </Link>
        </nav>
      </div>
    </footer>
  );
}
