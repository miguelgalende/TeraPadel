export function validarClave(clave) {
  if (!clave.trim()) return "Introduce la nueva contraseña.";
  if (clave.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (new TextEncoder().encode(clave).length > 72) return "La contraseña no puede superar 72 bytes en UTF-8.";
  return "";
}
