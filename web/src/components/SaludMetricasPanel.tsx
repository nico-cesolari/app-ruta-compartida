// Archivo: web/src/components/SaludMetricasPanel.tsx
import { useEffect, useState } from "react";
import { solicitarApi } from "../api/administracion";
import { AdminMetricCard } from "./admin/AdminPrimitives";

type Periodo = "1h" | "24h" | "7d";
interface PuntoSerie {
  fecha: string; solicitudes: number; solicitudes_por_minuto: number;
  errores_4xx: number; errores_5xx: number;
}
interface EndpointMetricas {
  ruta: string; solicitudes: number; errores_4xx: number; errores_5xx: number;
  tasa_errores: number; promedio_ms: number | null;
  p95_ms_aproximado: number | null; maxima_ms: number | null;
}
interface ErrorReciente {
  request_id: string; metodo: string; ruta: string; estado_http: number;
  duracion_ms: number; creado: string; stacktrace: string | null; detalle: string;
}
interface MovimientoMonetario { moneda: string; importe_centavos: number; operaciones: number; }
interface Metricas {
  periodo: Periodo; generado_en: string;
  salud_http: {
    solicitudes: number; solicitudes_por_minuto_promedio: number;
    errores_4xx: number; errores_5xx: number; tasa_errores_5xx: number;
    duracion_promedio_ms: number | null; p50_ms_aproximado: number | null;
    p95_ms_aproximado: number | null; maxima_ms: number | null;
    variacion_vs_periodo_anterior: Record<string, number | null>;
    serie: PuntoSerie[]; endpoints_con_mas_errores: EndpointMetricas[];
    endpoints_mas_lentos: EndpointMetricas[]; errores_recientes: ErrorReciente[];
    sentry_url: string | null; percentiles: string; retencion_dias: number; fuente: string;
  };
  negocio: {
    usuarios_con_actividad_auditada: number; usuarios_nuevos: number;
    viajes_publicados: number; reservas_creadas: number; reservas_aceptadas: number;
    reservas_rechazadas: number; reservas_canceladas_creadas_en_periodo: number;
    cancelaciones_actualizadas_en_periodo: number; tasa_aceptacion_pct: number | null;
    viajes_finalizados_por_fecha_salida: number; cobros: MovimientoMonetario[];
    reintegros: MovimientoMonetario[];
    variacion_vs_periodo_anterior: Record<string, number | null>;
    cobertura: Record<string, string>;
  };
  embudo: {
    etapas: Array<{ clave: string; etiqueta: string; cantidad: number | null; estado: string; nota: string; }>;
    conversiones: number | null; nota: string;
  };
  versiones_app: {
    items: Array<{ plataforma: string; version: string; solicitudes: number }>;
    unidad: string;
    usuarios_bloqueados_por_version_minima: { cantidad: number | null; estado: string; nota: string; };
  };
  servicios_externos: Record<string, { estado: string; comprobacion_real: boolean; detalle: string; }>;
}

const PERIODOS: Array<{ valor: Periodo; etiqueta: string }> = [
  { valor: "1h", etiqueta: "1 hora" },
  { valor: "24h", etiqueta: "24 horas" },
  { valor: "7d", etiqueta: "7 días" },
];
const NUMERO = new Intl.NumberFormat("es-AR");
const FECHA = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });

/** Formatea fechas externas sin permitir que un valor inválido rompa el dashboard. */
function fechaMetrica(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "Fecha no disponible";
  const fecha = new Date(typeof valor === "string" || typeof valor === "number" ? valor : String(valor));
  return Number.isNaN(fecha.getTime()) ? "Fecha no disponible" : FECHA.format(fecha);
}

function tarjetaVariacion(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "Variación no disponible";
  const signo = valor > 0 ? "+" : "";
  return signo + valor.toLocaleString("es-AR", { maximumFractionDigits: 1 }) + "%";
}
function importe(movimiento: MovimientoMonetario): string {
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency", currency: movimiento.moneda || "ARS", maximumFractionDigits: 2,
    }).format(movimiento.importe_centavos / 100);
  } catch {
    return NUMERO.format(movimiento.importe_centavos / 100) + " " + movimiento.moneda;
  }
}
function nombreServicio(nombre: string): string {
  const nombres: Record<string, string> = { pagos: "Mercado Pago", push: "Notificaciones push", mapas: "Mapas y rutas" };
  return nombres[nombre] || nombre;
}
function estadoServicio(estado: string): string {
  if (estado === "ok") return "Operativo";
  if (estado === "error") return "Con errores";
  if (estado === "configurado_sin_chequeo") return "Configurado · sin chequeo";
  if (estado === "no_configurado") return "No configurado";
  return "Sin datos";
}
function TarjetaMetrica({
  etiqueta, valor, detalle, variacion,
}: {
  etiqueta: string; valor: string; detalle?: string; variacion?: number | null;
}) {
  return (
    <AdminMetricCard
      label={etiqueta}
      value={valor}
      detail={detalle || (variacion === undefined ? "Período seleccionado" : tarjetaVariacion(variacion) + " vs. anterior")}
    />
  );
}
function GraficoSolicitudes({ puntos }: { puntos: PuntoSerie[] }) {
  const maximo = Math.max(1, ...puntos.map((punto) => punto.solicitudes));
  if (!puntos.length) return <div className="metrics-empty-chart">Todavía no hay agregados para este período.</div>;
  return (
    <div className="metrics-chart" role="img" aria-label="Solicitudes HTTP agrupadas por intervalo">
      <div className="metrics-bars">
        {puntos.map((punto) => {
          const total = punto.solicitudes;
          const altura = total ? Math.max(3, total / maximo * 100) : 1;
          const error = punto.errores_4xx + punto.errores_5xx;
          const altoError = total ? error / maximo * 100 : 0;
          return (
            <span className="metrics-bar" key={punto.fecha}
              title={fechaMetrica(punto.fecha) + " · " + NUMERO.format(total) + " solicitudes · " + error + " errores"}>
              <i style={{ height: altura + "%" }} />
              {error ? <b style={{ height: Math.max(2, altoError) + "%" }} /> : null}
            </span>
          );
        })}
      </div>
      <div className="metrics-chart-axis"><span>{fechaMetrica(puntos[0].fecha)}</span><span>{fechaMetrica(puntos[puntos.length - 1].fecha)}</span></div>
      <div className="metrics-chart-legend"><span><i /> Solicitudes</span><span><i /> Errores 4xx/5xx</span></div>
    </div>
  );
}
function ListaEndpoints({ titulo, items, tipo }: {
  titulo: string; items: EndpointMetricas[]; tipo: "errores" | "latencia";
}) {
  return (
    <section className="metrics-subpanel">
      <h3>{titulo}</h3>
      {items.length ? (
        <div className="metrics-endpoint-list">
          {items.map((item) => (
            <article key={item.ruta}>
              <div><strong>{item.ruta}</strong><small>{NUMERO.format(item.solicitudes)} solicitudes · {item.tasa_errores}% errores</small></div>
              <span>{tipo === "errores" ? item.errores_5xx + " · 5xx / " + item.errores_4xx + " · 4xx" : "p95 ≈ " + (item.p95_ms_aproximado ?? "—") + " ms"}</span>
            </article>
          ))}
        </div>
      ) : <p className="metrics-empty-inline">Sin registros en este período.</p>}
    </section>
  );
}
function ListaImportes({ items, vacio }: { items: MovimientoMonetario[]; vacio: string }) {
  if (!items.length) return <p className="metrics-empty-inline">{vacio}</p>;
  return (
    <div className="metrics-money-list">
      {items.map((item) => (
        <div key={item.moneda}><strong>{importe(item)}</strong><span>{NUMERO.format(item.operaciones)} operaciones · {item.moneda}</span></div>
      ))}
    </div>
  );
}

export default function SaludMetricasPanel({
  token, enVivo, intervaloActualizacion,
}: { token: string; enVivo: boolean; intervaloActualizacion: number }) {
  const [periodo, setPeriodo] = useState<Periodo>("24h");
  const [datos, setDatos] = useState<Metricas | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [actualizando, setActualizando] = useState(false);
  const habilitado = import.meta.env.VITE_ADMIN_METRICS_ENABLED !== "false";

  useEffect(() => {
    if (!habilitado) return;
    let vigente = true;
    let consultando = false;
    const controlador = new AbortController();
    const datosDelPeriodo = datos?.periodo === periodo;
    const consultar = async (mostrarCarga: boolean) => {
      // Evita que el intervalo dispare otra lectura mientras la anterior sigue pendiente.
      if (consultando) return;
      consultando = true;
      if (mostrarCarga) setCargando(true);
      setActualizando(true);
      setError("");
      try {
        const resultado = await solicitarApi<Metricas>(
          "/admin/metricas?periodo=" + periodo,
          token,
          { signal: controlador.signal },
        );
        if (vigente) { setDatos(resultado); setError(""); }
      } catch (fallo) {
        if (vigente) setError(fallo instanceof Error ? fallo.message : "No se pudieron consultar las métricas.");
      } finally {
        consultando = false;
        if (vigente) {
          setCargando(false);
          setActualizando(false);
        }
      }
    };
    void consultar(!datosDelPeriodo);
    const temporizador = enVivo
      ? window.setInterval(() => void consultar(false), Math.max(15, intervaloActualizacion) * 1000)
      : undefined;
    return () => {
      vigente = false;
      controlador.abort();
      if (temporizador !== undefined) window.clearInterval(temporizador);
    };
  }, [token, periodo, enVivo, intervaloActualizacion, revision, habilitado]);

  const datosDelPeriodo = datos?.periodo === periodo;
  if (!habilitado) return null;
  if (!datosDelPeriodo && cargando) return (
    <section className="metrics-panel metrics-loading" aria-live="polite"><strong>Preparando métricas operativas…</strong><p>Consultando agregados del período seleccionado.</p></section>
  );
  if (!datosDelPeriodo && error) return (
    <section className="metrics-panel metrics-error" role="alert">
      <strong>No se pudieron cargar las métricas</strong><p>{error}</p>
      <button type="button" className="secondary" onClick={() => setRevision((actual) => actual + 1)} disabled={actualizando}>Reintentar</button>
    </section>
  );
  if (!datosDelPeriodo || !datos) return null;

  const http = datos.salud_http;
  const negocio = datos.negocio;
  if (!http || !negocio) {
    return (
      <section className="metrics-panel metrics-error" role="alert">
        <strong>La API devolvió métricas incompletas</strong>
        <p>El panel sigue disponible, pero no se pudo interpretar el resumen de operación.</p>
        <button type="button" className="secondary" onClick={() => setRevision((actual) => actual + 1)} disabled={actualizando}>Reintentar métricas</button>
      </section>
    );
  }
  const variacionHttp: Record<string, number | null> = http.variacion_vs_periodo_anterior || {};
  const variacionNegocio: Record<string, number | null> = negocio.variacion_vs_periodo_anterior || {};
  const serie = Array.isArray(http.serie) ? http.serie : [];
  const endpointsConErrores = Array.isArray(http.endpoints_con_mas_errores) ? http.endpoints_con_mas_errores : [];
  const endpointsLentos = Array.isArray(http.endpoints_mas_lentos) ? http.endpoints_mas_lentos : [];
  const erroresRecientes = Array.isArray(http.errores_recientes) ? http.errores_recientes : [];
  const cobros = Array.isArray(negocio.cobros) ? negocio.cobros : [];
  const reintegros = Array.isArray(negocio.reintegros) ? negocio.reintegros : [];
  const etapasEmbudo = Array.isArray(datos.embudo?.etapas)
    ? datos.embudo.etapas.filter((etapa) => etapa && typeof etapa === "object")
    : [];
  const versionesApp = datos.versiones_app && typeof datos.versiones_app === "object"
    ? datos.versiones_app
    : null;
  const versiones = Array.isArray(versionesApp?.items)
    ? versionesApp.items.filter((item) => item && typeof item === "object")
    : [];
  const notaVersionMinima = versionesApp?.usuarios_bloqueados_por_version_minima?.nota
    || "No hay información disponible para esta versión.";
  const serviciosExternos = datos.servicios_externos && typeof datos.servicios_externos === "object"
    ? datos.servicios_externos
    : {};
  const cobertura: Record<string, string> = negocio.cobertura || {};

  return (
    <section className="metrics-panel">
      <div className="metrics-heading">
        <div><span className="metrics-eyebrow">SALUD TÉCNICA Y ACTIVIDAD DEL PRODUCTO</span><h2>Métricas de operación</h2><p>Datos agregados y persistentes. Los indicadores sin instrumentación se identifican por separado.</p></div>
        <div className="metrics-heading-actions">
          <div className="metrics-period-selector" aria-label="Período de métricas">
            {PERIODOS.map((opcion) => (
              <button className={periodo === opcion.valor ? "selected" : ""} type="button"
                key={opcion.valor} aria-pressed={periodo === opcion.valor}
                onClick={() => setPeriodo(opcion.valor)}>{opcion.etiqueta}</button>
            ))}
          </div>
          <button
            type="button"
            className="metrics-refresh-button"
            onClick={() => setRevision((actual) => actual + 1)}
            disabled={actualizando}
            aria-label="Actualizar métricas"
          >
            {actualizando ? "Actualizando…" : "↻ Actualizar"}
          </button>
        </div>
      </div>
      {error ? <p className="metrics-warning" role="status">No se pudo actualizar; se muestran los últimos datos recibidos. {error}</p> : null}
      <div className="metrics-section-heading"><div><h3>Salud HTTP</h3><p>{NUMERO.format(http.solicitudes)} solicitudes en el período · {http.solicitudes_por_minuto_promedio} por minuto en promedio</p></div><span>Retención {http.retencion_dias} días</span></div>
      <div className="metrics-kpi-grid">
        <TarjetaMetrica etiqueta="Solicitudes" valor={NUMERO.format(http.solicitudes)} variacion={variacionHttp.solicitudes_pct} />
        <TarjetaMetrica etiqueta="Errores 4xx" valor={NUMERO.format(http.errores_4xx)} variacion={variacionHttp.errores_4xx_pct} />
        <TarjetaMetrica etiqueta="Errores 5xx" valor={NUMERO.format(http.errores_5xx)} variacion={variacionHttp.errores_5xx_pct} />
        <TarjetaMetrica etiqueta="Latencia p50" valor={http.p50_ms_aproximado === null ? "—" : "≈ " + http.p50_ms_aproximado + " ms"} detalle="Percentil aproximado" />
        <TarjetaMetrica etiqueta="Latencia p95" valor={http.p95_ms_aproximado === null ? "—" : "≈ " + http.p95_ms_aproximado + " ms"} variacion={variacionHttp.p95_ms_pct} />
        <TarjetaMetrica etiqueta="Máxima latencia" valor={http.maxima_ms === null ? "—" : http.maxima_ms + " ms"} detalle={"Promedio " + (http.duracion_promedio_ms ?? "—") + " ms"} />
      </div>
      <div className="metrics-visual-grid">
        <section className="metrics-subpanel"><h3>Tráfico HTTP</h3><GraficoSolicitudes puntos={serie} /></section>
        <ListaEndpoints titulo="Rutas con más errores" items={endpointsConErrores} tipo="errores" />
        <ListaEndpoints titulo="Rutas con mayor latencia" items={endpointsLentos} tipo="latencia" />
      </div>
      <p className="metrics-footnote">{http.percentiles} Comparación respecto del período inmediatamente anterior, de igual duración.</p>

      <div className="metrics-section-heading metrics-business-heading"><div><h3>Métricas de negocio</h3><p>Registros de la base de datos, excluyendo viajes de demostración cuando corresponde.</p></div></div>
      <div className="metrics-kpi-grid metrics-business-grid">
        <TarjetaMetrica etiqueta="Usuarios con actividad auditada" valor={NUMERO.format(negocio.usuarios_con_actividad_auditada)} detalle="Cuentas con escrituras funcionales registradas" />
        <TarjetaMetrica etiqueta="Nuevas cuentas" valor={NUMERO.format(negocio.usuarios_nuevos)} variacion={variacionNegocio.usuarios_nuevos} />
        <TarjetaMetrica etiqueta="Viajes publicados" valor={NUMERO.format(negocio.viajes_publicados)} variacion={variacionNegocio.viajes_publicados} />
        <TarjetaMetrica etiqueta="Reservas creadas" valor={NUMERO.format(negocio.reservas_creadas)} variacion={variacionNegocio.reservas_creadas} />
        <TarjetaMetrica etiqueta="Aceptación" valor={negocio.tasa_aceptacion_pct === null ? "—" : negocio.tasa_aceptacion_pct + "%"} detalle={negocio.reservas_aceptadas + " aceptadas · " + negocio.reservas_rechazadas + " rechazadas"} />
        <TarjetaMetrica etiqueta="Cancelaciones actualizadas" valor={NUMERO.format(negocio.cancelaciones_actualizadas_en_periodo)} variacion={variacionNegocio.cancelaciones_actualizadas_en_periodo} />
      </div>
      <div className="metrics-visual-grid metrics-business-details">
        <section className="metrics-subpanel"><h3>Cobros confirmados</h3><ListaImportes items={cobros} vacio="Sin cobros confirmados en este período." /></section>
        <section className="metrics-subpanel"><h3>Reintegros completados</h3><ListaImportes items={reintegros} vacio="Sin reintegros completados en este período." /></section>
        <section className="metrics-subpanel"><h3>Viajes finalizados</h3><strong className="metrics-highlight-number">{NUMERO.format(negocio.viajes_finalizados_por_fecha_salida)}</strong><p>Según fecha de salida del viaje dentro del período.</p></section>
      </div>
      <p className="metrics-footnote">{cobertura.usuarios_con_actividad_auditada || "La cobertura de actividad auditada no está disponible."} Las métricas de actividad de usuarios reflejan escrituras auditadas; no equivalen a usuarios activos diarios/semanales medidos por sesiones o lecturas.</p>

      <div className="metrics-section-heading metrics-business-heading"><div><h3>Embudo de conversión</h3><p>Solo se muestran etapas sustentadas por eventos o entidades existentes.</p></div></div>
      <div className="metrics-funnel">
        {etapasEmbudo.map((etapa, indice) => (
          <article key={etapa.clave} className={etapa.estado === "sin_datos" ? "is-unavailable" : ""}>
            <span>{String(indice + 1).padStart(2, "0")}</span>
            <div><strong>{etapa.etiqueta}</strong><small>{etapa.nota}</small></div>
            <b>{etapa.cantidad === null ? "Sin datos aún" : NUMERO.format(etapa.cantidad)}</b>
          </article>
        ))}
      </div>

      <div className="metrics-section-heading metrics-business-heading"><div><h3>Versiones de la aplicación</h3><p>Conteo de solicitudes que informaron build y plataforma.</p></div></div>
      <div className="metrics-versions">
        {versiones.length ? versiones.map((item) => (
          <article key={String(item.plataforma || "—") + String(item.version || "")}><span>{String(item.plataforma || "—").toUpperCase()}</span><strong>{item.version || "Versión no informada"}</strong><b>{NUMERO.format(item.solicitudes ?? 0)} solicitudes</b></article>
        )) : <p className="metrics-empty-inline">Todavía no hay solicitudes con metadatos de versión. Se acumularán cuando los clientes actualizados vuelvan a conectarse.</p>}
      </div>
      <p className="metrics-footnote">{versionesApp?.unidad || "Unidad de conteo no informada."}</p>
      <div className="metrics-unknown-version"><strong>Usuarios bloqueados por versión mínima</strong><span>Sin datos aún</span><p>{notaVersionMinima}</p></div>

      <div className="metrics-section-heading metrics-business-heading"><div><h3>Errores recientes del servidor</h3><p>Últimas respuestas 5xx retenidas en el monitor HTTP, sin identidad ni cuerpos de solicitudes.</p></div>{http.sentry_url ? <a href={http.sentry_url} target="_blank" rel="noreferrer">Abrir Sentry ↗</a> : null}</div>
      <div className="metrics-errors-table">
        {erroresRecientes.length ? erroresRecientes.map((item) => (
          <article key={item.request_id + item.creado}>
            <span className="metrics-http-status">{item.estado_http}</span>
            <div><strong>{item.metodo} · {item.ruta}</strong><small>{item.request_id || "Sin request ID"} · {fechaMetrica(item.creado)}</small><p>{item.detalle} · Usuario: no identificado · Stack: no capturado</p></div>
            <b>{item.duracion_ms} ms</b>
          </article>
        )) : <p className="metrics-empty-inline">No hay respuestas 5xx recientes en la ventana de diagnóstico.</p>}
      </div>

      <div className="metrics-section-heading metrics-business-heading"><div><h3>Servicios externos</h3><p>Estado de configuración, no comprobación de disponibilidad del proveedor.</p></div></div>
      <div className="metrics-services">
        {Object.entries(serviciosExternos).filter(([, servicio]) => servicio && typeof servicio === "object").map(([nombre, servicio]) => (
          <article key={nombre}>
            <span className={servicio.estado === "no_configurado" ? "is-missing" : "is-pending"} />
            <div><strong>{nombreServicio(nombre)}</strong><small>{servicio.detalle}</small></div>
            <b>{estadoServicio(servicio.estado)}</b>
          </article>
        ))}
      </div>
      <div className="metrics-footer">Generado {fechaMetrica(datos.generado_en)} · {http.fuente}</div>
    </section>
  );
}
