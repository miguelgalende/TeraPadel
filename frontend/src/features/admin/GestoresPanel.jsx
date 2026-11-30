import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { asignarGestor, listarUsuariosAdmin } from "../../services/adminService";

export default function GestoresPanel({ clubes }) {
  const [usuarios, setUsuarios] = useState(null);
  const [idUsuario, setIdUsuario] = useState("");
  const [seleccion, setSeleccion] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    listarUsuariosAdmin().then(
      (datos) => { if (vigente) setUsuarios(datos.filter((usuario) => usuario.rolUsuario !== "ADMIN")); },
      () => { if (vigente) setError("No se pudo cargar la lista de usuarios."); },
    );
    return () => { vigente = false; };
  }, [intento]);

  function elegir(id) {
    setIdUsuario(id);
    setSeleccion(usuarios.find((usuario) => usuario.idUsuario === id)?.clubesGestionados ?? []);
    setMensaje("");
    setError("");
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (!idUsuario || guardando) return;
    setGuardando(true);
    setError("");
    setMensaje("");
    try {
      const asignados = seleccion.filter((id) => clubes.some((club) => club.idClub === id));
      await asignarGestor(idUsuario, asignados);
      setUsuarios((lista) => lista.map((usuario) => usuario.idUsuario === idUsuario
        ? { ...usuario, clubesGestionados: asignados } : usuario));
      setMensaje(asignados.length ? "Permisos actualizados." : "Permisos de gestión retirados.");
    } catch (fallo) {
      setError(fallo.message || "No se pudieron guardar los permisos.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card as="section" aria-labelledby="titulo-gestores" className="space-y-4 border border-slate-200 p-5">
      <h2 id="titulo-gestores" className="text-3xl font-bold">Responsables de club</h2>
      <p className="text-sm text-secundario">Asigna clubes a una cuenta para que pueda gestionar sus pistas y reservas. Una selección vacía retira el acceso al panel.</p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {mensaje && <p role="status" className="text-sm text-exito">{mensaje}</p>}
      {!usuarios ? error ? <Button onClick={() => { setError(""); setIntento(intento + 1); }}>Reintentar</Button> : <p role="status">Cargando usuarios…</p> : (
        <form className="space-y-4" onSubmit={guardar}>
          <fieldset className="space-y-4" disabled={guardando}>
            <label className="block text-sm font-semibold">Usuario
              <select value={idUsuario} required onChange={(evento) => elegir(evento.target.value)} className="mt-1 block min-h-11 w-full rounded-control border border-borde bg-superficie px-3">
                <option value="">Selecciona un usuario</option>
                {usuarios.map((usuario) => <option key={usuario.idUsuario} value={usuario.idUsuario}>{usuario.nombreUsuario} · {usuario.emailUsuario}</option>)}
              </select>
            </label>
            {idUsuario && <fieldset className="space-y-2">
              <legend className="mb-2 font-semibold">Clubes asignados</legend>
              {clubes.map((club) => <label key={club.idClub} className="flex min-h-9 items-center gap-2">
                <input type="checkbox" checked={seleccion.includes(club.idClub)} onChange={(evento) => {
                  setSeleccion(evento.target.checked ? [...seleccion, club.idClub] : seleccion.filter((id) => id !== club.idClub));
                }} />
                {club.nombreClub}
              </label>)}
            </fieldset>}
          </fieldset>
          <Button type="submit" disabled={!idUsuario} loading={guardando}>Guardar permisos</Button>
        </form>
      )}
    </Card>
  );
}
