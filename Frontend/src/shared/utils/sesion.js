// Sesión guardada en este equipo: el token que identifica
// al usuario ante el servidor y sus datos para mostrar.

const CLAVE_TOKEN = "token";
const CLAVE_USUARIO = "usuario";

// Lo emite api.js cuando el servidor rechaza la sesión.
export const EVENTO_SESION_VENCIDA = "sesion-vencida";

export function obtenerToken() {
  return localStorage.getItem(CLAVE_TOKEN);
}

export function leerSesion() {
  try {
    const usuario = JSON.parse(
      localStorage.getItem(CLAVE_USUARIO)
    );

    return obtenerToken() && usuario ? usuario : null;
  } catch {
    return null;
  }
}

export function guardarSesion(token, usuario) {
  localStorage.setItem(CLAVE_TOKEN, token);
  guardarUsuario(usuario);
}

export function guardarUsuario(usuario) {
  localStorage.setItem(
    CLAVE_USUARIO,
    JSON.stringify(usuario)
  );
}

export function borrarSesion() {
  localStorage.removeItem(CLAVE_TOKEN);
  localStorage.removeItem(CLAVE_USUARIO);
}
