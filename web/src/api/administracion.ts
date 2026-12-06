// Archivo: web/src/api/administracion.ts
// ¿Para qué sirve? Centraliza la comunicación HTTP del panel de administración.
// ¿Qué hace? Envía solicitudes autenticadas al backend y normaliza la lectura de respuestas y errores.

const API = "/mobile/soporte";
const TIEMPO_MAXIMO_SOLICITUD_MS = 20_000;

/** Evita que una API sin respuesta deje una acción del panel cargando indefinidamente. */
async function fetchConTiempo<T>(
  url: string,
  opciones: RequestInit,
  procesarRespuesta: (respuesta: Response) => Promise<T>,
): Promise<T> {
  const controlador = new AbortController();
  const senalExterna = opciones.signal;
  let vencido = false;
  const cancelar = () => controlador.abort();

  if (senalExterna?.aborted) controlador.abort();
  else senalExterna?.addEventListener("abort", cancelar, { once: true });

  const temporizador = window.setTimeout(() => {
    vencido = true;
    controlador.abort();
  }, TIEMPO_MAXIMO_SOLICITUD_MS);

  try {
    // El límite cubre también la lectura del cuerpo, no solo la llegada de cabeceras.
    const respuesta = await fetch(url, {
      ...opciones,
      cache: opciones.cache ?? "no-store",
      signal: controlador.signal,
    });
    const resultado = await procesarRespuesta(respuesta);
    // Una capa consumidora puede manejar errores de parseo; verificamos igual si venció el plazo.
    if (vencido) {
      throw new Error("La API no respondió en 20 segundos. Verificá la conexión y volvé a intentar.");
    }
    return resultado;
  } catch (error) {
    if (vencido) {
      throw new Error("La API no respondió en 20 segundos. Verificá la conexión y volvé a intentar.");
    }
    throw error;
  } finally {
    window.clearTimeout(temporizador);
    senalExterna?.removeEventListener("abort", cancelar);
  }
}

/** Ejecuta una solicitud administrativa autenticada y devuelve la respuesta tipada. */
export async function solicitarApi<T>(
  ruta: string,
  token: string,
  opciones: RequestInit = {},
): Promise<T> {
  const encabezados = new Headers(opciones.headers);
  encabezados.set("X-Support-Admin-Token", token);

  if (opciones.body && !encabezados.has("Content-Type")) {
    encabezados.set("Content-Type", "application/json");
  }

  return fetchConTiempo<T>(
    `${API}${ruta}`,
    {
      ...opciones,
      headers: encabezados,
    },
    async (respuesta) => {
      const datos: unknown = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        const detalle = typeof datos === "object"
          && datos !== null
          && "detail" in datos
          && typeof datos.detail === "string"
          ? datos.detail
          : "No pudimos completar la operación.";
        const error = new Error(detalle) as Error & { status?: number };
        error.status = respuesta.status;
        throw error;
      }

      return datos as T;
    },
  );
}

/** Autentica al administrador y devuelve los datos de sesión emitidos por el backend. */
export async function iniciarSesionAdmin<T>(
  usuario: string,
  contrasena: string,
  codigoMfa: string,
): Promise<T> {
  return fetchConTiempo<T>(
    `${API}/admin/login`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usuario: usuario.trim(),
        contrasena,
        codigo_mfa: codigoMfa.trim() || undefined,
      }),
    },
    async (respuesta) => {
      const datos: unknown = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        const detalle = typeof datos === "object"
          && datos !== null
          && "detail" in datos
          && typeof datos.detail === "string"
          ? datos.detail
          : "No pudimos iniciar sesión.";
        throw new Error(detalle);
      }

      return datos as T;
    },
  );
}
