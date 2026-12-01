import { useLocation, useNavigate } from "react-router-dom";
import LoginModal from "../../components/auth/LoginModal";
import { FotoPortada } from "../../components/ui/FotoPortada";

export default function LoginPage({ acceso = false }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  return (
    <section className="flex flex-1 items-center bg-marca pb-12 pt-24 text-white md:pb-16 md:pt-28">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 sm:px-6 md:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <h1 className="text-5xl font-bold leading-[0.95] sm:text-6xl lg:text-7xl">
            Tu próxima pista{" "}<span className="block text-lima">te espera</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-slate-200 sm:text-lg">
            Accede para consultar horarios y reservar tu próximo partido de pádel.
          </p>
        </div>
        <FotoPortada className="aspect-[4/3] h-auto w-full rounded-panel object-cover sm:aspect-video" />
      </div>
      {acceso && <LoginModal aviso={state?.contrasenaActualizada ? "Contraseña actualizada. Ya puedes iniciar sesión." : undefined}
        onClose={() => navigate("/", { replace: true })} navigate={navigate} />}
    </section>
  );
}
