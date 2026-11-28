import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import AppRouter from "./routes/AppRouter";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [pathname]);

  return (
    <div className="min-h-screen bg-fondo flex flex-col">
      <Navbar />
      <div id="contenido-principal" tabIndex={-1} className="flex-grow">
        <AppRouter />
      </div>
      <Footer />
    </div>
  );
}
