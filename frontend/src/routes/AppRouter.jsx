import { Component, lazy, Suspense } from "react";
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import useAuth from "../hooks/useAuth";
import LoginPage from "../features/auth/LoginPage";

const HomePage = lazy(() => import("../features/clubes/HomePage"));
const MiCuentaPage = lazy(() => import("../features/auth/MiCuentaPage"));
const RecuperacionPage = lazy(() => import("../features/auth/RecuperacionPage"));
const VerificacionPage = lazy(() => import("../features/auth/VerificacionPage"));
const PistaPage = lazy(() => import("../features/pistas/PistaPage"));
const ReservasPage = lazy(() => import("../features/reservas/ReservasPage"));
const PartidoPage = lazy(() => import("../features/reservas/PartidoPage"));
const PartidosAbiertosPage = lazy(() => import("../features/partidos/PartidosAbiertosPage"));
const AdminPanelPage = lazy(() => import("../features/admin/AdminPanelPage"));
const LegalPage = lazy(() => import("../components/layout/LegalPage"));

class ErrorPagina extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-24">
        <EmptyState
          title="No se pudo cargar esta página"
          action={<Button onClick={() => window.location.reload()}>Volver a cargar</Button>}
        />
      </div>
    );
  }
}

function ComprobacionSesion() {
  const { estado, reintentar } = useAuth();
  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-16 pt-24">
      {estado === "error" ? <EmptyState title="No se pudo comprobar tu sesión"
        action={<Button onClick={reintentar}>Reintentar</Button>} /> : <p role="status">Comprobando sesión…</p>}
    </div>
  );
}

function Inicio({ acceso = false }) {
  const { estado, user } = useAuth();
  if (user) return <Navigate to="/home" replace />;
  if (acceso || estado === "anonima") return <LoginPage acceso={acceso} />;
  return <ComprobacionSesion />;
}

function RutasPrivadas() {
  const { estado, user } = useAuth();
  if (estado === "anonima") return <Navigate to="/" replace />;
  return user ? <Outlet /> : <ComprobacionSesion />;
}

function Administracion() {
  const { user } = useAuth();
  return ["ADMIN", "CLUB_MANAGER"].includes(user.rolUsuario) ? <AdminPanelPage /> : <Navigate to="/home" replace />;
}

export default function AppRouter() {
  const { pathname } = useLocation();

  return (
    <ErrorPagina key={pathname}>
      <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-4 pb-16 pt-24">Cargando página…</p>}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/login" element={<Inicio acceso />} />
          <Route path="/verificar-correo" element={<VerificacionPage />} />
          <Route path="/recuperar-contrasena" element={<RecuperacionPage key="solicitar" />} />
          <Route path="/restablecer-contrasena" element={<RecuperacionPage key="restablecer" restablecer />} />
          <Route path="/aviso-legal" element={<LegalPage documento="aviso" />} />
          <Route path="/privacidad" element={<LegalPage documento="privacidad" />} />
          <Route path="/cookies" element={<LegalPage documento="cookies" />} />
          <Route path="/condiciones-de-uso" element={<LegalPage documento="condiciones" />} />
          <Route path="/ayuda" element={<LegalPage documento="ayuda" />} />
          <Route element={<RutasPrivadas />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/pista" element={<PistaPage />} />
            <Route path="/reservas" element={<ReservasPage />} />
            <Route path="/mi-cuenta" element={<MiCuentaPage />} />
            <Route path="/partido/:codigo" element={<PartidoPage />} />
            <Route path="/partidos-abiertos" element={<PartidosAbiertosPage />} />
            <Route path="/admin" element={<Administracion />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorPagina>
  );
}
