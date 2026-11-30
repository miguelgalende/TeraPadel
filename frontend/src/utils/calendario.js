const zona = "Europe/Madrid";
const zonaHoraria = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
  "BEGIN:DAYLIGHT", "DTSTART:19960331T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "END:DAYLIGHT",
  "BEGIN:STANDARD", "DTSTART:19961027T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "END:STANDARD", "END:VTIMEZONE",
];

function texto(valor) {
  return String(valor ?? "").replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
}

function fechaIcs(valor) {
  return valor.slice(0, 19).replace(/[-:]/g, "");
}

function plegar(linea) {
  const encoder = new TextEncoder();
  let longitud = 0;
  let resultado = "";
  for (const caracter of linea) {
    const bytes = encoder.encode(caracter).length;
    if (longitud + bytes > 75) {
      resultado += "\r\n ";
      longitud = 1;
    }
    resultado += caracter;
    longitud += bytes;
  }
  return resultado;
}

export function descargarCalendario(reserva, pista, club) {
  const lugar = [club?.nombreClub, club?.direccionClub].filter(Boolean).join(" · ");
  const lineas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TeraPadel//Reservas//ES", "CALSCALE:GREGORIAN",
    ...zonaHoraria, "BEGIN:VEVENT",
    "UID:" + texto(reserva.idReserva || reserva.idPista + "-" + reserva.inicioReserva) + "@terapadel.local",
    "DTSTAMP:" + fechaIcs(new Date().toISOString()) + "Z",
    "DTSTART;TZID=" + zona + ":" + fechaIcs(reserva.inicioReserva),
    "DTEND;TZID=" + zona + ":" + fechaIcs(reserva.finReserva),
    "SUMMARY:" + texto("Pádel · " + (pista?.nombrePista || "Reserva TeraPadel")),
    "LOCATION:" + texto(lugar), "END:VEVENT", "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lineas.map(plegar).join("\r\n"), "\r\n"], { type: "text/calendar;charset=utf-8" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "terapadel-" + reserva.inicioReserva.slice(0, 10) + ".ics";
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
}
