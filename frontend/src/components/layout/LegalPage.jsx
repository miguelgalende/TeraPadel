import { Link } from "react-router-dom";

export default function LegalPage({ title }) {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-28 sm:px-6">
      <h1 className="font-display text-5xl font-bold">{title}</h1>
      <p className="mt-4 text-secundario">Contenido pendiente de publicación.</p>
      <Link to="/home" className="mt-6 inline-flex min-h-11 items-center rounded-control font-semibold underline underline-offset-4">
        Volver a explorar clubes
      </Link>
    </main>
  );
}
