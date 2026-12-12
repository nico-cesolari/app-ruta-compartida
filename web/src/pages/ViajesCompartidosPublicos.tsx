// Archivo: web/src/pages/ViajesCompartidosPublicos.tsx
import { useEffect, useMemo, useState } from "react";
import LogoRutaCompartida from "../components/LogoRutaCompartida";
import "./ViajesCompartidosPublicos.css";

interface ViajeCompartido {
  id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_salida_local?: string | null;
  asientos_totales: number;
  asientos_disponibles: number;
  precio_por_asiento: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  descripcion?: string;
  conductor_nombre: string;
  conductor_foto?: string | null;
  conductor_viajes?: number;
  conductor_verificado?: boolean | number;
  valoracion?: number | null;
  vehiculo_marca_modelo?: string | null;
  vehiculo_anio?: number | null;
  vehiculo_color?: string | null;
  estado: "publicado" | "completo";
}

function detectarTelefono(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent));
}

function fechaLegible(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "Fecha a confirmar";
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Cordoba",
  }).format(fecha);
}

function precioLegible(viaje: ViajeCompartido): string {
  const codigo = (viaje.moneda_codigo || "ARS").toUpperCase();
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: codigo,
      maximumFractionDigits: viaje.moneda_decimales ?? 0,
    }).format(viaje.precio_por_asiento);
  } catch {
    return `${viaje.moneda_simbolo || "$"} ${Math.round(viaje.precio_por_asiento).toLocaleString("es-AR")}`;
  }
}

function obtenerIds(): string[] {
  const valor = new URLSearchParams(window.location.search).get("ids") || "";
  return [...new Set(valor.split(",").map(id => id.trim()).filter(id => id.length > 0 && id.length <= 128))]
    .slice(0, 8);
}

function URLApp(ids: string[]): string {
  return `rutacompartida://viajes-compartidos?ids=${encodeURIComponent(ids.join(","))}`;
}

export default function ViajesCompartidosPublicos({ codigo = null }: { codigo?: string | null }) {
  const ids = useMemo(obtenerIds, []);
  const esTelefono = useMemo(detectarTelefono, []);
  const [verEnWeb, setVerEnWeb] = useState(!esTelefono);
  const [viajes, setViajes] = useState<ViajeCompartido[]>([]);
  const [modoPiloto, setModoPiloto] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);
  const idsParaAbrirEnApp = codigo ? viajes.map(viaje => viaje.id) : ids;

  useEffect(() => {
    document.title = "Viajes compartidos | Ruta Compartida";
  }, []);

  useEffect(() => {
    let vigente = true;
    fetch("/mobile/piloto/estado", { cache: "no-store" })
      .then(respuesta => respuesta.ok ? respuesta.json() : Promise.reject(new Error("Estado piloto no disponible.")))
      .then((estado: { modo_piloto?: boolean }) => {
        if (vigente) setModoPiloto(estado.modo_piloto !== false);
      })
      .catch(() => {
        // Ante una caída del endpoint, se muestran los recorridos como muestra.
        if (vigente) setModoPiloto(true);
      });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    if (!codigo && (!verEnWeb || ids.length === 0)) return;
    const controlador = new AbortController();
    setCargando(true);
    setError("");
    setViajes([]);

    const url = codigo
      ? `/mobile/viajes/compartidos/codigo/${encodeURIComponent(codigo)}`
      : `/mobile/viajes/compartidos?${ids.map(id => `ids=${encodeURIComponent(id)}`).join("&")}`;
    fetch(url, {
      headers: { Accept: "application/json" },
      signal: controlador.signal,
    })
      .then(async respuesta => {
        const datos = await respuesta.json().catch(() => ({})) as {
          viajes?: ViajeCompartido[];
          viaje?: ViajeCompartido;
          detail?: string;
        };
        if (!respuesta.ok) throw new Error(datos.detail || "No pudimos cargar el viaje compartido.");
        const lista = codigo
          ? datos.viaje ? [datos.viaje] : []
          : Array.isArray(datos.viajes) ? datos.viajes : [];
        setViajes(lista);
      })
      .catch(fallo => {
        if (!controlador.signal.aborted) {
          setError(fallo instanceof Error ? fallo.message : "No pudimos cargar los viajes.");
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargando(false);
      });
    return () => controlador.abort();
  }, [codigo, ids, verEnWeb]);

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setEnlaceCopiado(true);
    } catch {
      setError("No se pudo copiar el enlace. Copialo desde la barra del navegador.");
    }
  }

  if (ids.length === 0 && !codigo) {
    return (
      <main className="shared-trips-page">
        <div className="shared-trips-shell">
          <a className="shared-trips-brand" href="/"><LogoRutaCompartida decorative /><span>Ruta Compartida</span></a>
          <section className="shared-trips-empty">
            <span className="shared-trips-symbol" aria-hidden="true">↗</span>
            <h1>Este enlace no contiene viajes</h1>
            <p>Pedile al conductor que vuelva a compartir el recorrido.</p>
            <a className="shared-trips-primary" href="/">Ir a Ruta Compartida</a>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="shared-trips-page">
      <div className="shared-trips-shell">
        <a className="shared-trips-brand" href="/" aria-label="Ruta Compartida, inicio">
          <LogoRutaCompartida decorative /><span>Ruta Compartida</span>
        </a>

        {!verEnWeb ? (
          <section className="shared-trips-choice">
            <div className="shared-trips-choice-mark"><LogoRutaCompartida decorative /></div>
            <span className="shared-trips-eyebrow">TE COMPARTIERON {codigo || ids.length === 1 ? "UN VIAJE" : `${ids.length} VIAJES`}</span>
            <h1>¿Cómo querés abrirlos?</h1>
            <p>Elegí dónde ver los recorridos y sus detalles.</p>
            {codigo && cargando ? <div className="shared-trips-loading"><span />Verificando el viaje…</div> : null}
            {error ? <div className="shared-trips-error" role="alert">{error}</div> : null}
            {idsParaAbrirEnApp.length > 0 ? (
              <a className="shared-trips-primary" href={URLApp(idsParaAbrirEnApp)}>
                <span aria-hidden="true">▣</span> Abrir en la app
              </a>
            ) : null}
            <button className="shared-trips-secondary" type="button" onClick={() => setVerEnWeb(true)}>
              Continuar en la web
            </button>
            <small>Si no tenés la app instalada, podés continuar desde el navegador.</small>
          </section>
        ) : (
          <>
            <header className="shared-trips-heading">
              <span className="shared-trips-eyebrow">RUTA COMPARTIDA</span>
              <h1>{viajes.length === 1 ? "Un viaje para vos" : "Viajes para compartir camino"}</h1>
              <p>{viajes.length === 1 ? "Estos son los detalles del recorrido que te compartieron." : "Revisá los recorridos que te compartieron y elegí el que te sirva."}</p>
              <button className="shared-trips-copy" type="button" onClick={() => void copiarEnlace()}>
                {enlaceCopiado ? "✓ Enlace copiado" : "Copiar enlace"}
              </button>
            </header>

            {modoPiloto ? <div className="shared-trips-pilot-notice">
              <strong>RECORRIDO DE MUESTRA</strong>
              <span>Estás viendo datos ficticios de la etapa piloto. No es una oferta real y no se pueden solicitar plazas.</span>
            </div> : null}
            {cargando ? <div className="shared-trips-loading"><span />Cargando viajes…</div> : null}
            {error ? <div className="shared-trips-error" role="alert">{error}</div> : null}
            {!cargando && !error && viajes.length === 0 ? (
              <section className="shared-trips-empty">
                <span className="shared-trips-symbol" aria-hidden="true">⌁</span>
                <h2>Estos viajes ya no están disponibles</h2>
                <p>Es posible que el conductor haya cancelado o cerrado la publicación.</p>
              </section>
            ) : null}

            <div className="shared-trips-list">
              {viajes.map(viaje => (
                <article className="shared-trip-card" key={viaje.id}>
                  <div className="shared-trip-top">
                    <span className={modoPiloto ? "shared-trip-status sample" : viaje.estado === "completo" ? "shared-trip-status full" : "shared-trip-status"}>
                      {modoPiloto ? "MUESTRA" : viaje.estado === "completo" ? "COMPLETO" : "PUBLICADO"}
                    </span>
                    <span className="shared-trip-date">{fechaLegible(viaje.fecha_salida)}</span>
                  </div>
                  <div className="shared-trip-route">
                    <div className="shared-trip-route-markers" aria-hidden="true"><i /><b /><i /></div>
                    <div className="shared-trip-locations">
                      <div><small>ORIGEN</small><strong>{viaje.origen}</strong></div>
                      <div><small>DESTINO</small><strong>{viaje.destino}</strong></div>
                    </div>
                  </div>
                  <div className="shared-trip-facts">
                    <div><small>PRECIO POR PLAZA</small><strong>{precioLegible(viaje)}</strong></div>
                    <div><small>PLAZAS DISPONIBLES</small><strong>{viaje.asientos_disponibles} de {viaje.asientos_totales}</strong></div>
                  </div>
                  <div className="shared-trip-driver">
                    {viaje.conductor_foto ? <img src={viaje.conductor_foto} alt="" /> : <span className="shared-trip-avatar">{(viaje.conductor_nombre || "C").slice(0, 1).toUpperCase()}</span>}
                    <div><small>CONDUCTOR</small><strong>{viaje.conductor_nombre || "Conductor de Ruta Compartida"}</strong>
                      {viaje.conductor_verificado ? <span>✓ Perfil verificado</span> : null}
                    </div>
                    {viaje.vehiculo_marca_modelo ? <aside>{viaje.vehiculo_marca_modelo}</aside> : null}
                  </div>
                  {viaje.descripcion ? <p className="shared-trip-description">{viaje.descripcion}</p> : null}
                </article>
              ))}
            </div>
            <footer className="shared-trips-footer">
              <LogoRutaCompartida decorative />
              <div><strong>Ruta Compartida</strong><span>Compartimos el camino, no el destino.</span></div>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
