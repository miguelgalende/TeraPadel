import { Link } from "react-router-dom";
import { FotoPortada } from "../../components/ui/FotoPortada";

export default function LoginPage() {
  return (
    <div className="bg-marca pt-16 text-white">
      <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-12 pt-8 sm:px-6 md:min-h-[65vh] md:grid-cols-2 lg:px-8">
        <div>
          <h1 className="text-5xl font-bold leading-none sm:text-6xl">Bienvenido</h1>
          <p className="mt-5 max-w-sm leading-relaxed text-slate-200">Encuentra tu club y reserva pista para tu próximo partido de pádel.</p>
          <Link to="/home" className="mt-6 inline-flex min-h-11 items-center rounded-control bg-lima px-5 text-sm font-semibold text-marca hover:bg-lima-hover">
            Explorar clubes
          </Link>
        </div>
        <FotoPortada className="aspect-[4/3] h-auto w-full rounded-panel object-cover sm:aspect-video" />
      </section>
    </div>
  );
}
