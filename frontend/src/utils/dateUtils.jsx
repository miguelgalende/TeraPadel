const fechaLarga = new Intl.DateTimeFormat("es-ES", { dateStyle: "full" });

export function fechaLocal(fecha = new Date()) {
  return [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("-");
}

export function formatearFecha(dia) {
  return dia ? fechaLarga.format(new Date(dia + "T12:00:00")) : "";
}

export function finDelBloque(dia, hora) {
  // Se calcula sobre la fecha y hora civil que recibe la API.
  const inicio = new Date(dia + "T" + hora + ":00Z");
  inicio.setUTCMinutes(inicio.getUTCMinutes() + 30);
  return inicio.toISOString().slice(0, 19);
}

export function intervalo(inicio, fin) {
  const horas = inicio.slice(11, 16) + " – " + fin.slice(11, 16);
  return inicio.slice(0, 10) === fin.slice(0, 10) ? horas : horas + " (día siguiente)";
}
