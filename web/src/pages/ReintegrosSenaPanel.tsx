// Archivo: web/src/pages/ReintegrosSenaPanel.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { solicitarApi } from "../api/administracion";
import "./ReintegrosSenaPanel.css";

type Fila = Record<string, unknown>;

interface Props {
  items: Fila[];
  resumen?: Record<string, number>;
  filtroEstado: string;
  onFiltroEstadoChange: (estado: string) => void;
  offset: number;
  total: number;
  tamanoPagina: number;
  onCambiarOffset: (offset: number) => void;
  token: string;
  cargando: boolean;
  onActualizar: () => void;
}

interface ResultadoReintegro {
  reintegro_id?: string;
  pago_id?: string;
  importe_centavos?: number;
  moneda_codigo?: string;
  estado?: string;
  estado_proveedor?: string;
  referencia_reintegro?: string;
  ya_reintegrado?: boolean;
}

interface RespuestaHistorial {
  reintegro_id: string;
  items: Fila[];
}

const ETIQUETAS: Record<string, string> = {
  pendiente: "Pendiente",
  solicitando: "Solicitando",
  en_proceso: "En proceso",
  error_reintento: "Error recuperable",
  requiere_revision: "Revisión manual",
  reintegrado: "Reintegrado",
};

function texto(valor: unknown, alternativa = "—"): string {
  return valor === null || valor === undefined || valor === ""
    ? alternativa
    : String(valor);
}

function fecha(valor: unknown): string {
  if (!valor) return "—";
  const parsed = new Date(String(valor));
  if (Number.isNaN(parsed.getTime())) return String(valor);
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function importe(fila: Fila): string {
  const codigo = String(fila.moneda_codigo || "");
  const decimalesRaw = fila.moneda_decimales;
  const decimales = decimalesRaw === null || decimalesRaw === undefined
    ? Number.NaN
    : Number(decimalesRaw);
  const menores = Number(fila.importe_centavos);
  if (!Number.isFinite(menores) || !Number.isInteger(menores) || !codigo) {
    return "Importe no disponible";
  }
  if (!Number.isInteger(decimales) || decimales < 0 || decimales > 6) {
    return `${menores.toLocaleString("es-AR")} unidades menores · ${codigo}`;
  }
  try {
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: codigo,
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }).format(menores / (10 ** decimales));
  } catch {
    return `${menores.toLocaleString("es-AR")} unidades menores · ${codigo}`;
  }
}

function claseEstado(estado: string): string {
  if (estado === "reintegrado") return "refund-status refund-status-success";
  if (estado === "requiere_revision") return "refund-status refund-status-warning";
  if (estado === "error_reintento") return "refund-status refund-status-error";
  if (estado === "en_proceso" || estado === "solicitando") return "refund-status refund-status-progress";
  return "refund-status";
}

function puedeSolicitar(estado: string, leaseHasta: unknown, ahora: number): boolean {
  if (estado === "solicitando") {
    const vencimiento = Number(leaseHasta);
    return !Number.isFinite(vencimiento) || vencimiento <= 0 || vencimiento <= ahora;
  }
  return ["pendiente", "error_reintento", "en_proceso"].includes(estado);
}

function leaseActivo(estado: string, leaseHasta: unknown, ahora: number): boolean {
  const vencimiento = Number(leaseHasta);
  return estado === "solicitando" && Number.isFinite(vencimiento) && vencimiento > ahora;
}

function fechaEpoch(valor: unknown): string {
  const segundos = Number(valor);
  if (!Number.isFinite(segundos) || segundos <= 0) return "momento no disponible";
  return fecha(new Date(segundos * 1000).toISOString());
}

export default function ReintegrosSenaPanel({
  items,
  resumen,
  filtroEstado,
  onFiltroEstadoChange,
  offset,
  total,
  tamanoPagina,
  onCambiarOffset,
  token,
  cargando,
  onActualizar,
}: Props) {
  const [confirmarId, setConfirmarId] = useState<string | null>(null);
  const [ejecutandoId, setEjecutandoId] = useState<string | null>(null);
  const [historialId, setHistorialId] = useState<string | null>(null);
  const [historial, setHistorial] = useState<Fila[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; mensaje: string } | null>(null);
  const [ahoraEpoch, setAhoraEpoch] = useState(() => Math.floor(Date.now() / 1000));
  const solicitudHistorialRef = useRef(0);
  const controladorHistorialRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const intervalo = globalThis.setInterval(
      () => setAhoraEpoch(Math.floor(Date.now() / 1000)),
      5000,
    );
    return () => globalThis.clearInterval(intervalo);
  }, []);

  useEffect(() => () => {
    solicitudHistorialRef.current += 1;
    controladorHistorialRef.current?.abort();
  }, []);

  const conteos = useMemo(() => {
    if (resumen) return resumen;
    const resultado: Record<string, number> = {};
    for (const fila of items) {
      const estado = String(fila.estado || "pendiente");
      resultado[estado] = (resultado[estado] || 0) + 1;
    }
    return resultado;
  }, [items, resumen]);

  // El backend ya aplica el filtro antes de paginar; no filtrar aquí
  // evita falsos vacíos cuando hay coincidencias en páginas posteriores.
  const visibles = items;

  async function abrirHistorial(id: string) {
    const solicitud = ++solicitudHistorialRef.current;
    controladorHistorialRef.current?.abort();
    controladorHistorialRef.current = null;

    if (historialId === id) {
      setHistorialId(null);
      setHistorial([]);
      setCargandoHistorial(false);
      return;
    }

    const controlador = new AbortController();
    controladorHistorialRef.current = controlador;
    setHistorialId(id);
    setHistorial([]);
    setCargandoHistorial(true);
    setAviso(null);
    try {
      const respuesta = await solicitarApi<RespuestaHistorial>(
        `/admin/pagos/reintegros-sena/${encodeURIComponent(id)}/historial`,
        token,
        { signal: controlador.signal },
      );
      if (solicitudHistorialRef.current !== solicitud) return;
      setHistorial(Array.isArray(respuesta.items) ? respuesta.items : []);
    } catch (error) {
      if (solicitudHistorialRef.current !== solicitud) return;
      setAviso({
        tipo: "error",
        mensaje: error instanceof Error ? error.message : "No se pudo consultar el historial.",
      });
    } finally {
      if (solicitudHistorialRef.current === solicitud) {
        setCargandoHistorial(false);
        if (controladorHistorialRef.current === controlador) {
          controladorHistorialRef.current = null;
        }
      }
    }
  }

  async function ejecutarReintegro(id: string) {
    setEjecutandoId(id);
    setAviso(null);
    try {
      const resultado = await solicitarApi<ResultadoReintegro>(
        `/admin/pagos/reintegros-sena/${encodeURIComponent(id)}/solicitar`,
        token,
        { method: "POST" },
      );
      const estado = String(resultado.estado || "requiere_revision");
      const mensaje = estado === "reintegrado"
        ? "Mercado Pago confirmó el reintegro."
        : estado === "en_proceso"
          ? "Mercado Pago tiene la devolución en proceso. Podés consultar su estado más adelante."
          : "La operación requiere revisión. No se marcó como reintegrada.";
      setAviso({ tipo: estado === "requiere_revision" ? "error" : "ok", mensaje });
      setConfirmarId(null);
      onActualizar();
    } catch (error) {
      setAviso({
        tipo: "error",
        mensaje: error instanceof Error ? error.message : "No se pudo solicitar el reintegro.",
      });
      onActualizar();
    } finally {
      setEjecutandoId(null);
    }
  }

  return (
    <section className="refund-panel" aria-label="Gestión de reintegros de señas">
      <div className="refund-summary-grid">
        <article><span>Pendientes</span><strong>{conteos.pendiente || 0}</strong><small>Esperan gestión</small></article>
        <article><span>En proceso</span><strong>{(conteos.en_proceso || 0) + (conteos.solicitando || 0)}</strong><small>Confirmación del proveedor</small></article>
        <article><span>Revisión manual</span><strong>{conteos.requiere_revision || 0}</strong><small>Requieren conciliación</small></article>
        <article><span>Reintegrados</span><strong>{conteos.reintegrado || 0}</strong><small>Confirmados por Mercado Pago</small></article>
      </div>

      <div className="refund-toolbar">
        <div>
          <h2>Devoluciones de señas</h2>
          <p>La devolución solo se cierra cuando Mercado Pago devuelve estado aprobado e identificador verificable.</p>
        </div>
        <label>
          <span>Estado</span>
          <select value={filtroEstado} onChange={(event) => onFiltroEstadoChange(event.target.value)}>
            <option value="pendiente">Pendientes</option>
            <option value="solicitando">Solicitando</option>
            <option value="en_proceso">En proceso</option>
            <option value="error_reintento">Error recuperable</option>
            <option value="requiere_revision">Revisión manual</option>
            <option value="reintegrado">Reintegrados</option>
            <option value="todos">Todos</option>
          </select>
        </label>
      </div>

      {aviso ? <div className={`refund-notice ${aviso.tipo}`} role={aviso.tipo === "error" ? "alert" : "status"}>{aviso.mensaje}</div> : null}

      {cargando && !items.length ? (
        <div className="refund-empty">Cargando la cola de reintegros…</div>
      ) : visibles.length ? (
        <div className="refund-list">
          {visibles.map((fila) => {
            const id = String(fila.id || "");
            const estado = String(fila.estado || "pendiente");
            const enConfirmacion = confirmarId === id;
            const reservaActiva = leaseActivo(estado, fila.lease_hasta, ahoraEpoch);
            const puedeActuar = puedeSolicitar(estado, fila.lease_hasta, ahoraEpoch);
            return (
              <article className="refund-card" key={id}>
                <div className="refund-card-main">
                  <div className="refund-card-heading">
                    <div>
                      <span className="refund-kicker">REINTEGRO · {id.slice(0, 12)}</span>
                      <h3>{importe(fila)}</h3>
                      <p>{texto(fila.usuario || fila.email, "Cuenta anonimizada")} · Paquete {texto(fila.paquete_id)}</p>
                    </div>
                    <span className={claseEstado(estado)}>{ETIQUETAS[estado] || estado.replaceAll("_", " ")}</span>
                  </div>

                  <dl className="refund-details">
                    <div><dt>Pago Mercado Pago</dt><dd>{texto(fila.pago_id)}</dd></div>
                    <div><dt>Motivo</dt><dd>{estadoMotivo(fila.motivo)}</dd></div>
                    <div><dt>Registrado</dt><dd>{fecha(fila.registrado_en)}</dd></div>
                    <div><dt>Operador</dt><dd>{texto(fila.solicitado_por, "Sin solicitar")}</dd></div>
                    <div><dt>Estado proveedor</dt><dd>{texto(fila.estado_proveedor)}</dd></div>
                    <div><dt>Referencia devolución</dt><dd>{texto(fila.referencia_reintegro)}</dd></div>
                  </dl>

                  {fila.detalle_estado ? <p className="refund-status-detail">{String(fila.detalle_estado)}</p> : null}
                  {fila.ultimo_error ? <p className="refund-last-error">{String(fila.ultimo_error)}</p> : null}

                  <div className="refund-actions">
                    {puedeActuar ? (
                      <button
                        type="button"
                        className="refund-primary"
                        onClick={() => setConfirmarId(enConfirmacion ? null : id)}
                        disabled={ejecutandoId === id}
                      >
                        {estado === "en_proceso" ? "Consultar devolución" : estado === "solicitando" ? "Recuperar operación" : estado === "error_reintento" ? "Reintentar con la misma clave" : "Solicitar reintegro"}
                      </button>
                    ) : estado === "solicitando" && reservaActiva ? (
                      <span className="refund-lease-note">
                        Operación reservada por {texto(fila.solicitado_por, "otro operador")} hasta {fechaEpoch(fila.lease_hasta)}.
                      </span>
                    ) : estado === "requiere_revision" ? (
                      <span className="refund-manual-note">No se enviará otra devolución automáticamente.</span>
                    ) : estado === "reintegrado" ? (
                      <span className="refund-complete-note">Devolución confirmada</span>
                    ) : (
                      <span className="refund-manual-note">Hay una operación en curso.</span>
                    )}
                    <button type="button" className="refund-secondary" onClick={() => void abrirHistorial(id)}>
                      {historialId === id ? "Ocultar historial" : "Ver historial"}
                    </button>
                  </div>

                  {enConfirmacion ? (
                    <div className="refund-confirm" role="group" aria-label="Confirmación de reintegro">
                      <div>
                        <strong>{estado === "en_proceso" ? "Consultar el estado del reintegro" : "Confirmar solicitud de devolución total"}</strong>
                        <p>{estado === "en_proceso"
                          ? "Se consultará Mercado Pago antes de intentar cualquier nueva operación."
                          : "Se verificará el pago original y los reintegros existentes. Solo si coinciden, se solicitará la devolución total con la misma clave de idempotencia en cada reintento."}</p>
                      </div>
                      <div>
                        <button type="button" className="refund-secondary" onClick={() => setConfirmarId(null)} disabled={ejecutandoId === id}>Cancelar</button>
                        <button type="button" className="refund-primary" onClick={() => void ejecutarReintegro(id)} disabled={ejecutandoId === id}>
                          {ejecutandoId === id ? "Procesando…" : "Confirmar"}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {historialId === id ? (
                    <div className="refund-history">
                      <h4>Historial de operaciones</h4>
                      {cargandoHistorial ? <p>Cargando historial…</p> : historial.length ? (
                        <ol>
                          {historial.map((evento) => (
                            <li key={String(evento.id)}>
                              <div><strong>{accionHistorial(evento.accion)}</strong><span>{fecha(evento.creado)}</span></div>
                              <p>{texto(evento.estado_anterior, "—")} → {texto(evento.estado_nuevo)}</p>
                              <small>Operador: {texto(evento.actor_id)}{evento.estado_proveedor ? ` · Mercado Pago: ${String(evento.estado_proveedor)}` : ""}</small>
                              {evento.detalle ? <small>{String(evento.detalle)}</small> : null}
                            </li>
                          ))}
                        </ol>
                      ) : <p>No hay eventos de auditoría disponibles.</p>}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="refund-empty">{total ? "No hay reintegros en esta página para el estado seleccionado." : "No hay reintegros para los filtros actuales."}</div>
      )}

      <div className="refund-pagination">
        <span>
          {total === 0 ? "Sin registros" : `Mostrando ${offset + 1}–${Math.min(offset + items.length, total)} de ${total.toLocaleString("es-AR")} reintegros`}
        </span>
        <div>
          <button
            type="button"
            className="refund-secondary"
            onClick={() => onCambiarOffset(Math.max(0, offset - tamanoPagina))}
            disabled={offset === 0 || cargando}
          >
            Anterior
          </button>
          <button
            type="button"
            className="refund-secondary"
            onClick={() => onCambiarOffset(offset + tamanoPagina)}
            disabled={offset + items.length >= total || cargando || items.length === 0}
          >
            Siguiente
          </button>
        </div>
      </div>
    </section>
  );
}

function estadoMotivo(valor: unknown): string {
  if (valor === "pago_excedente") return "Pago excedente";
  if (valor === "paquete_cancelado") return "Envío cancelado";
  return texto(valor).replaceAll("_", " ");
}

function accionHistorial(valor: unknown): string {
  const acciones: Record<string, string> = {
    reintegro_encolado: "Reintegro registrado",
    solicitud_reembolso_iniciada: "Solicitud iniciada",
    respuesta_proveedor: "Respuesta de Mercado Pago",
    error_solicitud: "Error de operación",
    reintegro_migrado: "Registro histórico migrado",
  };
  return acciones[String(valor)] || texto(valor).replaceAll("_", " ");
}
