// Archivo: web/src/api/portal.ts
/**
 * Cliente HTTP del portal web.
 * El portal consume los mismos contratos de la API modular que la app móvil;
 * esta capa solo gestiona transporte y renovación de sesión.
 */
const API_MOVIL = "/mobile";
const CLAVE_TOKEN = "rc_web_token";
const CLAVE_REFRESH = "rc_web_refresh";

interface CredencialesSesion {
  token: string;
  refresh_token: string;
}

let renovacionEnCurso: Promise<boolean> | null = null;

export function leerTokenSesion(): string | null {
  return window.sessionStorage.getItem(CLAVE_TOKEN);
}

function leerRefreshSesion(): string | null {
  return window.sessionStorage.getItem(CLAVE_REFRESH);
}

export function sesionGuardar(sesion: { token: string; refresh_token?: string }): void {
  window.sessionStorage.setItem(CLAVE_TOKEN, sesion.token);
  if (sesion.refresh_token) window.sessionStorage.setItem(CLAVE_REFRESH, sesion.refresh_token);
  else window.sessionStorage.removeItem(CLAVE_REFRESH);
}

export function sesionLimpiar(): void {
  window.sessionStorage.removeItem(CLAVE_TOKEN);
  window.sessionStorage.removeItem(CLAVE_REFRESH);
}

export async function respuestaJson<T>(respuesta: Response): Promise<T> {
  const datos: unknown = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const detalle = typeof datos === "object"
      && datos !== null
      && "detail" in datos
      && typeof datos.detail === "string"
      ? datos.detail
      : "No pudimos completar la operación.";
    throw new Error(detalle);
  }
  return datos as T;
}

/**
 * Comparte la rotación del refresh token entre las peticiones que vencen juntas.
 * Un error temporal del servidor conserva la sesión; solo 401/403 la invalida.
 */
function renovarSesionCompartida(): Promise<boolean> {
  if (!renovacionEnCurso) {
    const refreshUsado = leerRefreshSesion();
    if (!refreshUsado) return Promise.resolve(false);

    renovacionEnCurso = (async () => {
      const respuesta = await fetch(API_MOVIL + "/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshUsado }),
      });

      if (respuesta.status === 401 || respuesta.status === 403) {
        if (leerRefreshSesion() === refreshUsado) sesionLimpiar();
        return Boolean(leerTokenSesion());
      }

      const credenciales = await respuestaJson<CredencialesSesion>(respuesta);
      if (
        typeof credenciales.token !== "string"
        || !credenciales.token.trim()
        || typeof credenciales.refresh_token !== "string"
        || !credenciales.refresh_token.trim()
      ) {
        throw new Error("La API devolvió una renovación de sesión incompleta.");
      }

      // Si hubo un cierre o un nuevo ingreso mientras se renovaba, no pisamos
      // las credenciales más recientes con una respuesta de la sesión anterior.
      if (leerRefreshSesion() !== refreshUsado) return Boolean(leerTokenSesion());

      sesionGuardar(credenciales);
      return true;
    })().finally(() => {
      renovacionEnCurso = null;
    });
  }

  return renovacionEnCurso;
}

/** Ejecuta una operación y reintenta una sola vez tras renovar la sesión. */
export async function apiPortal<T>(
  ruta: string,
  opciones: RequestInit = {},
  reintentar = true,
): Promise<T> {
  const encabezados = new Headers(opciones.headers);
  encabezados.set("Accept", "application/json");
  if (opciones.body && !encabezados.has("Content-Type")) {
    encabezados.set("Content-Type", "application/json");
  }

  const tokenEnviado = leerTokenSesion();
  if (tokenEnviado) encabezados.set("Authorization", "Bearer " + tokenEnviado);

  const respuesta = await fetch(API_MOVIL + ruta, {
    ...opciones,
    headers: encabezados,
  });

  if (respuesta.status === 401 && reintentar) {
    const tokenActual = leerTokenSesion();
    // Otra petición ya renovó la sesión: reutilizamos el token nuevo en vez
    // de volver a consumir el refresh token rotativo.
    if (tokenActual && tokenActual !== tokenEnviado) {
      return apiPortal<T>(ruta, opciones, false);
    }

    const renovada = await renovarSesionCompartida();
    if (renovada) return apiPortal<T>(ruta, opciones, false);

    sesionLimpiar();
    window.dispatchEvent(new Event("rc-session-expired"));
  }

  return respuestaJson<T>(respuesta);
}

export { API_MOVIL };
