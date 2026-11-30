import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "../features/auth/LoginPage";
import RecuperacionPage from "../features/auth/RecuperacionPage";
import HomePage from "../features/clubes/HomePage";
import PistaPage from "../features/pistas/PistaPage";
import ReservasPage from "../features/reservas/ReservasPage";
import AdminPanelPage from "../features/admin/AdminPanelPage";
import LegalPage from "../components/layout/LegalPage";

function PrivateAdminRoute({ children }) {
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  if (!usuario || usuario.rolUsuario !== "ADMIN") {
    return <Navigate to="/home" />;
  }
  return children;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/recuperar-contrasena" element={<RecuperacionPage key="solicitar" />} />
      <Route path="/restablecer-contrasena" element={<RecuperacionPage key="restablecer" restablecer />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/pista" element={<PistaPage />} />
      <Route path="/reservas" element={<ReservasPage />} />
      <Route path="/aviso-legal" element={<LegalPage documento="aviso" />} />
      <Route path="/privacidad" element={<LegalPage documento="privacidad" />} />
      <Route path="/cookies" element={<LegalPage documento="cookies" />} />
      <Route path="/condiciones-de-uso" element={<LegalPage documento="condiciones" />} />
      <Route path="/ayuda" element={<LegalPage documento="ayuda" />} />
      <Route
        path="/admin"
        element={
          <PrivateAdminRoute>
            <AdminPanelPage />
          </PrivateAdminRoute>
        }
      />
    </Routes>
  );
}
