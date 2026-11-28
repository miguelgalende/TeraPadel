import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

import AppRouter from "./routes/AppRouter";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

export default function App() {
  const { pathname } = useLocation();
  const contenido = useRef(null);
  const rutaAnterior = useRef(pathname);

  useEffect(() => {
    document.documentElement.scrollTop = 0;
    if (rutaAnterior.current !== pathname) {
      contenido.current?.focus({ preventScroll: true });
      rutaAnterior.current = pathname;
    }
  }, [pathname]);

  return (
    <div className="min-h-screen bg-fondo flex flex-col">
      <Navbar />
      <main id="contenido-principal" ref={contenido} tabIndex={-1} className="min-w-0 flex-grow">
        <AppRouter />
      </main>
      <Footer />
    </div>
  );
}
