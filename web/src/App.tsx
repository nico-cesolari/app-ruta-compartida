// Archivo: web/src/App.tsx
// ¿Para qué sirve? Coordina la experiencia de administración y la sesión del equipo.
// ¿Qué hace? Presenta la landing pública cuando no hay sesión y protege las vistas administrativas detrás del inicio de sesión.

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import LogoRutaCompartida from "./components/LogoRutaCompartida";
import { iniciarSesionAdmin, solicitarApi } from "./api/administracion";
import ReintegrosSenaPanel from "./pages/ReintegrosSenaPanel";
import SaludMetricasPanel from "./components/SaludMetricasPanel";
import {
  AdminActivityFeed,
  AdminAttentionOverview,
  AdminEnvironmentNotice,
  AdminKpiGrid,
  AdminNotice,
  AdminPageHeader,
  AdminQuickLinks,
  AdminRefreshControls,
  AdminWorkBoard,
} from "./components/admin/AdminPrimitives";

type Seccion =
  | "inicio"
  | "resumen"
  | "solicitudes"
  | "seguridad"
  | "auditoria"
  | "conductores_seguridad"
  | "endpoints"
  | "usuarios"
  | "viajes"
  | "reservas"
  | "reclamos"
  | "reportes"
  | "mensajes"
  | "licencias"
  | "pagos"
  | "reintegros"
  | "actividad"
  | "notificaciones"
  | "paquetes"
  | "eventos"
  | "calificaciones";

type EstadoTicket = "nuevo" | "en_revision" | "en_progreso" | "resuelto" | "no_resuelto" | "aprobada" | "rechazada" | "en_desarrollo" | "implementada" | "cerrado";
type PrioridadRevision = "todas" | "alta" | "media" | "normal";
type EstadoRevision = "pendiente" | "revisado" | "accion_tomada";
type PrioridadTicket = "baja" | "normal" | "alta" | "urgente";
type Fila = Record<string, unknown>;

interface Columna {
  clave: string;
  titulo: string;
  valor: (fila: Fila) => unknown;
  ancha?: boolean;
}

interface ConfiguracionSeccion {
  titulo: string;
  descripcion: string;
  ruta: string;
  columnas: Columna[];
}

interface ServicioDiagnostico {
  estado: string;
  comprobado_en?: string | null;
  latencia_ms?: number;
  detalle?: string;
}

interface Diagnostico {
  entorno: string;
  version_api: string;
  version_app: string;
  version_minima_app: string;
  motor_db: string;
  estado_db: "ok" | "error";
  latencia_db_ms: number;
  version_python: string;
  rutas_registradas: number;
  buffer_solicitudes_capacidad: number;
  comprobado_en: string;
  servicios?: Record<string, ServicioDiagnostico>;
}

interface ResumenSolicitudes {
  total: number;
  exitosas: number;
  errores_cliente: number;
  errores_servidor: number;
  lentas_500ms: number;
  promedio_ms: number;
  p95_ms: number;
  maxima_ms: number;
  ultima_solicitud: string | null;
  capacidad: number;
  alcance: string;
}

interface ResumenSeguridad {
  total: number;
  abiertas: number;
  altas: number;
  medias: number;
  bajas?: number;
  ultimas_24h: number;
}

interface ResumenConductores {
  conductores: number;
  prioridad_alta: number;
  prioridad_media: number;
  reportes_pendientes: number;
  bloqueos_recibidos: number;
  calificaciones_bajas: number;
}

interface ResumenReclamos {
  total: number;
  abiertos: number;
  seguridad_abiertos: number;
  prioridad_alta_abiertos: number;
}

interface DatosSeccion {
  items: Fila[];
  overview?: Record<string, number>;
  overviewError?: boolean;
  total: number;
  resumen?: Record<string, number>;
  actividadReciente?: Fila[];
  actividadDisponible?: boolean;
  reservasPendientesRecientes?: Fila[];
  reservasDisponibles?: boolean;
  ticketsAbiertosRecientes?: Fila[];
  ticketsDisponibles?: boolean;
  diagnostico?: Diagnostico;
  solicitudesRecientes?: Fila[];
  solicitudesTotal?: number;
  solicitudesResumen?: ResumenSolicitudes;
  seguridadResumen?: ResumenSeguridad;
  alertasSeguridadRecientes?: Fila[];
  conductoresResumen?: ResumenConductores;
  reclamosResumen?: ResumenReclamos;
  periodosConductores?: { reportes_bloqueos_dias: number; calificaciones_dias: number };
  aclaracionConductores?: string;
  responsables?: Array<{ usuario: string; rol: string }>;
}

interface SesionAdmin {
  access_token: string;
  token_type: string;
  expires_in: number;
  usuario: string;
}

interface Aviso {
  tipo: "success" | "error";
  texto: string;
}

interface Ticket extends Fila {
  id: string;
  nombre: string;
  email: string;
  tipo: string;
  asunto: string;
  descripcion: string;
  estado: EstadoTicket;
  prioridad: PrioridadTicket;
  notas_internas: string;
  respuesta_usuario: string;
  motivo_estado: string;
  origen?: string;
  creado: string;
  actualizado: string;
}

interface BorradorTicket {
  estado: EstadoTicket;
  prioridad: PrioridadTicket;
  notas_internas: string;
  respuesta_usuario: string;
  motivo_estado: string;
}

interface BorradorReporte {
  estado: EstadoRevision;
  nota_interna: string;
}

const CLAVE_SESION = "rc_dashboard_session";
const RUTA_DASHBOARD_PRIVADA = String(import.meta.env.VITE_DASHBOARD_ACCESS_PATH || "").trim();
const RUTA_DASHBOARD_CONFIGURADA = /^\/[a-f0-9]{64}$/i.test(RUTA_DASHBOARD_PRIVADA);
const TAMANO_PAGINA = 50;
const INICIO_OPERATIVO_HABILITADO = import.meta.env.VITE_ADMIN_HOME_ENABLED !== "false";
const BUSQUEDA_GLOBAL_HABILITADA = import.meta.env.VITE_ADMIN_GLOBAL_SEARCH_ENABLED !== "false";
const ALERTAS_ACCIONABLES_HABILITADAS = import.meta.env.VITE_ADMIN_SECURITY_ACTIONS_ENABLED !== "false";

const ESTADOS: Record<EstadoTicket, string> = {
  nuevo: "Nuevo",
  en_revision: "En revisión",
  en_progreso: "En progreso",
  resuelto: "Resuelto",
  no_resuelto: "No resuelto",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  en_desarrollo: "En desarrollo",
  implementada: "Implementada",
  cerrado: "Cerrado",
};
const ESTADOS_MEJORA: EstadoTicket[] = ["nuevo", "en_revision", "en_progreso", "aprobada", "rechazada", "en_desarrollo", "implementada", "cerrado"];
const ESTADOS_RECLAMO: EstadoTicket[] = ["nuevo", "en_revision", "en_progreso", "resuelto", "no_resuelto", "cerrado"];
function estadosDisponiblesTicket(tipo: string): EstadoTicket[] {
  return tipo === "mejora" ? ESTADOS_MEJORA : ESTADOS_RECLAMO;
}

const ESTADOS_REVISION: Record<EstadoRevision, string> = {
  pendiente: "Pendiente de revisar",
  revisado: "Revisado",
  accion_tomada: "Acción tomada",
};

const PRIORIDADES: Record<PrioridadTicket, string> = {
  baja: "Baja",
  normal: "Normal",
  alta: "Alta",
  urgente: "Urgente",
};

const TIPOS: Record<string, string> = {
  mejora: "Mejora",
  reclamo: "Reclamo",
  problema: "Problema técnico",
  pago: "Pago o cobro",
  cuenta: "Cuenta y perfil",
  seguridad: "Seguridad",
  viaje: "Problema con un viaje",
  otro: "Otra consulta",
  viaje_publicado: "Viaje publicado",
  solicitud_reserva: "Solicitud de reserva",
};

const secciones: { id: Seccion; titulo: string; detalle: string; simbolo: string; grupo: string }[] = [
  { id: "inicio", titulo: "Inicio", detalle: "Pendientes y prioridades del día", simbolo: "⌂", grupo: "Inicio" },
  { id: "resumen", titulo: "Resumen técnico", detalle: "Diagnóstico de infraestructura", simbolo: "⌘", grupo: "Desarrollo" },
  { id: "solicitudes", titulo: "Solicitudes HTTP", detalle: "Respuestas, errores y latencias", simbolo: "⇄", grupo: "Desarrollo" },
  { id: "seguridad", titulo: "Alertas de seguridad", detalle: "Actividad inusual y accesos rechazados", simbolo: "⛨", grupo: "Desarrollo" },
  { id: "auditoria", titulo: "Auditoría", detalle: "Acciones administrativas sobre seguridad", simbolo: "▤", grupo: "Desarrollo" },
  { id: "actividad", titulo: "Cambios API", detalle: "Mutaciones de datos exitosas", simbolo: "↗", grupo: "Desarrollo" },
  { id: "endpoints", titulo: "Endpoints API", detalle: "Rutas registradas en FastAPI", simbolo: "⌘", grupo: "Desarrollo" },
  { id: "conductores_seguridad", titulo: "Conductores en revisión", detalle: "Reportes, bloqueos y calificaciones", simbolo: "♙", grupo: "Seguridad y comunidad" },
  { id: "licencias", titulo: "Licencias de conducir", detalle: "Documentación pendiente de verificación", simbolo: "▣", grupo: "Seguridad y comunidad" },
  { id: "reclamos", titulo: "Tickets, bugs y mejoras", detalle: "Sugerencias, errores y reclamos enviados desde web y app", simbolo: "▤", grupo: "Seguridad y comunidad" },
  { id: "reportes", titulo: "Reportes de mensajes", detalle: "Personas reportadas y revisión", simbolo: "⚑", grupo: "Seguridad y comunidad" },
  { id: "mensajes", titulo: "Historial de mensajes", detalle: "Conversaciones conservadas para seguridad", simbolo: "☷", grupo: "Seguridad y comunidad" },
  { id: "reintegros", titulo: "Reintegros de señas", detalle: "Devoluciones y conciliación de pagos", simbolo: "$", grupo: "Finanzas" },
];

const COLUMNAS: Record<Exclude<Seccion, "inicio" | "resumen" | "reclamos">, Columna[]> = {
  usuarios: [
    { clave: "nombre", titulo: "Usuario", valor: (f) => f.nombre || "Sin nombre" },
    { clave: "email", titulo: "Correo", valor: (f) => f.email },
    { clave: "telefono", titulo: "Teléfono", valor: (f) => f.telefono || "—" },
    { clave: "ciudad", titulo: "Localidad", valor: (f) => f.ciudad || "—" },
    { clave: "roles", titulo: "Roles", valor: (f) => Array.isArray(f.roles) ? f.roles.join(", ") : "—" },
    { clave: "viajes", titulo: "Viajes", valor: (f) => f.viajes_publicados },
    { clave: "reservas", titulo: "Reservas", valor: (f) => f.reservas_solicitadas },
    { clave: "reclamos", titulo: "Reclamos", valor: (f) => f.reclamos },
  ],
  viajes: [
    { clave: "ruta", titulo: "Recorrido", valor: (f) => `${String(f.origen || "Origen")} → ${String(f.destino || "Destino")}`, ancha: true },
    { clave: "conductor", titulo: "Conductor", valor: (f) => f.conductor || f.conductor_email || "—" },
    { clave: "fecha", titulo: "Salida", valor: (f) => f.fecha_salida_local || f.fecha_salida },
    { clave: "estado", titulo: "Estado", valor: (f) => f.estado },
    { clave: "asientos", titulo: "Plazas libres", valor: (f) => `${String(f.asientos_disponibles ?? "—")} / ${String(f.asientos_totales ?? "—")}` },
    { clave: "reservas", titulo: "Solicitudes", valor: (f) => f.cantidad_reservas },
    { clave: "precio", titulo: "Por asiento", valor: (f) => moneda(f.precio_por_asiento) },
  ],
  reservas: [
    { clave: "id", titulo: "Reserva", valor: (f) => f.id },
    { clave: "pasajero", titulo: "Pasajero", valor: (f) => f.pasajero || f.pasajero_email || "—" },
    { clave: "recorrido", titulo: "Viaje", valor: (f) => `${String(f.origen || "Origen")} → ${String(f.destino || "Destino")}`, ancha: true },
    { clave: "conductor", titulo: "Conductor", valor: (f) => f.conductor || "—" },
    { clave: "asientos", titulo: "Plazas", valor: (f) => f.cantidad_asientos },
    { clave: "estado", titulo: "Estado", valor: (f) => f.estado },
    { clave: "actualizado", titulo: "Actualizada", valor: (f) => f.actualizado || f.creado },
  ],
  reportes: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "reportador", titulo: "Denunciante", valor: (f) => f.reportador || f.reportador_email || "Usuario" },
    { clave: "reportado", titulo: "Persona reportada", valor: (f) => f.reportado || f.reportado_email || "Cuenta no disponible" },
    { clave: "reportado_es_conductor", titulo: "Rol", valor: (f) => Number(f.reportado_es_conductor) ? "Conductor" : "Otro usuario" },
    { clave: "tipo", titulo: "Chat", valor: (f) => f.chat_tipo === "amigo" ? "Amigos" : "Viaje" },
    { clave: "motivo", titulo: "Motivo", valor: (f) => f.motivo, ancha: true },
    { clave: "estado_revision", titulo: "Revisión", valor: (f) => ESTADOS_REVISION[String(f.estado_revision) as EstadoRevision] || "Pendiente de revisar" },
    { clave: "contenido", titulo: "Mensaje reportado", valor: (f) => f.contenido_reportado || "Contenido no disponible", ancha: true },
    { clave: "mensaje_id", titulo: "ID de mensaje", valor: (f) => f.mensaje_id },
  ],
  mensajes: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "chat_tipo", titulo: "Chat", valor: (f) => f.chat_tipo === "amigo" ? "Amigos" : "Viaje" },
    { clave: "autor", titulo: "Autor", valor: (f) => f.autor || "Usuario" },
    { clave: "contexto", titulo: "Conversación", valor: (f) => f.contexto || f.conversacion_id, ancha: true },
    { clave: "contenido", titulo: "Mensaje", valor: (f) => f.contenido || "Mensaje vacío", ancha: true },
    { clave: "oculto_para", titulo: "Visibilidad", valor: (f) => f.oculto_para || "Visible para participantes" },
    { clave: "mensaje_id", titulo: "ID de mensaje", valor: (f) => f.mensaje_id },
  ],
  conductores_seguridad: [
    { clave: "nombre", titulo: "Conductor", valor: (f) => f.nombre || f.email },
    { clave: "prioridad_revision", titulo: "Prioridad de revisión", valor: (f) => f.prioridad_revision },
    { clave: "reportes_recibidos_90d", titulo: "Reportes (90 días)", valor: (f) => f.reportes_recibidos_90d },
    { clave: "bloqueos_recibidos_90d", titulo: "Bloqueos (90 días)", valor: (f) => f.bloqueos_recibidos_90d },
    { clave: "promedio_calificacion_180d", titulo: "Promedio (180 días)", valor: (f) => Number(f.calificaciones_180d) ? `${f.promedio_calificacion_180d}/5` : "Sin calificaciones" },
    { clave: "reclamos_seguridad_abiertos", titulo: "Reclamos de seguridad abiertos", valor: (f) => f.reclamos_seguridad_abiertos },
  ],
  licencias: [
    { clave: "usuario", titulo: "Conductor", valor: (f) => f.usuario || f.email || "—" },
    { clave: "nombre_completo", titulo: "Nombre de licencia", valor: (f) => f.nombre_completo || "—" },
    { clave: "estado", titulo: "Estado de verificación", valor: (f) => f.estado },
    { clave: "vencimiento", titulo: "Vencimiento", valor: (f) => f.vencimiento },
    { clave: "motivo", titulo: "Observaciones", valor: (f) => f.motivo || "—", ancha: true },
    { clave: "validada_en", titulo: "Última revisión", valor: (f) => f.validada_en },
  ],
  pagos: [
    { clave: "usuario", titulo: "Titular de la cuenta", valor: (f) => f.usuario || f.email || "—" },
    { clave: "finalidad", titulo: "Uso", valor: (f) => f.finalidad === "cobro" ? "Cobrar viajes" : "Pagar" },
    { clave: "tipo", titulo: "Tipo", valor: (f) => f.tipo },
    { clave: "marca", titulo: "Marca", valor: (f) => f.marca || "—" },
    { clave: "ultimos4", titulo: "Últimos 4", valor: (f) => f.ultimos4 ? "•••• " + String(f.ultimos4) : "—" },
    { clave: "titular", titulo: "Titular informado", valor: (f) => f.titular || "—" },
    { clave: "principal", titulo: "Principal", valor: (f) => Number(f.principal) ? "Sí" : "No" },
    { clave: "creado", titulo: "Guardado", valor: (f) => f.creado },
  ],
  reintegros: [
    { clave: "pago_id", titulo: "Pago", valor: (f) => f.pago_id },
    { clave: "paquete_id", titulo: "Paquete", valor: (f) => f.paquete_id },
    { clave: "importe_centavos", titulo: "Importe en unidades menores", valor: (f) => f.importe_centavos },
    { clave: "moneda_codigo", titulo: "Moneda", valor: (f) => f.moneda_codigo },
    { clave: "motivo", titulo: "Motivo", valor: (f) => f.motivo },
    { clave: "estado", titulo: "Estado", valor: (f) => f.estado },
  ],
  actividad: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "accion", titulo: "Operación", valor: (f) => humanizarAccion(f.accion), ancha: true },
    { clave: "detalle", titulo: "Ruta / detalle", valor: (f) => f.detalle || "—", ancha: true },
    { clave: "fuente", titulo: "Origen", valor: (f) => f.fuente === "auditoria_api" ? "Auditoría HTTP" : "Registro funcional" },
    { clave: "estado_http", titulo: "HTTP", valor: (f) => f.estado_http ?? "—" },
  ],
  solicitudes: [
    { clave: "created_at", titulo: "Fecha", valor: (f) => f.created_at },
    { clave: "method", titulo: "Método", valor: (f) => f.method },
    { clave: "path", titulo: "Ruta", valor: (f) => f.path, ancha: true },
    { clave: "status_code", titulo: "HTTP", valor: (f) => f.status_code },
    { clave: "duration_ms", titulo: "Duración", valor: (f) => `${String(f.duration_ms ?? "—")} ms` },
    { clave: "request_id", titulo: "Request ID", valor: (f) => f.request_id, ancha: true },
  ],
  seguridad: [
    { clave: "creado", titulo: "Detectada", valor: (f) => f.creado },
    { clave: "severidad", titulo: "Severidad", valor: (f) => f.severidad },
    { clave: "titulo", titulo: "Actividad", valor: (f) => f.titulo, ancha: true },
    { clave: "descripcion", titulo: "Detalle", valor: (f) => f.descripcion, ancha: true },
    { clave: "ruta", titulo: "Ruta", valor: (f) => f.ruta, ancha: true },
    { clave: "estado", titulo: "Estado", valor: (f) => f.estado },
  ],
  auditoria: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "actor", titulo: "Responsable", valor: (f) => f.actor },
    { clave: "accion", titulo: "Acción", valor: (f) => String(f.accion || "").replaceAll("_", " ") },
    { clave: "recurso_tipo", titulo: "Recurso", valor: (f) => f.recurso_tipo },
    { clave: "recurso_id", titulo: "ID del recurso", valor: (f) => f.recurso_id, ancha: true },
    { clave: "detalle", titulo: "Nota", valor: (f) => f.detalle || "—", ancha: true },
  ],
  endpoints: [
    { clave: "metodo", titulo: "Método", valor: (f) => f.metodo },
    { clave: "ruta", titulo: "Endpoint", valor: (f) => f.ruta, ancha: true },
    { clave: "tags", titulo: "Módulo", valor: (f) => f.tags || "—" },
    { clave: "nombre", titulo: "Handler", valor: (f) => f.nombre || "—", ancha: true },
  ],
  notificaciones: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "usuario", titulo: "Destinatario", valor: (f) => f.usuario || f.email || "—" },
    { clave: "titulo", titulo: "Notificación", valor: (f) => f.titulo, ancha: true },
    { clave: "cuerpo", titulo: "Detalle", valor: (f) => f.cuerpo, ancha: true },
    { clave: "tipo", titulo: "Tipo", valor: (f) => f.tipo },
    { clave: "leida", titulo: "Estado", valor: (f) => Number(f.leida) ? "Leída" : "No leída" },
  ],
  paquetes: [
    { clave: "id", titulo: "Paquete", valor: (f) => f.id },
    { clave: "usuario", titulo: "Remitente", valor: (f) => f.usuario || f.email || "—" },
    { clave: "viaje_resumen", titulo: "Viaje", valor: (f) => f.viaje_resumen, ancha: true },
    { clave: "descripcion", titulo: "Descripción", valor: (f) => f.descripcion, ancha: true },
    { clave: "estado", titulo: "Estado", valor: (f) => f.estado },
    { clave: "estado_pago_sena", titulo: "Seña", valor: (f) => f.estado_pago_sena || "—" },
    { clave: "sena_seguridad", titulo: "Importe", valor: (f) => moneda(f.sena_seguridad) },
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
  ],
  eventos: [
    { clave: "nombre", titulo: "Evento", valor: (f) => f.nombre, ancha: true },
    { clave: "ubicacion", titulo: "Lugar", valor: (f) => f.ubicacion },
    { clave: "fecha_inicio", titulo: "Fecha", valor: (f) => f.fecha_inicio },
    { clave: "creador", titulo: "Creado por", valor: (f) => f.creador || "—" },
    { clave: "descripcion", titulo: "Descripción", valor: (f) => f.descripcion || "—", ancha: true },
    { clave: "es_demo", titulo: "Origen", valor: (f) => Number(f.es_demo) ? "Demo" : "Usuario" },
  ],
  calificaciones: [
    { clave: "creado", titulo: "Fecha", valor: (f) => f.creado },
    { clave: "autor", titulo: "Calificó", valor: (f) => f.autor || "—" },
    { clave: "destinatario", titulo: "Recibió", valor: (f) => f.destinatario || "—" },
    { clave: "rol_destinatario", titulo: "Rol", valor: (f) => f.rol_destinatario },
    { clave: "puntaje", titulo: "Puntaje", valor: (f) => `${String(f.puntaje ?? "—")} / 5` },
    { clave: "comentario", titulo: "Comentario", valor: (f) => f.comentario || "Sin comentario", ancha: true },
    { clave: "viaje_id", titulo: "ID de viaje", valor: (f) => f.viaje_id },
  ],
};

const CONFIGURACION: Record<Exclude<Seccion, "inicio" | "resumen">, ConfiguracionSeccion> = {
  usuarios: { titulo: "Usuarios", descripcion: "Cuentas que existen en la misma base utilizada por la app.", ruta: "/admin/usuarios", columnas: COLUMNAS.usuarios },
  viajes: { titulo: "Viajes", descripcion: "Publicaciones, salidas, plazas y conductores registrados.", ruta: "/admin/viajes", columnas: COLUMNAS.viajes },
  reservas: { titulo: "Reservas", descripcion: "Solicitudes y su estado actual, en tiempo real con la API.", ruta: "/admin/reservas", columnas: COLUMNAS.reservas },
  reclamos: { titulo: "Reclamos y soporte", descripcion: "Solicitudes que las personas enviaron desde Ayuda y soporte en la app móvil.", ruta: "/tickets/admin", columnas: [] },
  reportes: { titulo: "Reportes de mensajes", descripcion: "Quién envió el reporte, a qué cuenta se refiere y el estado de revisión. El contenido sensible de ubicación se oculta.", ruta: "/admin/reportes", columnas: COLUMNAS.reportes },
  mensajes: { titulo: "Historial de mensajes", descripcion: "Registro de conversaciones de viajes y amistades. Incluye mensajes ocultados visualmente por sus participantes; la evidencia no se borra. Las coordenadas y URLs privadas se mantienen protegidas.", ruta: "/admin/mensajes", columnas: COLUMNAS.mensajes },
  conductores_seguridad: { titulo: "Conductores en revisión", descripcion: "Indicadores comunitarios para priorizar revisiones humanas. Los reportes y bloqueos no son pruebas de una infracción.", ruta: "/admin/conductores-seguridad", columnas: COLUMNAS.conductores_seguridad },
  licencias: { titulo: "Licencias de conducir", descripcion: "Estado de verificación de las licencias registradas. Las imágenes no se exponen en esta tabla.", ruta: "/admin/licencias", columnas: COLUMNAS.licencias },
  pagos: { titulo: "Medios de pago", descripcion: "Medios guardados por usuarios. Por seguridad, solo se muestran marca y últimos cuatro dígitos.", ruta: "/admin/pagos", columnas: COLUMNAS.pagos },
  reintegros: { titulo: "Reintegros de señas", descripcion: "Devoluciones de señas de seguridad: verificación, solicitud a Mercado Pago e historial por operador.", ruta: "/admin/pagos/reintegros-sena", columnas: COLUMNAS.reintegros },
  actividad: { titulo: "Cambios registrados por la API", descripcion: "Mutaciones exitosas de la app móvil. No contiene cuerpos de solicitudes ni datos personales.", ruta: "/admin/actividad", columnas: COLUMNAS.actividad },
  solicitudes: { titulo: "Solicitudes HTTP recientes", descripcion: "Tráfico del proceso actual: método, endpoint, código HTTP, duración y request ID. No se guardan cuerpos ni query strings.", ruta: "/admin/solicitudes", columnas: COLUMNAS.solicitudes },
  seguridad: { titulo: "Alertas de seguridad", descripcion: "Señales agrupadas por tipo y origen, con revisión, asignación y acciones auditadas.", ruta: "/admin/seguridad/grupos", columnas: COLUMNAS.seguridad },
  auditoria: { titulo: "Auditoría de seguridad", descripcion: "Acciones administrativas sobre alertas, silencios y bloqueos.", ruta: "/admin/seguridad/auditoria", columnas: COLUMNAS.auditoria },
  endpoints: { titulo: "Endpoints registrados", descripcion: "Inventario generado directamente desde las rutas registradas en FastAPI.", ruta: "/admin/diagnostico", columnas: COLUMNAS.endpoints },
  notificaciones: { titulo: "Notificaciones", descripcion: "Notificaciones que se generan para los usuarios al cambiar el estado de sus viajes y reservas.", ruta: "/admin/notificaciones", columnas: COLUMNAS.notificaciones },
  paquetes: { titulo: "Paquetes y señas", descripcion: "Envíos registrados, estado y estado de pago de la seña.", ruta: "/admin/paquetes", columnas: COLUMNAS.paquetes },
  eventos: { titulo: "Eventos", descripcion: "Eventos publicados y vinculados a los viajes.", ruta: "/admin/eventos", columnas: COLUMNAS.eventos },
  calificaciones: { titulo: "Calificaciones", descripcion: "Puntajes y comentarios registrados después de los viajes.", ruta: "/admin/calificaciones", columnas: COLUMNAS.calificaciones },
};

/** Convierte las acciones técnicas de auditoría en etiquetas legibles para el panel. */
/** Convierte métodos HTTP y nombres internos en una etiqueta legible para el historial técnico. */
function humanizarAccion(valor: unknown): string {
  const texto = String(valor ?? "Operación");
  const prefijos: Record<string, string> = {
    "POST ": "POST · ",
    "PUT ": "PUT · ",
    "PATCH ": "PATCH · ",
    "DELETE ": "DELETE · ",
  };
  const prefijo = Object.keys(prefijos).find((clave) => texto.startsWith(clave));
  return prefijo ? prefijos[prefijo] + texto.slice(prefijo.length) : texto.replaceAll("_", " ");
}

/** Formatea importes numéricos como moneda argentina. */
function moneda(valor: unknown): string {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "—";
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(numero);
}

/** Presenta fechas recibidas desde la API en el formato local de Argentina. */
function fechaLegible(valor: unknown): string {
  if (!valor) return "—";
  const fecha = new Date(String(valor));
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" }).format(fecha);
}

function fechaHoraExacta(valor: Date | string): string {
  const fecha = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-AR", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(fecha);
}

function tiempoDesde(fecha: Date, referencia: Date): string {
  const diferencia = fecha.getTime() - referencia.getTime();
  if (diferencia > 60_000) {
    const minutosFuturos = Math.floor(diferencia / 60_000);
    if (minutosFuturos < 60) return "en " + minutosFuturos + " min";
    const horasFuturas = Math.floor(minutosFuturos / 60);
    if (horasFuturas < 24) return "en " + horasFuturas + " h";
    return "en " + Math.floor(horasFuturas / 24) + " días";
  }
  const minutos = Math.max(0, Math.floor((referencia.getTime() - fecha.getTime()) / 60_000));
  if (minutos < 1) return "hace menos de 1 min";
  if (minutos === 1) return "hace 1 min";
  if (minutos < 60) return "hace " + minutos + " min";
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return horas === 1 ? "hace 1 h" : "hace " + horas + " h";
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "hace 1 día" : "hace " + dias + " días";
}

function estadoServicioLegible(estado?: string): string {
  if (estado === "ok") return "Operativo";
  if (estado === "error") return "Con errores";
  if (estado === "configurado_sin_chequeo") return "Configurado · sin chequeo";
  if (estado === "no_configurado") return "No configurado";
  if (estado === "degradada") return "Degradado";
  if (estado === "sin_respuesta") return "Sin respuesta";
  return "Sin datos";
}

function claseServicio(estado?: string): string {
  if (estado === "ok") return "service-ok";
  if (estado === "error" || estado === "degradada" || estado === "sin_respuesta") return "service-error";
  if (estado === "configurado_sin_chequeo") return "service-pending";
  return "service-unknown";
}

function FechaRelativa({ valor }: { valor: unknown }) {
  if (!valor) return <>—</>;
  const fecha = new Date(String(valor));
  if (Number.isNaN(fecha.getTime())) return <>{fechaLegible(valor)}</>;
  return <time dateTime={fecha.toISOString()} title={fechaHoraExacta(fecha)}>{tiempoDesde(fecha, new Date())}</time>;
}

/** Selecciona la clase visual correspondiente a un estado conocido. */
function claseEstado(valor: unknown): string {
  const estado = String(valor ?? "").toLowerCase().replaceAll(" ", "_");
  return ["nuevo", "en_revision", "en_progreso", "resuelto", "no_resuelto", "aprobada", "rechazada", "en_desarrollo", "implementada", "cerrado"].includes(estado) ? `pill ${estado}` : "pill pill-neutral";
}

/** Normaliza el estado de revisión recibido para representar el formulario. */
function estadoRevisionDesdeApi(valor: unknown): EstadoRevision {
  if (valor === "revisado" || valor === "accion_tomada") return valor;
  return "pendiente";
}

/** Renderiza el símbolo de marca utilizado por el acceso administrativo. */
function LogoMarca() {
  return (
    <div className="admin-brand-mark" aria-hidden="true">
      <LogoRutaCompartida className="admin-brand-symbol" decorative />
    </div>
  );
}

/** Presenta el formulario de autenticación del equipo administrador. */
export function Login({ onLogin }: { onLogin: (sesion: SesionAdmin) => void }) {
  const [usuario, setUsuario] = useState("admin");
  const [contrasena, setContrasena] = useState("");
  const [codigoMfa, setCodigoMfa] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  // Envía las credenciales al backend y comunica el resultado al componente que administra la sesión.
  async function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setCargando(true);
    setError("");
    try {
      const sesion = await iniciarSesionAdmin<SesionAdmin>(usuario, contrasena, codigoMfa);
      onLogin(sesion);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos iniciar sesión. Intentá de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand"><LogoMarca /><span>Ruta Compartida</span></div>
        <div className="login-symbol" aria-hidden="true">↗</div>
        <p className="login-eyebrow">Acceso restringido</p>
        <h1>Panel de administración</h1>
        <p className="login-copy">Ingresá con las credenciales del equipo para revisar la actividad y gestionar las operaciones de la aplicación.</p>
        <form onSubmit={ingresar} className="login-form">
          <div className="field">
            <label htmlFor="usuario-admin">Usuario</label>
            <input id="usuario-admin" name="username" autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} required maxLength={80} />
          </div>
          <div className="field">
            <label htmlFor="contrasena-admin">Contraseña</label>
            <input id="contrasena-admin" name="password" type="password" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} required maxLength={256} />
          </div>
          <div className="field">
            <label htmlFor="codigo-mfa-admin">Código de autenticación</label>
            <input id="codigo-mfa-admin" name="one-time-code" type="text" inputMode="numeric" autoComplete="one-time-code" value={codigoMfa} onChange={(e) => setCodigoMfa(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} minLength={0} maxLength={6} pattern="[0-9]{6}" aria-describedby="codigo-mfa-ayuda" />
            <small id="codigo-mfa-ayuda">Ingresá el código de seis dígitos de tu aplicación autenticadora.</small>
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button className="primary login-submit" type="submit" disabled={cargando}>{cargando ? "Verificando…" : "Entrar al panel"} <span aria-hidden="true">→</span></button>
        </form>
        <div className="login-security"><span aria-hidden="true">⌑</span><span>Sesión administrativa firmada y temporal. Los datos son visibles solo para el equipo autorizado.</span></div>
      </section>
      <footer className="login-footer">Ruta Compartida · Administración interna</footer>
    </main>
  );
}

/** Renderiza una tabla genérica con las columnas definidas para cada sección. */
function TablaDatos({ items, columnas, vacio }: { items: Fila[]; columnas: Columna[]; vacio: string }) {
  if (!items.length) {
    return <div className="data-empty"><span className="empty-glyph">⌕</span><strong>No hay resultados</strong><p>{vacio}</p></div>;
  }
  return (
    <div className="data-table-wrapper">
      <table className="data-table">
        <thead><tr>{columnas.map((columna) => <th className={columna.ancha ? "wide-column" : ""} key={columna.clave}>{columna.titulo}</th>)}</tr></thead>
        <tbody>
          {items.map((fila, indice) => (
            <tr key={String(fila.id ?? fila.mensaje_id ?? fila.viaje_id ?? `${String(fila.creado ?? "")}-${indice}`)}>
              {columnas.map((columna) => {
                const valor = columna.valor(fila);
                const texto = valor === null || valor === undefined || valor === "" ? "—" : Array.isArray(valor) ? valor.join(", ") : String(valor);
                const esFecha = ["fecha", "fecha_salida", "actualizado", "creado", "vencimiento", "validada_en", "fecha_inicio", "created_at"].includes(columna.clave);
                const fecha = esFecha && valor ? new Date(String(valor)) : null;
                const fechaValida = fecha !== null && !Number.isNaN(fecha.getTime());
                const esEstado = columna.clave === "estado";
                const esCodigoHttp = columna.clave === "status_code" || columna.clave === "estado_http";
                const esMetodoHttp = columna.clave === "method" || columna.clave === "metodo";
                const destacado = ["usuario", "nombre", "asunto", "titulo", "ruta"].includes(columna.clave);
                const codigoHttp = Number(valor);
                const claseHttp = codigoHttp >= 500 ? "is-error" : codigoHttp >= 400 ? "is-warning" : "is-success";
                return (
                  <td className={columna.ancha ? "wide-column" : ""} key={columna.clave}>
                    {esEstado ? <span className={claseEstado(valor)}>{texto.replaceAll("_", " ")}</span>
                      : esCodigoHttp ? <span className={`dev-http-code ${claseHttp}`}>{texto}</span>
                      : esMetodoHttp ? <span className={`dev-method method-${texto.toLowerCase()}`}>{texto}</span>
                      : fechaValida && fecha ? <time className={destacado ? "cell-strong" : "cell-text"} dateTime={fecha.toISOString()} title={fechaHoraExacta(fecha)}>{tiempoDesde(fecha, new Date())}</time>
                      : <span className={destacado ? "cell-strong" : "cell-text"} title={texto}>{texto}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Permite avanzar o retroceder entre páginas de resultados del backend. */
function BarraPaginacion({
  offset,
  total,
  visibles,
  onCambiar,
}: {
  offset: number;
  total: number;
  visibles: number;
  onCambiar: (offset: number) => void;
}) {
  const desde = total === 0 ? 0 : offset + 1;
  const hasta = Math.min(offset + visibles, total);
  return (
    <div className="pagination-bar">
      <span>Mostrando <strong>{desde}–{hasta}</strong> de <strong>{total.toLocaleString("es-AR")}</strong> registros</span>
      <div>
        <button className="secondary" type="button" onClick={() => onCambiar(Math.max(0, offset - TAMANO_PAGINA))} disabled={offset === 0}>Anterior</button>
        <button className="secondary" type="button" onClick={() => onCambiar(offset + TAMANO_PAGINA)} disabled={offset + visibles >= total}>Siguiente</button>
      </div>
    </div>
  );
}

/** Convierte saltos escapados y saltos reales a un único formato visible. */
function normalizarSaltosDeLinea(valor: unknown): string {
  return String(valor ?? "")
    .replace(/\\+r\\+n/g, "\n")
    .replace(/\\+n/g, "\n")
    .replace(/\\+r/g, "\n")
    .replace(/\r\n?/g, "\n")
    .trim();
}

interface MotivoReportePresentado {
  titulo: string;
  motivo: string;
  esPerfilPublico: boolean;
  referenciaInterna?: string;
  nombreVisible?: string;
}

/** Separa los metadatos heredados de reportes de perfil público sin modificar el texto denunciado. */
function presentarMotivoReporte(valor: unknown): MotivoReportePresentado {
  const texto = normalizarSaltosDeLinea(valor);
  const lineas = texto.split("\n");
  const esPerfilPublico = /^reporte enviado desde un perfil público\.?$/i.test(lineas[0]?.trim() ?? "");

  if (!esPerfilPublico) {
    return {
      titulo: "Motivo del reporte",
      motivo: texto || "No se indicó un motivo.",
      esPerfilPublico: false,
    };
  }

  const referenciaInterna = lineas
    .find((linea) => /^Usuario reportado \(referencia interna\):/i.test(linea.trim()))
    ?.trim()
    .replace(/^Usuario reportado \(referencia interna\):\s*/i, "")
    .trim();

  const nombreVisible = lineas
    .find((linea) => /^Nombre visible:/i.test(linea.trim()))
    ?.trim()
    .replace(/^Nombre visible:\s*/i, "")
    .trim();

  const indiceMotivo = lineas.findIndex((linea) => /^Motivo:\s*/i.test(linea.trim()));
  const motivo = indiceMotivo >= 0
    ? [
        lineas[indiceMotivo].trim().replace(/^Motivo:\s*/i, ""),
        ...lineas.slice(indiceMotivo + 1),
      ].join("\n").trim()
    : lineas.slice(1)
        .filter((linea) => (
          !/^Usuario reportado \(referencia interna\):/i.test(linea.trim())
          && !/^Nombre visible:/i.test(linea.trim())
        ))
        .join("\n")
        .trim();

  return {
    titulo: "Reporte enviado desde un perfil público",
    motivo: motivo || "No se indicó un motivo.",
    esPerfilPublico: true,
    referenciaInterna: referenciaInterna || undefined,
    nombreVisible: nombreVisible || undefined,
  };
}

/** Muestra el contexto de un reporte y permite guardar su revisión administrativa. */
function TarjetaReporte({
  reporte,
  borrador,
  onEditar,
  onGuardar,
  guardando,
}: {
  reporte: Fila;
  borrador: BorradorReporte;
  onEditar: (id: string, cambios: Partial<BorradorReporte>) => void;
  onGuardar: (reporte: Fila) => void;
  guardando: boolean;
}) {
  const id = String(reporte.id ?? "");
  const reportador = String(reporte.reportador || reporte.reportador_email || "Usuario sin nombre");
  const reportado = String(reporte.reportado || reporte.reportado_email || "Cuenta no disponible");
  const reportadoEsConductor = Number(reporte.reportado_es_conductor) === 1;
  const chat = reporte.chat_tipo === "amigo" ? "Chat entre contactos" : "Chat de viaje";
  const contenido = String(reporte.contenido_reportado || "El mensaje ya no está disponible.");
  return (
    <article className="report-card">
      <div className="report-header">
        <div className="report-identidad">
          <span className="report-ref">REPORTE · {id.slice(0, 10)} · <FechaRelativa valor={reporte.creado} /></span>
          <h3>{String(reporte.motivo || "Reporte sin motivo")}</h3>
          <div className="report-meta"><span>Denunciante: {reportador}</span><span>Reportado: {reportado}</span>{reportadoEsConductor ? <strong className="report-driver-flag">Conductor</strong> : null}<span>{chat}</span><span>Mensaje: {String(reporte.mensaje_id || "—")}</span></div>
        </div>
        <span className={borrador.estado === "accion_tomada" ? "pill resuelto" : borrador.estado === "revisado" ? "pill en_progreso" : "pill nuevo"}>{ESTADOS_REVISION[borrador.estado]}</span>
      </div>
      <div className="report-content-label">CONTEXTO REPORTADO</div>
      <p className="report-content">{contenido}</p>
      <div className="report-controls">
        <div className="field">
          <label htmlFor={"estado-reporte-" + id}>Estado de revisión</label>
          <select id={"estado-reporte-" + id} value={borrador.estado} onChange={(e) => onEditar(id, { estado: e.target.value as EstadoRevision })}>
            {Object.entries(ESTADOS_REVISION).map(([valor, texto]) => <option value={valor} key={valor}>{texto}</option>)}
          </select>
        </div>
        <div className="field report-note">
          <label htmlFor={"nota-reporte-" + id}>Nota interna (solo equipo)</label>
          <textarea id={"nota-reporte-" + id} value={borrador.nota_interna} maxLength={4000} rows={2} placeholder="Qué se revisó o qué acción se tomó" onChange={(e) => onEditar(id, { nota_interna: e.target.value })} />
        </div>
        <button className="primary report-save" type="button" onClick={() => onGuardar(reporte)} disabled={guardando}>{guardando ? "Guardando…" : "Guardar revisión"}</button>
      </div>
    </article>
  );
}

/** Muestra un reclamo y permite editar su seguimiento interno. */
function TarjetaReclamo({
  ticket,
  borrador,
  onEditar,
  onGuardar,
  guardando,
}: {
  ticket: Ticket;
  borrador: BorradorTicket;
  onEditar: (id: string, cambios: Partial<BorradorTicket>) => void;
  onGuardar: (ticket: Ticket) => void;
  guardando: boolean;
}) {
  const descripcion = presentarMotivoReporte(ticket.descripcion);
  const motivoOriginal = descripcion.motivo;
  const motivoEspecificoVelocidad = /^est[aá]\s+loca\b.*\b230\s*km(?:\/h)?\b/i.test(motivoOriginal);
  const motivoPresentado = motivoEspecificoVelocidad
    ? "La persona denunciante informa una presunta conducta de conducción peligrosa y afirma que la conductora habría circulado a aproximadamente 230 km/h."
    : motivoOriginal;
  return (
    <article className="claim-card">
      <div className="claim-header">
        <div>
          <div className="claim-ref">{ticket.id} · <FechaRelativa valor={ticket.creado} /></div>
          <h3>{descripcion.esPerfilPublico ? "Reporte de perfil público" : ticket.asunto}</h3>
          <div className="claim-meta">
            <span>{ticket.nombre}</span>
            <a href={ticket.email ? `mailto:${ticket.email}` : undefined}>{ticket.email}</a>
            <span>{TIPOS[ticket.tipo] || ticket.tipo}</span>
            <span>Origen: {ticket.origen === "mobile" ? "App móvil" : ticket.origen}</span>
          </div>
        </div>
        <div className="claim-badges"><span className={claseEstado(ticket.estado)}>{ESTADOS[ticket.estado] || ticket.estado}</span><span className={`pill prioridad-${ticket.prioridad}`}>{PRIORIDADES[ticket.prioridad] || ticket.prioridad}</span></div>
      </div>

      {descripcion.esPerfilPublico ? (
        <section className="claim-public-report" aria-label="Datos del perfil reportado">
          <div className="claim-public-details">
            {descripcion.nombreVisible ? (
              <div className="claim-public-detail">
                <span>Persona reportada</span>
                <strong>{descripcion.nombreVisible}</strong>
              </div>
            ) : null}
            {descripcion.referenciaInterna ? (
              <div className="claim-public-detail">
                <span>Referencia interna</span>
                <code>{descripcion.referenciaInterna}</code>
              </div>
            ) : null}
          </div>
          <div className="claim-public-motive">
            <span className="claim-public-label">MOTIVO DEL REPORTE</span>
            <p>{motivoPresentado || "No se indicó un motivo."}</p>
            {motivoEspecificoVelocidad ? (
              <details className="claim-original-report">
                <summary>Ver declaración original</summary>
                <p>{motivoOriginal}</p>
              </details>
            ) : null}
          </div>
        </section>
      ) : (
        <p className="claim-description">{normalizarSaltosDeLinea(ticket.descripcion)}</p>
      )}

      <div className="claim-controls">
        <div className="field">
          <label htmlFor={`estado-${ticket.id}`}>Estado</label>
          <select id={`estado-${ticket.id}`} value={borrador.estado} onChange={(e) => onEditar(ticket.id, { estado: e.target.value as EstadoTicket })}>
            {estadosDisponiblesTicket(ticket.tipo).map((valor) => <option value={valor} key={valor}>{ESTADOS[valor]}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`prioridad-${ticket.id}`}>Prioridad</label>
          <select id={`prioridad-${ticket.id}`} value={borrador.prioridad} onChange={(e) => onEditar(ticket.id, { prioridad: e.target.value as PrioridadTicket })}>
            {Object.entries(PRIORIDADES).map(([valor, texto]) => <option value={valor} key={valor}>{texto}</option>)}
          </select>
        </div>
        <div className="field claim-notes">
          <label htmlFor={`respuesta-${ticket.id}`}>Respuesta para el usuario</label>
          <textarea id={`respuesta-${ticket.id}`} maxLength={2000} rows={2} placeholder="Mensaje que verá la persona en su seguimiento" value={borrador.respuesta_usuario} onChange={(e) => onEditar(ticket.id, { respuesta_usuario: e.target.value })} />
        </div>
        {(borrador.estado === "no_resuelto" || borrador.estado === "rechazada") ? (
          <div className="field claim-notes">
            <label htmlFor={`motivo-${ticket.id}`}>Motivo del cierre o rechazo</label>
            <textarea id={`motivo-${ticket.id}`} maxLength={1000} rows={2} required placeholder="Explicá el motivo para el usuario" value={borrador.motivo_estado} onChange={(e) => onEditar(ticket.id, { motivo_estado: e.target.value })} />
          </div>
        ) : null}
        <div className="field claim-notes">
          <label htmlFor={`notas-${ticket.id}`}>Nota interna (solo equipo)</label>
          <textarea id={`notas-${ticket.id}`} maxLength={4000} rows={2} placeholder="Seguimiento interno" value={borrador.notas_internas} onChange={(e) => onEditar(ticket.id, { notas_internas: e.target.value })} />
        </div>
        <button className="primary claim-save" type="button" onClick={() => onGuardar(ticket)} disabled={guardando}>{guardando ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </article>
  );
}

/** Muestra una respuesta neutra para cualquier URL que no sea la ruta privada configurada. */
function PaginaNoDisponibleDashboard() {
  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand"><LogoMarca /><span>Ruta Compartida</span></div>
        <p className="login-eyebrow">Página no disponible</p>
        <h1>No encontramos esta dirección</h1>
        <p className="login-copy">La página solicitada no existe o no está disponible.</p>
      </section>
    </main>
  );
}

/** Coordina la sesión administrativa dentro de una aplicación desplegada por separado. */
export default function App() {
  const [token, setToken] = useState(() => typeof window === "undefined" ? "" : window.sessionStorage.getItem(CLAVE_SESION) || "");
  const [usuarioAdmin, setUsuarioAdmin] = useState(() => typeof window === "undefined" ? "" : window.sessionStorage.getItem("rc_dashboard_user") || "");
  const [seccion, setSeccion] = useState<Seccion>(INICIO_OPERATIVO_HABILITADO ? "inicio" : "resumen");
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const menuMovilRef = useRef<HTMLElement>(null);
  const menuMovilTriggerRef = useRef<HTMLButtonElement>(null);
  const [datos, setDatos] = useState<DatosSeccion>({ items: [], total: 0 });
  const [busqueda, setBusqueda] = useState("");
  const [filtroMetodoHttp, setFiltroMetodoHttp] = useState("ALL");
  const [filtroEstadoHttp, setFiltroEstadoHttp] = useState("all");
  const [soloLentasHttp, setSoloLentasHttp] = useState(false);
  const [filtroOrigenSolicitudes, setFiltroOrigenSolicitudes] = useState("");
  const [filtroDesdeSolicitudes, setFiltroDesdeSolicitudes] = useState("");
  const [filtroHastaSolicitudes, setFiltroHastaSolicitudes] = useState("");
  const [filtroPrioridadConductores, setFiltroPrioridadConductores] = useState<PrioridadRevision>("todas");
  const [filtroEstadoReclamo, setFiltroEstadoReclamo] = useState("todos");
  const [filtroEstadoReintegro, setFiltroEstadoReintegro] = useState("pendiente");
  const [filtroSeveridadSeguridad, setFiltroSeveridadSeguridad] = useState("todas");
  const [filtroEstadoSeguridad, setFiltroEstadoSeguridad] = useState("todos");
  const [filtroDesdeSeguridad, setFiltroDesdeSeguridad] = useState("");
  const [filtroHastaSeguridad, setFiltroHastaSeguridad] = useState("");
  const [ordenSeguridad, setOrdenSeguridad] = useState("reciente");
  const [gruposExpandidos, setGruposExpandidos] = useState<Record<string, boolean>>({});
  const [ocurrenciasPorGrupo, setOcurrenciasPorGrupo] = useState<Record<string, Fila[]>>({});
  const [cargandoOcurrencias, setCargandoOcurrencias] = useState<string | null>(null);
  const [borradoresAlertas, setBorradoresAlertas] = useState<Record<string, { estado: string; responsable: string; nota: string }>>({});
  const [alertaGuardando, setAlertaGuardando] = useState<string | null>(null);
  const [requestIdCopiado, setRequestIdCopiado] = useState("");
  const [offset, setOffset] = useState(0);
  const [revisionDatos, setRevisionDatos] = useState(0);
  const [cargando, setCargando] = useState(Boolean(token));
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const [ahora, setAhora] = useState(new Date());
  const [enVivo, setEnVivo] = useState(true);
  const [intervaloActualizacion, setIntervaloActualizacion] = useState(30);
  const [serviciosAbierto, setServiciosAbierto] = useState(false);
  const [chequeoApiEn, setChequeoApiEn] = useState<Date | null>(null);
  const [diagnosticoGlobal, setDiagnosticoGlobal] = useState<Diagnostico | undefined>();
  const [resumenInicio, setResumenInicio] = useState<Record<string, number>>({});
  const [seguridadGlobal, setSeguridadGlobal] = useState<ResumenSeguridad | undefined>();
  const [conductoresGlobal, setConductoresGlobal] = useState<ResumenConductores | undefined>();
  const [busquedaGlobalAbierta, setBusquedaGlobalAbierta] = useState(false);
  const dialogoBusquedaGlobalRef = useRef<HTMLElement>(null);
  const focoAnteriorBusquedaRef = useRef<HTMLElement | null>(null);
  const [consultaGlobal, setConsultaGlobal] = useState("");
  const [resultadosGlobales, setResultadosGlobales] = useState<Array<{ tipo: string; id: string; titulo: string; detalle: string; estado: string; seccion: string }>>([]);
  const [buscandoGlobal, setBuscandoGlobal] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [borradores, setBorradores] = useState<Record<string, BorradorTicket>>({});
  const [ticketGuardando, setTicketGuardando] = useState<string | null>(null);
  const [borradoresReportes, setBorradoresReportes] = useState<Record<string, BorradorReporte>>({});
  const [reporteGuardando, setReporteGuardando] = useState<string | null>(null);
  const [estadoApi, setEstadoApi] = useState<"comprobando" | "operativa" | "degradada" | "sin_respuesta" | "error">("comprobando");
  const [latenciaApi, setLatenciaApi] = useState<number | null>(null);
  const [alertasAbiertas, setAlertasAbiertas] = useState(0);
  const [permisoNotificaciones, setPermisoNotificaciones] = useState<string>(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );

  // Consulta alertas en segundo plano mientras el panel está abierto. Las
  // notificaciones del navegador requieren permiso explícito del administrador.
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    let primeraConsulta = true;
    let idsVistos = new Set<string>();

    const consultarAlertas = async () => {
      try {
        const respuesta = await solicitarApi<{ items?: Fila[]; resumen?: ResumenSeguridad }>(
          "/admin/seguridad?limit=100",
          token,
        );
        if (!vigente) return;
        const alertas = Array.isArray(respuesta.items) ? respuesta.items : [];
        setAlertasAbiertas(Number(respuesta.resumen?.abiertas ?? 0));
        const idsActuales = new Set(alertas.map((alerta) => String(alerta.id ?? "")));
        if (!primeraConsulta && typeof Notification !== "undefined" && Notification.permission === "granted") {
          for (const alerta of alertas) {
            const id = String(alerta.id ?? "");
            if (!id || idsVistos.has(id) || alerta.estado !== "abierta") continue;
            try {
              new Notification(String(alerta.titulo || "Actividad inusual detectada"), {
                body: String(alerta.descripcion || "Revisá las alertas de seguridad de Ruta Compartida."),
                tag: `ruta-seguridad-${id}`,
              });
            } catch {
              // Una API de notificaciones no disponible no interrumpe el panel.
            }
          }
        }
        idsVistos = idsActuales;
        primeraConsulta = false;
      } catch {
        // El panel sigue operativo aunque el servicio de alertas no responda.
      }
    };

    void consultarAlertas();
    const temporizador = enVivo
      ? window.setInterval(() => void consultarAlertas(), intervaloActualizacion * 1000)
      : undefined;
    return () => {
      vigente = false;
      if (temporizador) window.clearInterval(temporizador);
    };
  }, [token, enVivo, intervaloActualizacion]);

  async function solicitarNotificacionesSeguridad() {
    if (typeof Notification === "undefined") {
      setAviso({ tipo: "error", texto: "Este navegador no admite notificaciones de escritorio." });
      return;
    }
    try {
      const permiso = await Notification.requestPermission();
      setPermisoNotificaciones(permiso);
      setAviso({
        tipo: permiso === "granted" ? "success" : "error",
        texto: permiso === "granted"
          ? "Las alertas importantes se notificarán en este navegador mientras el panel esté abierto."
          : "No se habilitaron las notificaciones. Las alertas seguirán visibles en el panel.",
      });
    } catch {
      setAviso({ tipo: "error", texto: "No se pudo solicitar el permiso de notificaciones." });
    }
  }

  function borradorGrupo(alerta: Fila) {
    const id = String(alerta.grupo_id || "");
    return borradoresAlertas[id] || {
      estado: String(alerta.estado || "nueva"),
      responsable: String(alerta.responsable || ""),
      nota: "",
    };
  }

  function editarBorradorGrupo(alerta: Fila, cambios: Partial<{ estado: string; responsable: string; nota: string }>) {
    const id = String(alerta.grupo_id || "");
    setBorradoresAlertas((actuales) => ({
      ...actuales,
      [id]: { ...borradorGrupo(alerta), ...cambios },
    }));
  }

  async function toggleOcurrenciasGrupo(alerta: Fila) {
    const grupoId = String(alerta.grupo_id || "");
    if (!grupoId) return;
    if (gruposExpandidos[grupoId]) {
      setGruposExpandidos((actuales) => ({ ...actuales, [grupoId]: false }));
      return;
    }
    setGruposExpandidos((actuales) => ({ ...actuales, [grupoId]: true }));
    if (ocurrenciasPorGrupo[grupoId]) return;
    setCargandoOcurrencias(grupoId);
    try {
      const query = new URLSearchParams({
        tipo: String(alerta.tipo || ""),
        origen_hmac: String(alerta.origen_hmac || ""),
        ventana: String(alerta.ventana_utc || ""),
      });
      const respuesta = await solicitarApi<{ items?: Fila[] }>("/admin/seguridad/ocurrencias?" + query.toString(), token);
      setOcurrenciasPorGrupo((actuales) => ({ ...actuales, [grupoId]: respuesta.items || [] }));
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos cargar las ocurrencias del grupo." });
      setGruposExpandidos((actuales) => ({ ...actuales, [grupoId]: false }));
    } finally {
      setCargandoOcurrencias(null);
    }
  }

  async function guardarGrupoAlerta(alerta: Fila, estadoOverride?: string) {
    const grupoId = String(alerta.grupo_id || "");
    if (!grupoId || !token) return;
    const borrador = borradorGrupo(alerta);
    const estadoFinal = estadoOverride || borrador.estado;
    if ((estadoFinal === "resuelta" || estadoFinal === "falso_positivo") && !borrador.nota.trim()) {
      setAviso({ tipo: "error", texto: "Agregá una nota para resolver la alerta o marcarla como falso positivo." });
      return;
    }
    setAlertaGuardando(grupoId);
    setAviso(null);
    try {
      const query = new URLSearchParams({
        tipo: String(alerta.tipo || ""),
        origen_hmac: String(alerta.origen_hmac || ""),
        ventana: String(alerta.ventana_utc || ""),
      });
      await solicitarApi("/admin/seguridad/grupos?" + query.toString(), token, {
        method: "PATCH",
        body: JSON.stringify({
          estado: estadoOverride || borrador.estado,
          responsable: borrador.responsable,
          nota: borrador.nota,
        }),
      });
      setAviso({ tipo: "success", texto: "Se guardó la revisión y quedó registrada en Auditoría." });
      setRevisionDatos((valor) => valor + 1);
      setBorradoresAlertas((actuales) => ({
        ...actuales,
        [grupoId]: { ...borrador, estado: estadoOverride || borrador.estado, nota: "" },
      }));
      setOcurrenciasPorGrupo((actuales) =>
        Object.fromEntries(Object.entries(actuales).filter(([id]) => id !== grupoId))
      );
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo guardar la revisión." });
    } finally {
      setAlertaGuardando(null);
    }
  }

  async function bloquearOrigenGrupo(alerta: Fila) {
    const origen = String(alerta.origen_hmac || "");
    if (!origen || !token) return;
    if (!window.confirm("¿Bloquear este origen? Las solicitudes futuras recibirán HTTP 403. Las rutas administrativas seguirán accesibles para evitar un autobloqueo.")) return;
    const entrada = window.prompt("Duración del bloqueo en horas. Escribí 0 para bloquear sin vencimiento.", "24");
    if (entrada === null) return;
    const horas = Number(entrada.trim());
    if (!Number.isInteger(horas) || horas < 0 || horas > 720) {
      setAviso({ tipo: "error", texto: "Ingresá entre 1 y 720 horas, o 0 para un bloqueo sin vencimiento." });
      return;
    }
    try {
      await solicitarApi("/admin/seguridad/origenes/" + encodeURIComponent(origen) + "/bloquear", token, {
        method: "POST",
        body: JSON.stringify({
          horas: horas === 0 ? null : horas,
          nota: "Bloqueo iniciado desde el panel de seguridad",
        }),
      });
      setAviso({ tipo: "success", texto: horas === 0 ? "El origen quedó bloqueado sin vencimiento." : "El origen quedó bloqueado por " + horas + " horas." });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo bloquear el origen." });
    }
  }

  async function desbloquearOrigenGrupo(alerta: Fila) {
    const origen = String(alerta.origen_hmac || "");
    if (!origen || !token) return;
    if (!window.confirm("¿Revocar el bloqueo de este origen? Las nuevas solicitudes dejarán de recibir el rechazo por bloqueo.")) return;
    try {
      const respuesta = await solicitarApi<{ ok: boolean; estado: string }>(
        "/admin/seguridad/origenes/" + encodeURIComponent(origen) + "/desbloquear",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            horas: 4,
            nota: "Desbloqueo iniciado desde la bandeja de alertas",
          }),
        },
      );
      setAviso({
        tipo: respuesta.ok ? "success" : "error",
        texto: respuesta.ok ? "El bloqueo fue revocado y quedó registrado en Auditoría." : "No había un bloqueo vigente para este origen.",
      });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo revocar el bloqueo." });
    }
  }

  async function silenciarTipoGrupo(alerta: Fila) {
    const tipo = String(alerta.tipo || "");
    if (!tipo || !token) return;
    const entrada = window.prompt("¿Durante cuántas horas querés silenciar este tipo? Máximo 168 horas.", "4");
    if (entrada === null) return;
    const horas = Number(entrada.trim());
    if (!Number.isInteger(horas) || horas < 1 || horas > 168) {
      setAviso({ tipo: "error", texto: "El silencio debe durar entre 1 y 168 horas." });
      return;
    }
    if (!window.confirm("Se seguirán contando las señales, pero no se crearán alertas nuevas de este tipo durante " + horas + " horas. ¿Continuar?")) return;
    try {
      await solicitarApi("/admin/seguridad/tipos/" + encodeURIComponent(tipo) + "/silenciar", token, {
        method: "POST",
        body: JSON.stringify({ horas, nota: "Silencio iniciado desde el panel" }),
      });
      setAviso({ tipo: "success", texto: "El tipo de alerta quedó silenciado por " + horas + " horas." });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo silenciar el tipo." });
    }
  }

  function abrirSolicitudesRelacionadas(alerta: Fila) {
    const requestId = String(alerta.request_id || "");
    const origen = String(alerta.origen_hmac || "");
    const ventana = String(alerta.ventana_utc || "");
    setSeccion("solicitudes");
    setBusqueda(requestId);
    setFiltroOrigenSolicitudes(origen);
    setFiltroDesdeSolicitudes(ventana);
    setFiltroHastaSolicitudes(ventana);
    setOffset(0);
    setAviso({
      tipo: "success",
      texto: "Se abrió la telemetría HTTP filtrada por origen HMAC y ventana UTC. Si la solicitud ocurrió antes de activar esta correlación, no tendrá huella asociada.",
    });
  }

  async function descargarAlertasCsv() {
    if (!token) return;
    try {
      const query = new URLSearchParams({
        severidad: filtroSeveridadSeguridad,
        estado: filtroEstadoSeguridad,
        orden: ordenSeguridad,
        q: busqueda,
      });
      if (filtroDesdeSeguridad) query.set("desde", filtroDesdeSeguridad);
      if (filtroHastaSeguridad) query.set("hasta", filtroHastaSeguridad);
      const respuesta = await fetch("/mobile/soporte/admin/seguridad/exportar.csv?" + query.toString(), {
        headers: { "X-Support-Admin-Token": token },
        cache: "no-store",
      });
      if (!respuesta.ok) {
        if (respuesta.status === 401) cerrarSesion();
        throw new Error(
          respuesta.status === 403
            ? "Tu cuenta no tiene permisos para exportar este archivo."
            : "No se pudo exportar el archivo CSV.",
        );
      }
      const contenido = await respuesta.blob();
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = "alertas-seguridad.csv";
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(url);
      setAviso({ tipo: "success", texto: "Se generó el CSV de alertas." });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo exportar el CSV." });
    }
  }

  async function copiarRequestId(requestId: string) {
    if (!requestId) return;
    try {
      await navigator.clipboard.writeText(requestId);
      setRequestIdCopiado(requestId);
      window.setTimeout(() => {
        setRequestIdCopiado((actual) => actual === requestId ? "" : actual);
      }, 1800);
    } catch {
      setAviso({ tipo: "error", texto: "No se pudo copiar el Request ID. Seleccionalo manualmente." });
    }
  }

  // Comprueba la salud sin dejar sondeos colgados ni acumular solicitudes simultáneas.
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    let solicitudEnCurso = false;
    let controladorActivo: AbortController | null = null;

    const comprobarSalud = async () => {
      if (solicitudEnCurso) return;
      solicitudEnCurso = true;
      const controlador = new AbortController();
      controladorActivo = controlador;
      const limite = window.setTimeout(() => controlador.abort(), 10_000);
      const inicio = window.performance.now();

      try {
        const respuesta = await fetch("/mobile/health", {
          cache: "no-store",
          signal: controlador.signal,
        });
        const duracion = Math.round(window.performance.now() - inicio);
        if (!vigente) return;
        setLatenciaApi(duracion);
        setChequeoApiEn(new Date());
        if (respuesta.status === 503) {
          setEstadoApi("degradada");
          return;
        }
        if (!respuesta.ok) {
          setEstadoApi("error");
          return;
        }
        const resultado: unknown = await respuesta.json().catch(() => null);
        if (!vigente) return;
        if (controlador.signal.aborted) {
          setEstadoApi("sin_respuesta");
          setChequeoApiEn(new Date());
          return;
        }
        setEstadoApi(
          typeof resultado === "object" && resultado !== null && "estado" in resultado && resultado.estado === "ok"
            ? "operativa"
            : "error",
        );
      } catch {
        if (vigente) {
          setEstadoApi("sin_respuesta");
          setChequeoApiEn(new Date());
        }
      } finally {
        window.clearTimeout(limite);
        if (controladorActivo === controlador) controladorActivo = null;
        solicitudEnCurso = false;
      }
    };

    void comprobarSalud();
    const temporizador = enVivo
      ? window.setInterval(() => void comprobarSalud(), intervaloActualizacion * 1000)
      : undefined;
    return () => {
      vigente = false;
      controladorActivo?.abort();
      if (temporizador) window.clearInterval(temporizador);
    };
  }, [token, enVivo, intervaloActualizacion]);

  // Limpia la sesión local y restablece los datos visibles del panel.
  const cerrarSesion = useCallback(() => {
    const tokenActual = token;
    if (tokenActual) {
      void solicitarApi("/admin/logout", tokenActual, { method: "POST" }).catch(() => undefined);
    }
    window.sessionStorage.removeItem(CLAVE_SESION);
    window.sessionStorage.removeItem("rc_dashboard_user");
    window.sessionStorage.removeItem("rc_soporte_admin_token");
    setToken("");
    setUsuarioAdmin("");
    setDatos({ items: [], total: 0 });
    setAlertasAbiertas(0);
    setOffset(0);
    setBorradoresReportes({});
    setAviso(null);
  }, [token]);

  // Consulta al backend los datos de la sección y los filtros activos.
  const pedirSeccion = useCallback(async (seccionActual: Seccion, tokenActual: string, termino: string, offsetActual: number, metodoHttp: string, estadoHttp: string, lentasHttp: boolean, prioridadConductores: PrioridadRevision, estadoReclamo: string, estadoReintegro: string, severidadSeguridad: string, estadoSeguridad: string, desdeSeguridad: string, hastaSeguridad: string, ordenSeguridadActual: string, origenSolicitudes: string, desdeSolicitudes: string, hastaSolicitudes: string, signal: AbortSignal): Promise<DatosSeccion> => {
    if (seccionActual === "inicio") {
      const [overviewResult, diagnosticoResult] = await Promise.allSettled([
        solicitarApi<Record<string, number>>("/admin/overview?limit=1", tokenActual, { signal }),
        solicitarApi<{ diagnostico?: Diagnostico }>("/admin/diagnostico?limit=1", tokenActual, { signal }),
      ]);
      const [seguridad, conductores, actividad, reservas, tickets] = await Promise.allSettled([
        solicitarApi<{ resumen?: ResumenSeguridad }>("/admin/seguridad?limit=1", tokenActual, { signal }),
        solicitarApi<{ resumen?: ResumenConductores }>("/admin/conductores-seguridad?limit=1", tokenActual, { signal }),
        solicitarApi<{ items?: Fila[]; total?: number }>("/admin/actividad?limit=6", tokenActual, { signal }),
        solicitarApi<{ items?: Fila[]; total?: number }>("/admin/reservas?estado=pendiente&limit=5", tokenActual, { signal }),
        solicitarApi<{ tickets?: Fila[]; total?: number }>("/tickets/admin?estado=abiertos&limit=5", tokenActual, { signal }),
      ]);
      return {
        items: [],
        total: 0,
        overview: overviewResult.status === "fulfilled" ? overviewResult.value : undefined,
        overviewError: overviewResult.status === "rejected",
        diagnostico: diagnosticoResult.status === "fulfilled" ? diagnosticoResult.value.diagnostico : undefined,
        seguridadResumen: seguridad.status === "fulfilled" ? seguridad.value.resumen : undefined,
        conductoresResumen: conductores.status === "fulfilled" ? conductores.value.resumen : undefined,
        actividadReciente: actividad.status === "fulfilled" && Array.isArray(actividad.value.items) ? actividad.value.items : [],
        actividadDisponible: actividad.status === "fulfilled",
        reservasPendientesRecientes: reservas.status === "fulfilled" && Array.isArray(reservas.value.items)
          ? reservas.value.items
          : [],
        reservasDisponibles: reservas.status === "fulfilled",
        ticketsAbiertosRecientes: tickets.status === "fulfilled" && Array.isArray(tickets.value.tickets)
          ? tickets.value.tickets
          : [],
        ticketsDisponibles: tickets.status === "fulfilled",
      };
    }
    if (seccionActual === "seguridad") {
      const query = new URLSearchParams({
        limit: String(TAMANO_PAGINA),
        offset: String(offsetActual),
        severidad: severidadSeguridad,
        estado: estadoSeguridad,
        orden: ordenSeguridadActual,
      });
      if (termino.trim()) query.set("q", termino.trim());
      if (desdeSeguridad) query.set("desde", desdeSeguridad);
      if (hastaSeguridad) query.set("hasta", hastaSeguridad);
      const respuesta = await solicitarApi<Record<string, unknown>>("/admin/seguridad/grupos?" + query.toString(), tokenActual, { signal });
      return {
        items: (Array.isArray(respuesta.items) ? respuesta.items : []) as Fila[],
        total: Number(respuesta.total || 0),
        seguridadResumen: respuesta.resumen as ResumenSeguridad | undefined,
        responsables: Array.isArray(respuesta.responsables) ? respuesta.responsables as DatosSeccion["responsables"] : [],
      };
    }
    if (seccionActual === "resumen") {
      const [diagnostico, solicitudes] = await Promise.all([
        solicitarApi<{ diagnostico?: Diagnostico; total?: number }>("/admin/diagnostico?limit=1", tokenActual, { signal }),
        solicitarApi<{ items?: Fila[]; total?: number; resumen?: ResumenSolicitudes }>("/admin/solicitudes?limit=300", tokenActual, { signal }),
      ]);
      // La auditoría persistida es secundaria: si falla la base, igual mostramos
      // diagnóstico, salud HTTP y el buffer en memoria para poder investigar.
      let actividad: { items?: Fila[]; total?: number } = { items: [], total: 0 };
      try {
        actividad = await solicitarApi<{ items?: Fila[]; total?: number }>("/admin/actividad?limit=8", tokenActual, { signal });
      } catch {
        actividad = { items: [], total: 0 };
      }
      let seguridad: { items?: Fila[]; total?: number; resumen?: ResumenSeguridad } = {};
      try {
        seguridad = await solicitarApi<{ items?: Fila[]; total?: number; resumen?: ResumenSeguridad }>("/admin/seguridad?limit=5", tokenActual, { signal });
      } catch {
        seguridad = {};
      }
      let reclamos: { resumen?: ResumenReclamos } = {};
      try {
        reclamos = await solicitarApi<{ resumen?: ResumenReclamos }>("/tickets/admin?limit=1", tokenActual, { signal });
      } catch {
        reclamos = {};
      }
      return {
        items: actividad.items || [],
        total: actividad.total || 0,
        actividadReciente: actividad.items || [],
        diagnostico: diagnostico.diagnostico,
        solicitudesRecientes: solicitudes.items || [],
        solicitudesTotal: Number(solicitudes.total || 0),
        solicitudesResumen: solicitudes.resumen,
        seguridadResumen: seguridad.resumen,
        alertasSeguridadRecientes: seguridad.items || [],
        reclamosResumen: reclamos.resumen,
      };
    }

    const configuracion = CONFIGURACION[seccionActual];
    const query = new URLSearchParams({ limit: String(TAMANO_PAGINA), offset: String(offsetActual) });
    if (termino.trim()) query.set("q", termino.trim());
    if (seccionActual === "solicitudes") {
      if (metodoHttp !== "ALL") query.set("metodo", metodoHttp);
      if (estadoHttp !== "all") query.set("clase_estado", estadoHttp);
      if (lentasHttp) query.set("solo_lentas", "true");
      if (origenSolicitudes) query.set("origen_hmac", origenSolicitudes);
      if (desdeSolicitudes) query.set("desde", desdeSolicitudes);
      if (hastaSolicitudes) query.set("hasta", hastaSolicitudes);
    }
    if (seccionActual === "conductores_seguridad" && prioridadConductores !== "todas") {
      query.set("prioridad", prioridadConductores);
    }
    if (seccionActual === "reclamos" && estadoReclamo !== "todos") {
      query.set("estado", estadoReclamo);
    }
    if (seccionActual === "reintegros" && estadoReintegro !== "todos") {
      query.set("estado", estadoReintegro);
    }
    const ruta = seccionActual === "reclamos" ? "/tickets/admin" : configuracion.ruta;
    const respuesta = await solicitarApi<Record<string, unknown>>(`${ruta}?${query.toString()}`, tokenActual, { signal });
    const filas = seccionActual === "reclamos"
      ? (Array.isArray(respuesta.tickets) ? respuesta.tickets : [])
      : (Array.isArray(respuesta.items) ? respuesta.items : []);
    return {
      items: filas as Fila[],
      total: Number(respuesta.total ?? filas.length),
      resumen: seccionActual === "reintegros"
        ? respuesta.resumen as DatosSeccion["resumen"]
        : undefined,
      solicitudesResumen: seccionActual === "solicitudes" ? respuesta.resumen as ResumenSolicitudes | undefined : undefined,
      reclamosResumen: seccionActual === "reclamos" ? respuesta.resumen as ResumenReclamos | undefined : undefined,
      conductoresResumen: seccionActual === "conductores_seguridad" ? respuesta.resumen as ResumenConductores | undefined : undefined,
      periodosConductores: seccionActual === "conductores_seguridad" ? respuesta.periodos as DatosSeccion["periodosConductores"] : undefined,
      aclaracionConductores: seccionActual === "conductores_seguridad" && typeof respuesta.aclaracion === "string" ? respuesta.aclaracion : undefined,
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    let secuenciaSolicitud = 0;
    let solicitudEnCurso = false;
    const controlador = new AbortController();

    // Solo la consulta más reciente puede modificar el estado de la sección.
    const actualizar = async (silencioso: boolean) => {
      if (!vigente || solicitudEnCurso) return;
      solicitudEnCurso = true;
      const secuenciaActual = ++secuenciaSolicitud;
      if (!silencioso && vigente) setCargando(true);
      try {
        const respuesta = await pedirSeccion(seccion, token, busqueda, offset, filtroMetodoHttp, filtroEstadoHttp, soloLentasHttp, filtroPrioridadConductores, filtroEstadoReclamo, filtroEstadoReintegro, filtroSeveridadSeguridad, filtroEstadoSeguridad, filtroDesdeSeguridad, filtroHastaSeguridad, ordenSeguridad, filtroOrigenSolicitudes, filtroDesdeSolicitudes, filtroHastaSolicitudes, controlador.signal);
        if (!vigente || secuenciaActual !== secuenciaSolicitud) return;
        setDatos(respuesta);
        if (respuesta.overview) setResumenInicio(respuesta.overview);
        if (respuesta.diagnostico) setDiagnosticoGlobal(respuesta.diagnostico);
        if (respuesta.seguridadResumen) setSeguridadGlobal(respuesta.seguridadResumen);
        if (respuesta.conductoresResumen) setConductoresGlobal(respuesta.conductoresResumen);
        setActualizado(new Date());
        if (respuesta.overviewError) {
          setAviso({
            tipo: "error",
            texto: "El resumen general no respondió. El resto del panel se cargó y podés volver a actualizar.",
          });
        } else {
          setAviso((anterior) => anterior?.tipo === "success" ? anterior : null);
        }
        if (seccion === "reclamos") {
          setBorradores((actuales) => {
            const siguientes = { ...actuales };
            for (const fila of respuesta.items as Ticket[]) {
              if (!siguientes[fila.id]) siguientes[fila.id] = {
                estado: fila.estado,
                prioridad: fila.prioridad,
                notas_internas: fila.notas_internas || "",
                respuesta_usuario: fila.respuesta_usuario || "",
                motivo_estado: fila.motivo_estado || "",
              };
            }
            for (const id of Object.keys(siguientes)) {
              if (!respuesta.items.some((fila) => String(fila.id) === id)) delete siguientes[id];
            }
            return siguientes;
          });
        }
        if (seccion === "reportes") {
          setBorradoresReportes((actuales) => {
            const siguientes = { ...actuales };
            for (const fila of respuesta.items) {
              const id = String(fila.id ?? "");
              if (id && !siguientes[id]) {
                siguientes[id] = {
                  estado: fila.estado_revision === "revisado" || fila.estado_revision === "accion_tomada" ? fila.estado_revision : "pendiente",
                  nota_interna: String(fila.nota_interna || ""),
                };
              }
            }
            for (const id of Object.keys(siguientes)) {
              if (!respuesta.items.some((fila) => String(fila.id) === id)) delete siguientes[id];
            }
            return siguientes;
          });
        }
      } catch (error) {
        if (!vigente || secuenciaActual !== secuenciaSolicitud) return;
        const status = (error as Error & { status?: number }).status;
        if (status === 401) {
          cerrarSesion();
          setAviso({ tipo: "error", texto: "La sesión venció. Ingresá nuevamente para continuar." });
        } else if (status === 403) {
          // Un 403 indica falta de permisos para este recurso, no una sesión inválida.
          // Mantener la sesión evita expulsar al administrador de todo el dashboard.
          setAviso({ tipo: "error", texto: "Tu cuenta no tiene permisos para consultar esta sección. La sesión sigue activa." });
        } else {
          setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos cargar los datos." });
        }
      } finally {
        solicitudEnCurso = false;
        if (vigente && secuenciaActual === secuenciaSolicitud) setCargando(false);
      }
    };

    void actualizar(false);
    const temporizador = enVivo
      ? window.setInterval(() => void actualizar(true), intervaloActualizacion * 1000)
      : undefined;
    return () => {
      vigente = false;
      controlador.abort();
      if (temporizador) window.clearInterval(temporizador);
    };
  }, [token, seccion, busqueda, offset, pedirSeccion, cerrarSesion, filtroMetodoHttp, filtroEstadoHttp, soloLentasHttp, filtroPrioridadConductores, filtroEstadoReclamo, filtroEstadoReintegro, filtroSeveridadSeguridad, filtroEstadoSeguridad, filtroDesdeSeguridad, filtroHastaSeguridad, ordenSeguridad, filtroOrigenSolicitudes, filtroDesdeSolicitudes, filtroHastaSolicitudes, revisionDatos, enVivo, intervaloActualizacion]);

  // Guarda la sesión emitida por el backend y abre el resumen administrativo.
  const iniciarSesion = useCallback((sesion: SesionAdmin) => {
    setCargando(true);
    window.sessionStorage.setItem(CLAVE_SESION, sesion.access_token);
    window.sessionStorage.setItem("rc_dashboard_user", sesion.usuario);
    window.sessionStorage.removeItem("rc_soporte_admin_token");
    setToken(sesion.access_token);
    setUsuarioAdmin(sesion.usuario);
    setSeccion(INICIO_OPERATIVO_HABILITADO ? "inicio" : "resumen");
    setBusqueda("");
    setAviso(null);
  }, []);

  const seccionActual = secciones.find((item) => item.id === seccion) || secciones[0];
  const reclamos = useMemo(() => datos.items as Ticket[], [datos.items]);
  const entornoActual = String(diagnosticoGlobal?.entorno ?? "").trim().toLowerCase();
  const datosDesactualizados = actualizado !== null && ahora.getTime() - actualizado.getTime() > 5 * 60_000;
  const serviciosDiagnostico = diagnosticoGlobal?.servicios || {};

  useEffect(() => {
    const temporizador = window.setInterval(() => setAhora(new Date()), 15_000);
    return () => window.clearInterval(temporizador);
  }, []);

  useEffect(() => {
    if (!menuMovilAbierto) return;
    const desbordamientoAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const enfocarPrimeraOpcion = () => {
      menuMovilRef.current
        ?.querySelector<HTMLButtonElement>(".sidebar-link:not(:disabled)")
        ?.focus();
    };
    const cerrarConEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        setMenuMovilAbierto(false);
        return;
      }
      if (evento.key !== "Tab") return;
      const elementos = menuMovilRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!elementos?.length) return;
      const primero = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };
    const cerrarEnPantallaAmplia = () => {
      if (window.innerWidth > 640) setMenuMovilAbierto(false);
    };
    window.addEventListener("keydown", cerrarConEscape);
    window.addEventListener("resize", cerrarEnPantallaAmplia);
    enfocarPrimeraOpcion();
    return () => {
      document.body.style.overflow = desbordamientoAnterior;
      window.removeEventListener("keydown", cerrarConEscape);
      window.removeEventListener("resize", cerrarEnPantallaAmplia);
      if (window.innerWidth <= 640) menuMovilTriggerRef.current?.focus();
    };
  }, [menuMovilAbierto]);

  useEffect(() => {
    if (!token || !BUSQUEDA_GLOBAL_HABILITADA) return;
    const manejarAtajo = (evento: KeyboardEvent) => {
      if ((evento.metaKey || evento.ctrlKey) && evento.key.toLowerCase() === "k") {
        evento.preventDefault();
        setBusquedaGlobalAbierta(true);
      } else if (evento.key === "Escape") {
        setBusquedaGlobalAbierta(false);
      }
    };
    window.addEventListener("keydown", manejarAtajo);
    return () => window.removeEventListener("keydown", manejarAtajo);
  }, [token]);

  // Mantiene el foco dentro del diálogo y lo devuelve al control que lo abrió.
  useEffect(() => {
    if (!BUSQUEDA_GLOBAL_HABILITADA || !busquedaGlobalAbierta) return;
    focoAnteriorBusquedaRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const desbordamientoAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialogo = dialogoBusquedaGlobalRef.current;
    if (!dialogo) {
      document.body.style.overflow = desbordamientoAnterior;
      return;
    }
    const selectorInteractivos =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    dialogo.querySelector<HTMLInputElement>("input")?.focus();

    const contenerFoco = (evento: KeyboardEvent) => {
      if (evento.key !== "Tab") return;
      const interactivos = Array.from(
        dialogo.querySelectorAll<HTMLElement>(selectorInteractivos),
      ).filter((elemento) => elemento.getAttribute("aria-hidden") !== "true");
      if (!interactivos.length) {
        evento.preventDefault();
        dialogo.focus();
        return;
      }
      const primero = interactivos[0];
      const ultimo = interactivos[interactivos.length - 1];
      if (!dialogo.contains(document.activeElement)) {
        evento.preventDefault();
        (evento.shiftKey ? ultimo : primero).focus();
        return;
      }
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener("keydown", contenerFoco);
    return () => {
      document.removeEventListener("keydown", contenerFoco);
      document.body.style.overflow = desbordamientoAnterior;
      const focoAnterior = focoAnteriorBusquedaRef.current;
      focoAnteriorBusquedaRef.current = null;
      if (focoAnterior?.isConnected) focoAnterior.focus();
    };
  }, [busquedaGlobalAbierta]);

  useEffect(() => {
    if (!BUSQUEDA_GLOBAL_HABILITADA || !busquedaGlobalAbierta || consultaGlobal.trim().length < 2) {
      setResultadosGlobales([]);
      setBuscandoGlobal(false);
      return;
    }
    let vigente = true;
    const controlador = new AbortController();
    const temporizador = window.setTimeout(async () => {
      setBuscandoGlobal(true);
      try {
        const respuesta = await solicitarApi<{ items?: Array<{ tipo: string; id: string; titulo: string; detalle: string; estado: string; seccion: string }> }>(
          "/admin/buscar?q=" + encodeURIComponent(consultaGlobal.trim()) + "&limit=5",
          token,
          { signal: controlador.signal },
        );
        if (vigente) setResultadosGlobales(respuesta.items || []);
      } catch {
        if (vigente) setResultadosGlobales([]);
      } finally {
        if (vigente) setBuscandoGlobal(false);
      }
    }, 250);
    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [busquedaGlobalAbierta, consultaGlobal, token]);

  // Actualiza el borrador local de un reclamo antes de enviarlo al servidor.
  function editarTicket(id: string, cambios: Partial<BorradorTicket>) {
    setBorradores((actuales) => ({ ...actuales, [id]: { ...actuales[id], ...cambios } }));
  }

  // Persiste en el backend los cambios del reclamo seleccionado.
  async function guardarTicket(ticket: Ticket) {
    if (!token) return;
    const borrador = borradores[ticket.id] || {
      estado: ticket.estado,
      prioridad: ticket.prioridad,
      notas_internas: ticket.notas_internas || "",
      respuesta_usuario: ticket.respuesta_usuario || "",
      motivo_estado: ticket.motivo_estado || "",
    };
    if ((borrador.estado === "rechazada" || borrador.estado === "no_resuelto") && !borrador.motivo_estado.trim()) {
      setAviso({ tipo: "error", texto: "Indicá el motivo para rechazar la mejora o marcar el reclamo como no resuelto." });
      return;
    }
    setTicketGuardando(ticket.id);
    setAviso(null);
    try {
      const respuesta = await solicitarApi<Ticket>(`/tickets/admin/${encodeURIComponent(ticket.id)}`, token, {
        method: "PATCH",
        body: JSON.stringify(borrador),
      });
      setDatos((actuales) => ({ ...actuales, items: actuales.items.map((fila) => fila.id === ticket.id ? respuesta : fila) }));
      setBorradores((actuales) => ({ ...actuales, [ticket.id]: {
        estado: respuesta.estado,
        prioridad: respuesta.prioridad,
        notas_internas: respuesta.notas_internas || "",
        respuesta_usuario: respuesta.respuesta_usuario || "",
        motivo_estado: respuesta.motivo_estado || "",
      } }));
      setAviso({ tipo: "success", texto: `Se guardaron los cambios de ${ticket.id}.` });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudieron guardar los cambios." });
    } finally {
      setTicketGuardando(null);
    }
  }

  // Actualiza el borrador local de revisión de un reporte.
  function editarReporte(id: string, cambios: Partial<BorradorReporte>) {
    setBorradoresReportes((actuales) => ({
      ...actuales,
      [id]: { ...(actuales[id] || { estado: "pendiente", nota_interna: "" }), ...cambios },
    }));
  }

  // Envía al backend el estado y la nota interna de la revisión.
  async function guardarReporte(reporte: Fila) {
    if (!token) return;
    const id = String(reporte.id ?? "");
    if (!id) return;
    const borrador = borradoresReportes[id] || {
      estado: estadoRevisionDesdeApi(reporte.estado_revision),
      nota_interna: String(reporte.nota_interna || ""),
    };
    setReporteGuardando(id);
    setAviso(null);
    try {
      const actualizado = await solicitarApi<{ reporte_id: string; estado_revision: EstadoRevision; nota_interna: string; revisado_por: string; revisado_en: string }>(
        `/admin/reportes/${encodeURIComponent(id)}`,
        token,
        { method: "PATCH", body: JSON.stringify(borrador) },
      );
      setDatos((actuales) => ({
        ...actuales,
        items: actuales.items.map((fila) => String(fila.id) === id ? { ...fila, ...actualizado } : fila),
      }));
      setBorradoresReportes((actuales) => ({ ...actuales, [id]: { estado: actualizado.estado_revision, nota_interna: actualizado.nota_interna || "" } }));
      setAviso({ tipo: "success", texto: `Se guardó la revisión del reporte ${id.slice(0, 10)}.` });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No se pudo guardar la revisión." });
    } finally {
      setReporteGuardando(null);
    }
  }

  const columnas = seccion === "inicio" || seccion === "resumen" || seccion === "reclamos" || seccion === "seguridad"
    ? []
    : CONFIGURACION[seccion].columnas;
  const totalPendientesInicio = (ALERTAS_ACCIONABLES_HABILITADAS ? Number(seguridadGlobal?.abiertas ?? 0) : 0)
    + Number(resumenInicio.reservas_pendientes ?? 0)
    + Number(conductoresGlobal?.prioridad_alta ?? 0)
    + Number(conductoresGlobal?.prioridad_media ?? 0)
    + Number(resumenInicio.conductores_esperando_verificacion ?? 0)
    + Number(resumenInicio.reportes_mensajes_pendientes ?? 0)
    + Number(resumenInicio.reclamos_abiertos ?? 0)
    + Number(resumenInicio.reintegros_sena_pendientes ?? 0);

  const rutaActual = typeof window === "undefined"
    ? ""
    : window.location.pathname.replace(/\/+$/, "") || "/";
  const rutaDashboard = RUTA_DASHBOARD_CONFIGURADA && rutaActual === RUTA_DASHBOARD_PRIVADA;

  // No existe una ruta administrativa convencional ni un enlace desde la web pública.
  // La ruta opaca reduce descubrimiento casual; el acceso real siempre depende de MFA y sesión válida.
  if (!rutaDashboard) return <PaginaNoDisponibleDashboard />;
  if (!token) return <Login onLogin={iniciarSesion} />;

  return (
    <div className="admin-app">
      {menuMovilAbierto ? (
        <button
          type="button"
          className="mobile-sidebar-backdrop"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMenuMovilAbierto(false)}
        />
      ) : null}
      <aside ref={menuMovilRef} id="admin-navigation" className={`admin-sidebar ${menuMovilAbierto ? "mobile-open" : ""}`} aria-label="Navegación administrativa">
        <div className="admin-brand"><LogoMarca /><div><strong>Ruta Compartida</strong><span>Panel técnico</span></div></div>
        <div className="sidebar-label">PANEL INTERNO</div>
        {["Inicio", "Desarrollo", "Seguridad y comunidad", "Finanzas"].map((grupo) => {
          const opciones = secciones.filter((item) =>
            item.grupo === grupo
            && (INICIO_OPERATIVO_HABILITADO || item.id !== "inicio")
            && (ALERTAS_ACCIONABLES_HABILITADAS || (item.id !== "seguridad" && item.id !== "auditoria"))
          );
          if (!opciones.length) return null;
          return (
            <nav className="sidebar-group" aria-label={grupo} key={grupo}>
              <span className="sidebar-group-title">{grupo}</span>
              {opciones.map((item) => (
                <button type="button" key={item.id} className={`sidebar-link ${seccion === item.id ? "active" : ""}`} aria-current={seccion === item.id ? "page" : undefined} onClick={() => { setSeccion(item.id); setBusqueda(""); setOffset(0); setAviso(null); setMenuMovilAbierto(false); }}>
                  <span className="sidebar-link-symbol">{item.simbolo}</span><span className="sidebar-link-text">{item.titulo}</span>
                  {item.id === "seguridad" && alertasAbiertas > 0 && seccion !== "seguridad" ? <span className="sidebar-count security-count">{alertasAbiertas > 99 ? "99+" : alertasAbiertas}</span> : null}
                  {item.id === "reclamos" && (resumenInicio.reclamos_abiertos ?? 0) > 0 && seccion !== "reclamos" ? <span className="sidebar-count">{resumenInicio.reclamos_abiertos}</span> : null}
                  {item.id === "conductores_seguridad" && ((conductoresGlobal?.prioridad_alta ?? 0) + (conductoresGlobal?.prioridad_media ?? 0)) > 0 ? <span className="sidebar-count">{(conductoresGlobal?.prioridad_alta ?? 0) + (conductoresGlobal?.prioridad_media ?? 0)}</span> : null}
                  {item.id === "reportes" && (resumenInicio.reportes_mensajes_pendientes ?? 0) > 0 ? <span className="sidebar-count">{resumenInicio.reportes_mensajes_pendientes}</span> : null}
                  {item.id === "reintegros" && (resumenInicio.reintegros_sena_pendientes ?? 0) > 0 ? <span className="sidebar-count">{resumenInicio.reintegros_sena_pendientes}</span> : null}
                  {item.id === "licencias" && (resumenInicio.conductores_esperando_verificacion ?? 0) > 0 ? <span className="sidebar-count">{resumenInicio.conductores_esperando_verificacion}</span> : null}
                </button>
              ))}
            </nav>
          );
        })}
        <div className="sidebar-bottom">
          <div className="sidebar-user"><span className="admin-avatar">{(usuarioAdmin || "A").slice(0, 1).toUpperCase()}</span><span><strong>{usuarioAdmin || "admin"}</strong><small>Administrador</small></span></div>
          <button className="sidebar-logout" type="button" onClick={cerrarSesion}><span aria-hidden="true">↪</span> Cerrar sesión</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            ref={menuMovilTriggerRef}
            className="mobile-menu-trigger"
            aria-label={menuMovilAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-controls="admin-navigation"
            aria-expanded={menuMovilAbierto}
            onClick={() => setMenuMovilAbierto((abierto) => !abierto)}
          >
            <span aria-hidden="true">{menuMovilAbierto ? "×" : "☰"}</span>
          </button>
          <div className="breadcrumb"><span>Ruta Compartida</span><span className="breadcrumb-separator">/</span><strong>{seccionActual.titulo}</strong></div>
          <div className="topbar-right">
            {BUSQUEDA_GLOBAL_HABILITADA ? (
              <button className="global-search-trigger" type="button" onClick={() => setBusquedaGlobalAbierta(true)}>
                <span aria-hidden="true">⌕</span><span>Buscar en el panel</span><kbd>⌘ / Ctrl K</kbd>
              </button>
            ) : null}
            <div className="service-status-wrap">
              <button className={`live-status live-${estadoApi}`} type="button" aria-expanded={serviciosAbierto} aria-haspopup="dialog" onClick={() => setServiciosAbierto((abierto) => !abierto)}>
                <span className="live-dot" /> {estadoApi === "comprobando" ? "Comprobando API" : estadoApi === "operativa" ? "API operativa" : estadoApi === "degradada" ? "API degradada" : estadoApi === "sin_respuesta" ? "API sin respuesta" : "Error de API"}{latenciaApi !== null ? ` · ${latenciaApi} ms` : ""}
              </button>
              {serviciosAbierto ? (
                <div className="service-popover" role="dialog" aria-label="Estado de servicios">
                  <div className="service-popover-heading"><strong>Estado de servicios</strong><span>{chequeoApiEn ? "API revisada " + tiempoDesde(chequeoApiEn, ahora) : "Sin chequeo"}</span></div>
                  {([
                    ["API", { estado: estadoApi === "operativa" ? "ok" : estadoApi, comprobado_en: chequeoApiEn?.toISOString() || null, latencia_ms: latenciaApi ?? undefined, detalle: "GET /mobile/health" }],
                    ["Base de datos", { estado: diagnosticoGlobal?.estado_db || "sin_datos", comprobado_en: diagnosticoGlobal?.comprobado_en, latencia_ms: diagnosticoGlobal?.latencia_db_ms, detalle: diagnosticoGlobal ? diagnosticoGlobal.motor_db + " · SELECT 1" : "Esperando diagnóstico" }],
                    ["Notificaciones push", serviciosDiagnostico.notificaciones_push],
                    ["Pagos", serviciosDiagnostico.pagos],
                    ["Mapas", serviciosDiagnostico.mapas],
                  ] as Array<[string, ServicioDiagnostico | undefined]>).map(([nombre, servicio]) => (
                    <div className="service-popover-row" key={nombre}>
                      <span className={`service-status-mark ${claseServicio(servicio?.estado)}`}>{servicio?.estado === "ok" ? "✓" : servicio?.estado === "error" ? "!" : "·"}</span>
                      <div><strong>{nombre}</strong><small>{estadoServicioLegible(servicio?.estado)}{servicio?.latencia_ms !== undefined ? " · " + servicio.latencia_ms + " ms" : ""}</small>{servicio?.detalle ? <small>{servicio.detalle}</small> : null}</div>
                      <time title={servicio?.comprobado_en ? fechaHoraExacta(servicio.comprobado_en) : "No se hizo una comprobación activa"}>{servicio?.comprobado_en ? tiempoDesde(new Date(servicio.comprobado_en), ahora) : "—"}</time>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            <button className="admin-avatar top-avatar" type="button" title="Cerrar sesión" onClick={cerrarSesion}>{(usuarioAdmin || "A").slice(0, 1).toUpperCase()}</button>
          </div>
        </header>
        <div className="admin-content">
          {diagnosticoGlobal ? (
            <AdminEnvironmentNotice
              environment={diagnosticoGlobal.entorno}
              isProduction={entornoActual === "production" || entornoActual === "prod"}
              sqliteWarning={(entornoActual === "production" || entornoActual === "prod") && String(diagnosticoGlobal.motor_db || "").toLowerCase() === "sqlite"}
            />
          ) : null}
          <AdminPageHeader
            eyebrow={seccion === "inicio" ? "CENTRO DE OPERACIONES" : seccion === "resumen" ? "OBSERVABILIDAD" : "PANEL ADMINISTRATIVO"}
            title={seccion === "inicio" ? "Panel de control" : seccionActual.titulo}
            description={seccion === "inicio" ? "Un vistazo claro a la operación, las alertas y las tareas pendientes." : seccion === "resumen" ? "Diagnóstico, infraestructura y comportamiento reciente de la API." : CONFIGURACION[seccion as Exclude<Seccion, "inicio" | "resumen">].descripcion}
          >
            <AdminRefreshControls
              live={enVivo}
              onLiveChange={setEnVivo}
              interval={intervaloActualizacion}
              onIntervalChange={setIntervaloActualizacion}
              updatedLabel={actualizado ? tiempoDesde(actualizado, ahora) : "Esperando datos"}
              updatedTitle={actualizado ? fechaHoraExacta(actualizado) : "Todavía no hay datos"}
              stale={datosDesactualizados}
              refreshing={cargando}
              onRefresh={() => {
                setAviso(null);
                setCargando(true);
                setRevisionDatos((revision) => revision + 1);
              }}
            />
          </AdminPageHeader>

          {aviso ? <AdminNotice type={aviso.tipo}>{aviso.texto}</AdminNotice> : null}

          {seccion === "auditoria" ? (
            <section className="list-section">
              <div className="panel-card audit-intro">
                <div className="audit-intro-icon">▤</div>
                <div><strong>Registro de auditoría</strong><p>Conserva quién realizó una acción, qué recurso afectó, cuándo lo hizo y la nota asociada. Las consultas no exponen IP en claro ni secretos.</p></div>
              </div>
              <div className="list-toolbar"><div className="list-count"><strong>{datos.total.toLocaleString("es-AR")}</strong><span>acciones registradas</span></div></div>
              <TablaDatos items={datos.items} columnas={COLUMNAS.auditoria} vacio="Los cambios de estado, asignaciones, bloqueos y silencios aparecerán acá." />
              <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
            </section>
          ) : seccion === "inicio" ? (
            <section style={{ display: "grid", gap: 20, minWidth: 0 }}>
              <AdminKpiGrid
                items={[
                  { label: "Cuentas registradas", value: datos.overview ? Number(datos.overview.usuarios ?? 0) : null, detail: "Registros conservados en la base" },
                  { label: "Viajes activos", value: datos.overview ? Number(datos.overview.viajes_activos ?? 0) : null, detail: "Publicados y completos" },
                  { label: "Reservas pendientes", value: datos.overview ? Number(datos.overview.reservas_pendientes ?? 0) : null, detail: "Solicitudes que esperan respuesta" },
                  { label: "Acciones auditadas", value: datos.overview ? Number(datos.overview.acciones_hoy ?? 0) : null, detail: "Operaciones desde las 00:00 UTC" },
                ]}
              />
              <AdminAttentionOverview
                loaded={Boolean(datos.overview)}
                loading={cargando}
                hasError={aviso?.tipo === "error"}
                total={totalPendientesInicio}
                updatedLabel={actualizado ? "Actualizado " + tiempoDesde(actualizado, ahora) : "Consultando datos"}
                items={[
                  {
                    key: "seguridad",
                    title: "Alertas de seguridad",
                    count: ALERTAS_ACCIONABLES_HABILITADAS ? Number(seguridadGlobal?.abiertas ?? 0) : 0,
                    detail: Number(seguridadGlobal?.altas ?? 0) + " altas · " + Number(seguridadGlobal?.medias ?? 0) + " medias",
                    icon: "⛨",
                    onSelect: () => { setSeccion("seguridad"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "reservas",
                    title: "Reservas sin responder",
                    count: Number(resumenInicio.reservas_pendientes ?? 0),
                    detail: "Solicitudes de pasajeros pendientes",
                    icon: "⇄",
                    onSelect: () => { setSeccion("reservas"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "conductores_seguridad",
                    title: "Conductores para revisar",
                    count: Number(conductoresGlobal?.prioridad_alta ?? 0) + Number(conductoresGlobal?.prioridad_media ?? 0),
                    detail: Number(conductoresGlobal?.prioridad_alta ?? 0) + " prioridad alta · " + Number(conductoresGlobal?.prioridad_media ?? 0) + " media",
                    icon: "♙",
                    onSelect: () => { setSeccion("conductores_seguridad"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "licencias",
                    title: "Conductores por verificar",
                    count: Number(resumenInicio.conductores_esperando_verificacion ?? 0),
                    detail: "Licencias que esperan revisión",
                    icon: "▣",
                    onSelect: () => { setSeccion("licencias"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "reportes",
                    title: "Reportes de mensajes",
                    count: Number(resumenInicio.reportes_mensajes_pendientes ?? 0),
                    detail: "Denuncias pendientes de revisar",
                    icon: "⚑",
                    onSelect: () => { setSeccion("reportes"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "reclamos",
                    title: "Tickets abiertos",
                    count: Number(resumenInicio.reclamos_abiertos ?? 0),
                    detail: "Bugs, consultas y mejoras en gestión",
                    icon: "▤",
                    onSelect: () => { setSeccion("reclamos"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "reintegros",
                    title: "Reintegros de señas",
                    count: Number(resumenInicio.reintegros_sena_pendientes ?? 0),
                    detail: "Devoluciones que siguen en cola",
                    icon: "$",
                    onSelect: () => { setSeccion("reintegros"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                ].filter((item) => item.count > 0)}
                footnote="Los totales se calculan con registros reales del backend. Las señales de seguridad son indicadores para revisión humana, no pruebas automáticas de una infracción."
              />
              <AdminWorkBoard
                groups={[
                  {
                    key: "reservas",
                    title: "Reservas pendientes",
                    description: "Solicitudes de pasajeros que esperan respuesta",
                    count: Number(resumenInicio.reservas_pendientes ?? 0),
                    available: datos.reservasDisponibles === true,
                    items: (datos.reservasPendientesRecientes || []).map((reserva) => ({
                      id: String(reserva.id || ""),
                      title: String(reserva.origen || "Origen") + " → " + String(reserva.destino || "Destino"),
                      subtitle: String(reserva.cantidad_asientos ?? "—") + " asiento(s) · " + String(reserva.pasajero || "Pasajero") + " · " + String(reserva.id || "").slice(0, 10),
                      status: "Pendiente",
                      priority: "normal" as const,
                      waiting: <FechaRelativa valor={reserva.creado} />,
                      updated: <FechaRelativa valor={reserva.actualizado || reserva.creado} />,
                      onSelect: () => { setSeccion("reservas"); setBusqueda(String(reserva.id || "")); setOffset(0); setAviso(null); },
                    })),
                    onViewAll: () => { setSeccion("reservas"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                  {
                    key: "tickets",
                    title: "Soporte y mejoras",
                    description: "Casos nuevos o que siguen en gestión",
                    count: Number(resumenInicio.reclamos_abiertos ?? 0),
                    available: datos.ticketsDisponibles === true,
                    items: (datos.ticketsAbiertosRecientes || [])
                      .slice()
                      .sort((a, b) => Number(["urgente", "alta"].includes(String(b.prioridad))) - Number(["urgente", "alta"].includes(String(a.prioridad))))
                      .slice(0, 5)
                      .map((ticket) => ({
                      id: String(ticket.id || ""),
                      title: String(ticket.asunto || "Solicitud sin asunto"),
                      subtitle: (TIPOS[String(ticket.tipo || "")] || "Solicitud") + " · " + String(ticket.id || ""),
                      status: ESTADOS[String(ticket.estado) as EstadoTicket] || String(ticket.estado || "Sin estado"),
                      priority: ticket.prioridad === "urgente" || ticket.prioridad === "alta" ? "high" as const : ticket.prioridad === "baja" ? "low" as const : "normal" as const,
                      waiting: <FechaRelativa valor={ticket.creado} />,
                      updated: <FechaRelativa valor={ticket.actualizado || ticket.creado} />,
                      onSelect: () => { setSeccion("reclamos"); setBusqueda(String(ticket.id || "")); setOffset(0); setAviso(null); },
                    })),
                    onViewAll: () => { setSeccion("reclamos"); setBusqueda(""); setOffset(0); setAviso(null); },
                  },
                ]}
              />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", gap: 14, alignItems: "start" }}>
                <AdminActivityFeed
                  loaded={Boolean(datos.overview)}
                  available={datos.actividadDisponible === true}
                  items={(datos.actividadReciente || []).slice(0, 6).map((item, indice) => ({
                    id: String(item.fuente ?? "actividad") + "-" + String(item.id ?? indice),
                    title: humanizarAccion(item.accion),
                    description: String(item.detalle || "Sin detalle adicional"),
                    when: <FechaRelativa valor={item.creado} />,
                    source: item.fuente === "auditoria_api" ? "Auditoría API" : "Actividad de la app",
                    onSelect: () => {
                      setSeccion("actividad");
                      setBusqueda(String(item.accion || ""));
                      setOffset(0);
                      setAviso(null);
                    },
                  }))}
                  onViewAll={() => { setSeccion("actividad"); setBusqueda(""); setOffset(0); setAviso(null); }}
                />
                <AdminQuickLinks
                  items={[
                    { title: "Reservas", description: "Consultar solicitudes de pasajeros", icon: "⇄", onSelect: () => { setSeccion("reservas"); setBusqueda(""); setOffset(0); setAviso(null); } },
                    { title: "Viajes", description: "Revisar publicaciones y recorridos", icon: "⌖", onSelect: () => { setSeccion("viajes"); setBusqueda(""); setOffset(0); setAviso(null); } },
                    { title: "Usuarios", description: "Buscar y consultar cuentas", icon: "♙", onSelect: () => { setSeccion("usuarios"); setBusqueda(""); setOffset(0); setAviso(null); } },
                    { title: "Tickets de soporte", description: "Gestionar bugs y consultas", icon: "▤", onSelect: () => { setSeccion("reclamos"); setBusqueda(""); setOffset(0); setAviso(null); } },
                    { title: "Seguridad", description: "Revisar alertas y señales", icon: "⛨", onSelect: () => { setSeccion("seguridad"); setBusqueda(""); setOffset(0); setAviso(null); } },
                    { title: "Resumen técnico", description: "Ver métricas y estado de servicios", icon: "⌘", onSelect: () => { setSeccion("resumen"); setBusqueda(""); setOffset(0); setAviso(null); } },
                  ]}
                />
              </div>
            </section>
          ) : seccion === "resumen" ? (
            <section className="overview-content dev-overview">
              <SaludMetricasPanel
                token={token}
                enVivo={enVivo}
                intervaloActualizacion={intervaloActualizacion}
              />
              <section className="panel-card security-overview">
                <div className="security-overview-heading">
                  <div><span className="security-kicker">MONITOREO AUTOMÁTICO</span><h2>Seguridad y actividad inusual</h2><p>{datos.seguridadResumen?.abiertas ?? alertasAbiertas} alertas abiertas · {datos.seguridadResumen?.ultimas_24h ?? 0} detectadas en las últimas 24 horas</p></div>
                  <span className={`security-status ${(datos.seguridadResumen?.abiertas ?? alertasAbiertas) > 0 ? "has-alerts" : "all-clear"}`}>{(datos.seguridadResumen?.abiertas ?? alertasAbiertas) > 0 ? "Requiere revisión" : "Sin alertas abiertas"}</span>
                </div>
                {(datos.alertasSeguridadRecientes || []).length ? (
                  <div className="security-overview-list">
                    {(datos.alertasSeguridadRecientes || []).slice(0, 3).map((alerta) => (
                      <article key={String(alerta.id)}><span className={`security-severity severity-${String(alerta.severidad || "media")}`}>{String(alerta.severidad || "media").toUpperCase()}</span><div><strong>{String(alerta.titulo || "Actividad inusual")}</strong><p>{String(alerta.descripcion || "")}</p></div><FechaRelativa valor={alerta.creado} /></article>
                    ))}
                  </div>
                ) : <p className="security-empty-summary">Todavía no se detectaron patrones que superen los umbrales de alerta.</p>}
                {ALERTAS_ACCIONABLES_HABILITADAS ? <button className="secondary dev-full-button" type="button" onClick={() => { setSeccion("seguridad"); setBusqueda(""); setOffset(0); }}>Abrir centro de seguridad <span aria-hidden="true">→</span></button> : null}
              </section>

              <div className="dev-overview-columns">
                <section className="panel-card dev-panel">
                  <div className="panel-heading">
                    <div><h2>Solicitudes recientes</h2><p>{datos.solicitudesTotal ?? 0} solicitudes retenidas en el buffer del proceso actual</p></div>
                    <button className="text-link" type="button" onClick={() => { setSeccion("solicitudes"); setBusqueda(""); setOffset(0); }}>Ver todas <span aria-hidden="true">→</span></button>
                  </div>
                  {(datos.solicitudesRecientes || []).length ? (
                    <div className="dev-request-list">
                      {(datos.solicitudesRecientes || []).slice(0, 8).map((item, i) => {
                        const estado = Number(item.status_code ?? 0);
                        return <div className="dev-request-row" key={String(item.request_id || i)}>
                          <span className={`dev-method method-${String(item.method || "get").toLowerCase()}`}>{String(item.method || "—")}</span>
                          <div className="dev-request-main"><strong>{String(item.path || "Ruta no disponible")}</strong><small><FechaRelativa valor={item.created_at} /> · {String(item.request_id || "Sin request ID")}</small></div>
                          <span className={`dev-http-code ${estado >= 500 ? "is-error" : estado >= 400 ? "is-warning" : "is-success"}`}>{estado || "—"}</span>
                          <small className="dev-duration">{String(item.duration_ms ?? "—")} ms</small>
                        </div>;
                      })}
                    </div>
                  ) : <div className="data-empty compact"><strong>{cargando ? "Cargando solicitudes…" : "Todavía no hay solicitudes registradas"}</strong><p>El buffer empieza a llenarse cuando la app consulta la API.</p></div>}
                </section>

                <section className="panel-card dev-panel dev-errors-panel">
                  <div className="panel-heading"><div><h2>Respuestas HTTP</h2><p>En el buffer reciente del proceso</p></div></div>
                  <div className="dev-error-metrics">
                    <div><span>Errores 5xx</span><strong className="is-error">{datos.solicitudesResumen?.errores_servidor ?? "—"}</strong><small>Fallos del servidor</small></div>
                    <div><span>Respuestas 4xx</span><strong className="is-warning">{datos.solicitudesResumen?.errores_cliente ?? "—"}</strong><small>Errores de cliente / validación</small></div>
                    <div><span>Latencia p95</span><strong>{datos.solicitudesResumen ? `${datos.solicitudesResumen.p95_ms} ms` : "—"}</strong><small>Percentil 95</small></div>
                    <div><span>Solicitudes lentas</span><strong>{datos.solicitudesResumen?.lentas_500ms ?? "—"}</strong><small>500 ms o más</small></div>
                  </div>
                  <p className="dev-help-text">Los contadores se calculan sobre las solicitudes retenidas en el buffer. Cada registro incluye un Request ID para correlacionarlo con los logs estructurados del backend.</p>
                  <button className="secondary dev-full-button" type="button" onClick={() => { setSeccion("solicitudes"); setBusqueda(""); setOffset(0); }}>Abrir monitor HTTP</button>
                </section>
              </div>

              <section className="panel-card dev-panel dev-activity-panel">
                <div className="panel-heading">
                  <div><h2>Cambios de datos recientes</h2><p>Operaciones de escritura exitosas realizadas por usuarios autenticados</p></div>
                  <button className="text-link" type="button" onClick={() => { setSeccion("actividad"); setBusqueda(""); setOffset(0); }}>Ver actividad API <span aria-hidden="true">→</span></button>
                </div>
                {datos.actividadReciente?.length ? <div className="recent-list">{datos.actividadReciente.map((item, i) => <div className="recent-item" key={String(item.id ?? i)}><span className="recent-bullet">↗</span><div><strong>{String(item.accion || "Operación")}</strong><span>{String(item.detalle || "Ruta no disponible")} · {item.fuente === "auditoria_api" ? "Auditoría HTTP" : "Registro funcional"}</span></div><FechaRelativa valor={item.creado} /></div>)}</div> : <div className="data-empty compact"><strong>{cargando ? "Cargando actividad…" : "Todavía no hay cambios de datos registrados"}</strong><p>Este registro no incluye lecturas GET ni errores de solicitudes.</p></div>}
              </section>

              <p className="data-disclaimer"><span aria-hidden="true">i</span> El monitor HTTP conserva las últimas {datos.diagnostico?.buffer_solicitudes_capacidad ?? 300} solicitudes en memoria del proceso y se vacía al reiniciar la API. Solo registra método, ruta, código, duración y request ID; no almacena cuerpos, tokens ni query strings. Los cambios de datos se consultan por separado desde la auditoría persistida.</p>
              <details className="system-info">
                <summary>Información del sistema</summary>
                              <div className="dev-service-grid">
                                <article className="dev-service-card">
                                  <div className="dev-card-heading"><span className="dev-card-icon">↗</span><span>API REST</span></div>
                                  <strong className="dev-value">REST</strong>
                                  <small>API móvil · prefijo /mobile</small>
                                </article>
                                <article className="dev-service-card">
                                  <div className="dev-card-heading"><span className="dev-card-icon">▤</span><span>Persistencia</span></div>
                                  <strong className="dev-value">{datos.diagnostico?.motor_db || "—"}</strong>
                                  <small>{datos.diagnostico?.estado_db === "ok" ? "SELECT 1 correcto" : datos.diagnostico?.estado_db === "error" ? "No se pudo consultar la base" : "Esperando diagnóstico"}{datos.diagnostico ? ` · ${datos.diagnostico.latencia_db_ms} ms` : ""}</small>
                                </article>
                                <article className="dev-service-card">
                                  <div className="dev-card-heading"><span className="dev-card-icon">⌘</span><span>Backend</span></div>
                                  <strong className="dev-value">{datos.diagnostico?.version_api || "—"}</strong>
                                  <small>FastAPI · Python {datos.diagnostico?.version_python || "—"}</small>
                                </article>
                                <article className="dev-service-card">
                                  <div className="dev-card-heading"><span className="dev-card-icon">◉</span><span>Aplicación móvil</span></div>
                                  <strong className="dev-value">{datos.diagnostico?.version_app || "—"}</strong>
                                  <small>Versión mínima: {datos.diagnostico?.version_minima_app || "—"}</small>
                                </article>
                                <article className="dev-service-card">
                                  <div className="dev-card-heading"><span className="dev-card-icon">⚙</span><span>Entorno</span></div>
                                  <strong className="dev-value dev-environment">{datos.diagnostico?.entorno || "—"}</strong>
                                  <small>Configuración activa del backend</small>
                                </article>
                                <button className="dev-service-card dev-service-action" type="button" onClick={() => { setSeccion("endpoints"); setBusqueda(""); setOffset(0); }}>
                                  <div className="dev-card-heading"><span className="dev-card-icon">⌁</span><span>API registrada</span></div>
                                  <strong className="dev-value">{datos.diagnostico?.rutas_registradas ?? "—"}</strong>
                                  <small>Rutas registradas en FastAPI · Ver endpoints →</small>
                                </button>
                              </div>
              </details>
            </section>
          ) : (
            <section className="list-section">
              <div className="list-toolbar">
                <div className="list-count"><strong>{datos.total.toLocaleString("es-AR")}</strong><span>{datos.total === 1 ? "registro" : "registros"}</span></div>
                <label className="search-field"><span aria-hidden="true">⌕</span><input type="search" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setOffset(0); }} placeholder={seccion === "reclamos" ? "Buscar por código, persona o asunto" : "Buscar en este apartado…"} /></label>
              </div>
              {seccion === "reintegros" ? (
                <ReintegrosSenaPanel
                  items={datos.items}
                  resumen={datos.resumen}
                  filtroEstado={filtroEstadoReintegro}
                  onFiltroEstadoChange={(estado) => {
                    setFiltroEstadoReintegro(estado);
                    setOffset(0);
                  }}
                  offset={offset}
                  total={datos.total}
                  tamanoPagina={TAMANO_PAGINA}
                  onCambiarOffset={setOffset}
                  token={token}
                  cargando={cargando}
                  onActualizar={() => setRevisionDatos((valor) => valor + 1)}
                />
              ) : seccion === "conductores_seguridad" ? (
                <>
                  <div className="community-safety-summary">
                    <article><span>Conductores registrados</span><strong>{datos.conductoresResumen?.conductores ?? "—"}</strong><small>Cuentas con rol conductor</small></article>
                    <article><span>Prioridad alta</span><strong className="is-error">{datos.conductoresResumen?.prioridad_alta ?? "—"}</strong><small>Necesitan revisión humana</small></article>
                    <article><span>Reportes pendientes</span><strong className="is-warning">{datos.conductoresResumen?.reportes_pendientes ?? "—"}</strong><small>Sin resolver por moderación</small></article>
                    <article><span>Bloqueos recibidos</span><strong>{datos.conductoresResumen?.bloqueos_recibidos ?? "—"}</strong><small>Bloqueos entre usuarios · 90 días</small></article>
                    <article><span>Calificaciones de 1 o 2</span><strong>{datos.conductoresResumen?.calificaciones_bajas ?? "—"}</strong><small>Últimos 180 días</small></article>
                  </div>
                  <div className="community-safety-toolbar">
                    <div><strong>Prioridad de revisión</strong><span>Se calcula con reportes de mensajes recibidos, bloqueos recibidos y calificaciones recientes.</span></div>
                    <div className="community-safety-actions">
                      <select value={filtroPrioridadConductores} onChange={(e) => { setFiltroPrioridadConductores(e.target.value as PrioridadRevision); setOffset(0); }}>
                        <option value="todas">Todas las prioridades</option>
                        <option value="alta">Alta prioridad</option>
                        <option value="media">Prioridad media</option>
                        <option value="normal">Sin señales destacadas</option>
                      </select>
                      <button className="secondary" type="button" onClick={() => { setSeccion("reclamos"); setBusqueda(""); setOffset(0); }}>Abrir reclamos de usuarios</button>
                    </div>
                  </div>
                  <div className="driver-review-list">
                    {datos.items.length ? datos.items.map((conductor) => {
                      const id = String(conductor.id || "");
                      const prioridad = String(conductor.prioridad_revision || "normal");
                      const senales = Array.isArray(conductor.senales) ? conductor.senales.map(String) : [];
                      const calificaciones = Number(conductor.calificaciones_180d || 0);
                      const promedio = Number(conductor.promedio_calificacion_180d || 0);
                      const email = String(conductor.email || "");
                      return <article className="driver-review-card" key={id}>
                        <div className="driver-review-header">
                          <div><span className="driver-review-eyebrow">CONDUCTOR · {String(conductor.id || "").slice(0, 8)}</span><h3>{String(conductor.nombre || "Sin nombre")}</h3><p>{email} · {String(conductor.ciudad || "Localidad no informada")}</p></div>
                          <span className={`driver-priority priority-${prioridad}`}>{prioridad === "alta" ? "Prioridad alta" : prioridad === "media" ? "Prioridad media" : "Sin señales destacadas"}</span>
                        </div>
                        <div className="driver-review-metrics">
                          <div><strong>{Number(conductor.reportes_recibidos_90d || 0)}</strong><span>Reportes recibidos · 90 días</span><small>{Number(conductor.reportes_pendientes_90d || 0)} pendientes de revisar</small></div>
                          <div><strong>{Number(conductor.bloqueos_recibidos_90d || 0)}</strong><span>Bloqueos recibidos · 90 días</span><small>{Number(conductor.bloqueos_emitidos_90d || 0)} bloqueos hechos por esta cuenta</small></div>
                          <div><strong>{calificaciones ? `${promedio.toFixed(2)} / 5` : "—"}</strong><span>Calificación media · 180 días</span><small>{calificaciones} calificaciones · {Number(conductor.calificaciones_bajas_180d || 0)} puntuaciones de 1 o 2</small></div>
                          <div><strong>{Number(conductor.viajes_publicados || 0)}</strong><span>Viajes publicados</span><small>Volumen de actividad de la cuenta</small></div>
                        </div>
                        {senales.length ? <div className="driver-review-signals">{senales.map((senal, indice) => <span key={indice}>{senal}</span>)}</div> : <p className="driver-review-clear">No hay señales destacadas en los períodos analizados.</p>}
                        <div className="driver-review-actions">
                          <button className="secondary" type="button" onClick={() => { setSeccion("reportes"); setBusqueda(email); setOffset(0); }}>Ver reportes de esta cuenta</button>
                        </div>
                      </article>;
                    }) : <div className="data-empty"><span className="empty-glyph">♙</span><strong>{cargando ? "Analizando conductores…" : "No hay conductores para estos filtros"}</strong><p>Los indicadores se completan cuando existan reportes, bloqueos o calificaciones asociados a cuentas con rol conductor.</p></div>}
                  </div>
                  <p className="community-safety-disclaimer">{datos.aclaracionConductores || "Los reportes, bloqueos y calificaciones son señales comunitarias, no pruebas de una infracción. La prioridad organiza revisiones humanas y nunca suspende cuentas automáticamente."} Los reportes y bloqueos se calculan sobre 90 días; las calificaciones, sobre 180 días.</p>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>
              ) : seccion === "seguridad" ? (
                <>
                  <div className="security-toolbar actionable-security-toolbar">
                    <div>
                      <strong>Alertas agrupadas para revisión</strong>
                      <span>Una fila por tipo, origen HMAC y día UTC. Expandí para consultar cada ocurrencia.</span>
                    </div>
                    <div className="security-toolbar-actions">
                      <button className="secondary" type="button" onClick={() => void descargarAlertasCsv()}>↓ Exportar CSV</button>
                      <button className="secondary" type="button" onClick={() => void solicitarNotificacionesSeguridad()} disabled={permisoNotificaciones === "unsupported" || permisoNotificaciones === "denied"}>
                        {permisoNotificaciones === "granted" ? "Notificaciones activadas" : permisoNotificaciones === "denied" ? "Permiso bloqueado" : permisoNotificaciones === "unsupported" ? "No compatible" : "Activar notificaciones"}
                      </button>
                    </div>
                  </div>
                  <div className="security-filters">
                    <label><span>Severidad</span><select value={filtroSeveridadSeguridad} onChange={(evento) => { setFiltroSeveridadSeguridad(evento.target.value); setOffset(0); }}>
                      <option value="todas">Todas</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option>
                    </select></label>
                    <label><span>Estado</span><select value={filtroEstadoSeguridad} onChange={(evento) => { setFiltroEstadoSeguridad(evento.target.value); setOffset(0); }}>
                      <option value="todos">Todos</option><option value="nueva">Nueva</option><option value="en_revision">En revisión</option><option value="resuelta">Resuelta</option><option value="falso_positivo">Falso positivo</option><option value="mixta">Mixta</option>
                    </select></label>
                    <label><span>Desde (UTC)</span><input type="date" value={filtroDesdeSeguridad} onChange={(evento) => { setFiltroDesdeSeguridad(evento.target.value); setOffset(0); }} /></label>
                    <label><span>Hasta (UTC)</span><input type="date" value={filtroHastaSeguridad} onChange={(evento) => { setFiltroHastaSeguridad(evento.target.value); setOffset(0); }} /></label>
                    <label><span>Ordenar</span><select value={ordenSeguridad} onChange={(evento) => { setOrdenSeguridad(evento.target.value); setOffset(0); }}>
                      <option value="reciente">Más recientes</option><option value="gravedad">Mayor gravedad</option>
                    </select></label>
                    <button className="secondary security-filter-reset" type="button" onClick={() => {
                      setFiltroSeveridadSeguridad("todas"); setFiltroEstadoSeguridad("todos"); setFiltroDesdeSeguridad(""); setFiltroHastaSeguridad(""); setOrdenSeguridad("reciente"); setBusqueda(""); setOffset(0);
                    }}>Limpiar filtros</button>
                  </div>
                  <div className="dev-http-stats security-stats actionable-security-stats">
                    <article><span>Alertas abiertas</span><strong className={(datos.seguridadResumen?.abiertas ?? 0) > 0 ? "is-error" : ""}>{datos.seguridadResumen?.abiertas ?? 0}</strong><small>Nuevas o en revisión</small></article>
                    <article><span>Severidad alta</span><strong className={(datos.seguridadResumen?.altas ?? 0) > 0 ? "is-error" : ""}>{datos.seguridadResumen?.altas ?? 0}</strong><small>Prioridad inmediata</small></article>
                    <article><span>Severidad media</span><strong className={(datos.seguridadResumen?.medias ?? 0) > 0 ? "is-warning" : ""}>{datos.seguridadResumen?.medias ?? 0}</strong><small>Revisar contexto</small></article>
                    <article><span>Severidad baja</span><strong>{datos.seguridadResumen?.bajas ?? 0}</strong><small>Seguimiento</small></article>
                    <article><span>Últimas 24 horas</span><strong>{datos.seguridadResumen?.ultimas_24h ?? 0}</strong><small>Alertas generadas</small></article>
                  </div>
                  <div className="security-alert-list actionable-security-list">
                    {datos.items.length ? datos.items.map((alerta) => {
                      const grupoId = String(alerta.grupo_id || "");
                      const severidad = String(alerta.severidad || "media");
                      const estado = String(alerta.estado || "nueva");
                      const expandida = Boolean(gruposExpandidos[grupoId]);
                      const borrador = borradorGrupo(alerta);
                      const responsables = datos.responsables || [];
                      const ocurrencias = ocurrenciasPorGrupo[grupoId] || [];
                      return (
                        <article className={"security-alert-card actionable-alert-card severity-border-" + severidad} key={grupoId}>
                          <div className="security-alert-top">
                            <span className={"security-severity severity-" + severidad}>
                              {severidad === "alta" ? "▲ Alta" : severidad === "media" ? "● Media" : "○ Baja"}
                            </span>
                            <span className={"security-alert-state security-state-" + estado}>
                              {estado === "nueva" ? "Nueva" : estado === "en_revision" ? "En revisión" : estado === "resuelta" ? "Resuelta" : estado === "falso_positivo" ? "Falso positivo" : "Estados mixtos"}
                            </span>
                            <FechaRelativa valor={alerta.ultima_aparicion} />
                          </div>
                          <h3>{String(alerta.titulo || "Actividad inusual")}</h3>
                          <p>{String(alerta.descripcion || "")}</p>
                          <div className="security-group-metrics">
                            <div><strong>×{Number(alerta.cantidad || 0).toLocaleString("es-AR")}</strong><span>eventos detectados</span></div>
                            <div><strong>{Number(alerta.ocurrencias || 0)}</strong><span>alertas originales</span></div>
                            <div><strong>{Number(alerta.origenes || 0)}</strong><span>{Number(alerta.origenes || 0) === 1 ? "origen" : "orígenes"}</span></div>
                          </div>
                          <div className="security-alert-meta">
                            <span>Origen HMAC · <code>{String(alerta.origen_hmac || "—")}</code></span>
                            <span>Ventana UTC · {String(alerta.ventana_utc || "—")}</span>
                          </div>
                          <div className="security-group-dates">
                            <span>Primera aparición: <FechaRelativa valor={alerta.primera_aparicion} /></span>
                            <span>Última aparición: <FechaRelativa valor={alerta.ultima_aparicion} /></span>
                            <span>Responsable: <strong>{String(alerta.responsable || "Sin asignar")}</strong></span>
                          </div>
                          <div className="security-group-actions">
                            <button className="secondary" type="button" aria-expanded={expandida} onClick={() => void toggleOcurrenciasGrupo(alerta)}>
                              {expandida ? "Ocultar ocurrencias" : "Ver " + Number(alerta.ocurrencias || 0) + " ocurrencias"}
                            </button>
                            <button className="secondary" type="button" onClick={() => abrirSolicitudesRelacionadas(alerta)}>Ver solicitudes relacionadas</button>
                            <button className="secondary security-action-warning" type="button" onClick={() => void bloquearOrigenGrupo(alerta)}>Bloquear origen</button>
                            <button className="secondary" type="button" onClick={() => void desbloquearOrigenGrupo(alerta)}>Desbloquear origen</button>
                            <button className="secondary" type="button" onClick={() => void silenciarTipoGrupo(alerta)}>Silenciar tipo</button>
                          </div>
                          <div className="security-group-editor">
                            <label><span>Estado</span><select value={borrador.estado} onChange={(evento) => editarBorradorGrupo(alerta, { estado: evento.target.value })}>
                              {estado === "mixta" ? <option value="mixta" disabled>Estados mezclados · elegí un estado</option> : null}
                              <option value="nueva">Nueva</option><option value="en_revision">En revisión</option><option value="resuelta">Resuelta</option><option value="falso_positivo">Falso positivo</option>
                            </select></label>
                            <label><span>Responsable</span><select value={borrador.responsable} onChange={(evento) => editarBorradorGrupo(alerta, { responsable: evento.target.value })}>
                              <option value="">Sin asignar</option>
                              {responsables.map((responsable) => <option key={responsable.usuario} value={responsable.usuario}>{responsable.usuario} · {responsable.rol}</option>)}
                            </select></label>
                            <label className="security-note-field"><span>Nota interna (obligatoria para resolver o descartar)</span><input value={borrador.nota} maxLength={500} onChange={(evento) => editarBorradorGrupo(alerta, { nota: evento.target.value })} placeholder="Qué se revisó y por qué se toma esta decisión" /></label>
                            <button className="primary" type="button" onClick={() => void guardarGrupoAlerta(alerta)} disabled={alertaGuardando === grupoId}>
                              {alertaGuardando === grupoId ? "Guardando…" : "Guardar revisión"}
                            </button>
                            <button className="secondary security-resolve-button" type="button" onClick={() => void guardarGrupoAlerta(alerta, "resuelta")} disabled={alertaGuardando === grupoId}>Marcar como resuelta</button>
                            <button className="secondary security-false-positive-button" type="button" onClick={() => void guardarGrupoAlerta(alerta, "falso_positivo")} disabled={alertaGuardando === grupoId}>Marcar falso positivo</button>
                          </div>
                          {expandida ? (
                            <div className="security-occurrences">
                              <div className="security-occurrences-heading"><strong>Ocurrencias individuales</strong><span>{cargandoOcurrencias === grupoId ? "Cargando…" : ocurrencias.length + " registros"}</span></div>
                              {cargandoOcurrencias === grupoId ? <div className="data-empty compact">Cargando detalle…</div> : ocurrencias.length ? ocurrencias.map((ocurrencia) => (
                                <div className="security-occurrence" key={String(ocurrencia.id)}>
                                  <div><strong>{String(ocurrencia.metodo || "—")} {String(ocurrencia.ruta || "—")}</strong><small>HTTP {String(ocurrencia.estado_http ?? "—")} · <FechaRelativa valor={ocurrencia.creado} /></small><small>Request ID · {String(ocurrencia.request_id || "No disponible")}</small></div>
                                  <span className="security-occurrence-state">{String(ocurrencia.estado_gestion || "nueva").replaceAll("_", " ")}</span>
                                </div>
                              )) : <p className="security-empty-occurrences">No hay ocurrencias disponibles para este grupo.</p>}
                            </div>
                          ) : null}
                        </article>
                      );
                    }) : <div className="data-empty"><span className="empty-glyph">⛨</span><strong>{cargando ? "Analizando eventos…" : "No hay alertas para estos filtros"}</strong><p>Probá ampliar el rango de fechas o cambiar la severidad y el estado.</p></div>}
                  </div>
                  <p className="security-privacy-note">Privacidad: se conserva una huella HMAC irreversible, nunca la IP en claro. La correlación HTTP filtra por huella HMAC y ventana UTC. Las solicitudes anteriores a la activación de esta función no tienen una huella asociada.</p>
                  <div className="security-audit-link"><button className="text-link" type="button" onClick={() => { setSeccion("auditoria"); setBusqueda(""); setOffset(0); }}>Ver auditoría de acciones →</button></div>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>              ) : seccion === "solicitudes" ? (
                <>
                  <div className="dev-http-filters">
                    <label><span>Método</span>
                      <select value={filtroMetodoHttp} onChange={(e) => { setFiltroMetodoHttp(e.target.value); setOffset(0); }}>
                        <option value="ALL">Todos</option>
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                        <option value="PUT">PUT</option>
                        <option value="PATCH">PATCH</option>
                        <option value="DELETE">DELETE</option>
                      </select>
                    </label>
                    <label><span>Respuesta</span>
                      <select value={filtroEstadoHttp} onChange={(e) => { setFiltroEstadoHttp(e.target.value); setOffset(0); }}>
                        <option value="all">Todos los estados</option>
                        <option value="success">2xx / 3xx · Correctas</option>
                        <option value="client_error">4xx · Cliente</option>
                        <option value="server_error">5xx · Servidor</option>
                      </select>
                    </label>
                    <label className="dev-slow-toggle">
                      <input type="checkbox" checked={soloLentasHttp} onChange={(e) => { setSoloLentasHttp(e.target.checked); setOffset(0); }} />
                      <span>Solo lentas (&gt; 500 ms)</span>
                    </label>
                    <button className="secondary dev-filter-reset" type="button" onClick={() => { setFiltroMetodoHttp("ALL"); setFiltroEstadoHttp("all"); setSoloLentasHttp(false); setFiltroOrigenSolicitudes(""); setFiltroDesdeSolicitudes(""); setFiltroHastaSolicitudes(""); setBusqueda(""); setOffset(0); }}>Limpiar filtros</button>
                  </div>

                  {filtroOrigenSolicitudes ? (
                    <div className="http-origin-correlation">
                      <div><strong>Solicitudes relacionadas con una alerta</strong><span>Origen HMAC · {filtroOrigenSolicitudes} · Ventana UTC · {filtroDesdeSolicitudes || "sin fecha"}{filtroHastaSolicitudes && filtroHastaSolicitudes !== filtroDesdeSolicitudes ? " a " + filtroHastaSolicitudes : ""}</span></div>
                      <button className="secondary" type="button" onClick={() => { setFiltroOrigenSolicitudes(""); setFiltroDesdeSolicitudes(""); setFiltroHastaSolicitudes(""); setBusqueda(""); setOffset(0); }}>Quitar correlación</button>
                    </div>
                  ) : null}
                  <div className="dev-http-stats">
                    <article><span>Solicitudes retenidas</span><strong>{datos.solicitudesResumen?.total ?? "—"}</strong><small>de {datos.solicitudesResumen?.capacidad ?? 300} disponibles</small></article>
                    <article><span>Errores de servidor</span><strong className="is-error">{datos.solicitudesResumen?.errores_servidor ?? "—"}</strong><small>HTTP 5xx</small></article>
                    <article><span>Errores de cliente</span><strong className="is-warning">{datos.solicitudesResumen?.errores_cliente ?? "—"}</strong><small>HTTP 4xx</small></article>
                    <article><span>Latencia promedio</span><strong>{datos.solicitudesResumen ? `${datos.solicitudesResumen.promedio_ms} ms` : "—"}</strong><small>p95: {datos.solicitudesResumen ? `${datos.solicitudesResumen.p95_ms} ms` : "—"}</small></article>
                  </div>

                  <div className="panel-card table-panel dev-http-table">
                    {cargando && !datos.items.length ? <div className="loading-panel"><span className="loading-spinner" />Cargando solicitudes…</div> : datos.items.length ? (
                      <div className="dev-request-list dev-request-list-full">
                        {datos.items.map((item, indice) => {
                          const estado = Number(item.status_code ?? 0);
                          const requestId = String(item.request_id || "");
                          return <article className="dev-request-row" key={requestId || indice}>
                            <span className={`dev-method method-${String(item.method || "get").toLowerCase()}`}>{String(item.method || "—")}</span>
                            <div className="dev-request-main">
                              <strong>{String(item.path || "Ruta no disponible")}</strong>
                              <small><FechaRelativa valor={item.created_at} /></small>
                            </div>
                            <span className={`dev-http-code ${estado >= 500 ? "is-error" : estado >= 400 ? "is-warning" : "is-success"}`}>{estado || "—"}</span>
                            <span className="dev-duration">{String(item.duration_ms ?? "—")} ms</span>
                            <button className="dev-copy-request" type="button" onClick={() => void copiarRequestId(requestId)} disabled={!requestId} title="Copiar Request ID">
                              <span className="dev-copy-symbol" aria-hidden="true">{requestIdCopiado === requestId ? "✓" : "⧉"}</span>
                              <span>{requestIdCopiado === requestId ? "Copiado" : "Request ID"}</span>
                            </button>
                            <code className="dev-request-id">{requestId || "Sin ID"}</code>
                          </article>;
                        })}
                      </div>
                    ) : <div className="data-empty"><span className="empty-glyph">⇄</span><strong>{cargando ? "Cargando solicitudes…" : "No hay solicitudes para estos filtros"}</strong><p>Probá quitar un filtro o esperar a que la app genere nuevas solicitudes.</p></div>}
                    <div className="table-footer"><span>{datos.solicitudesResumen?.alcance || "Buffer temporal del proceso actual"}</span><span>Se conservan como máximo 300 registros</span></div>
                  </div>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>
              ) : seccion === "reclamos" ? (
                <>
                  <div className="dev-http-stats community-complaint-stats">
                    <article><span>Reclamos recibidos</span><strong>{datos.reclamosResumen?.total ?? "—"}</strong><small>Total histórico</small></article>
                    <article><span>Abiertos</span><strong className={(datos.reclamosResumen?.abiertos ?? 0) > 0 ? "is-warning" : ""}>{datos.reclamosResumen?.abiertos ?? "—"}</strong><small>Nuevos y en gestión</small></article>
                    <article><span>Reportes de seguridad</span><strong className={(datos.reclamosResumen?.seguridad_abiertos ?? 0) > 0 ? "is-error" : ""}>{datos.reclamosResumen?.seguridad_abiertos ?? "—"}</strong><small>Pendientes de atención</small></article>
                    <article><span>Prioridad alta o urgente</span><strong className={(datos.reclamosResumen?.prioridad_alta_abiertos ?? 0) > 0 ? "is-error" : ""}>{datos.reclamosResumen?.prioridad_alta_abiertos ?? "—"}</strong><small>Casos abiertos</small></article>
                  </div>
                  <div className="community-complaint-toolbar">
                    <label>
                      <span>Estado del reclamo</span>
                      <select value={filtroEstadoReclamo} onChange={(e) => { setFiltroEstadoReclamo(e.target.value); setOffset(0); }}>
                        <option value="todos">Todos los estados</option>
                        <option value="nuevo">Nuevo</option>
                        <option value="en_revision">En revisión</option>
                        <option value="en_progreso">En progreso</option>
                        <option value="resuelto">Resuelto</option>
                        <option value="no_resuelto">No resuelto</option>
                        <option value="aprobada">Aprobada</option>
                        <option value="rechazada">Rechazada</option>
                        <option value="en_desarrollo">En desarrollo</option>
                        <option value="implementada">Implementada</option>
                        <option value="cerrado">Cerrado</option>
                      </select>
                    </label>
                    <button className="secondary" type="button" onClick={() => { setFiltroEstadoReclamo("todos"); setBusqueda(""); setOffset(0); }}>Limpiar filtros</button>
                  </div>
                  <div className="claim-list">
                    {reclamos.length ? reclamos.map((ticket) => <TarjetaReclamo key={ticket.id} ticket={ticket} borrador={borradores[ticket.id] || { estado: ticket.estado, prioridad: ticket.prioridad, notas_internas: ticket.notas_internas || "", respuesta_usuario: ticket.respuesta_usuario || "", motivo_estado: ticket.motivo_estado || "" }} onEditar={editarTicket} onGuardar={guardarTicket} guardando={ticketGuardando === ticket.id} />) : <div className="data-empty"><span className="empty-glyph">◌</span><strong>{cargando ? "Cargando reclamos…" : "No hay reclamos para mostrar"}</strong><p>Los tickets creados desde la web y la app aparecerán en esta bandeja, clasificados por tipo y estado.</p></div>}
                  </div>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>
              ) : seccion === "reportes" ? (
                <>
                  <div className="report-list">
                    {datos.items.length ? datos.items.map((reporte) => {
                      const id = String(reporte.id ?? "");
                      const borrador = borradoresReportes[id] || {
                        estado: estadoRevisionDesdeApi(reporte.estado_revision),
                        nota_interna: String(reporte.nota_interna || ""),
                      };
                      return <TarjetaReporte key={id} reporte={reporte} borrador={borrador} onEditar={editarReporte} onGuardar={guardarReporte} guardando={reporteGuardando === id} />;
                    }) : <div className="data-empty"><span className="empty-glyph">⚑</span><strong>{cargando ? "Cargando reportes…" : "No hay reportes para mostrar"}</strong><p>Los reportes de mensajes que envíen los usuarios aparecerán acá para su revisión.</p></div>}
                  </div>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>
              ) : (
                <>
                  <div className="panel-card table-panel">
                    {cargando && !datos.items.length ? <div className="loading-panel"><span className="loading-spinner" />Cargando datos de la API…</div> : <TablaDatos items={datos.items} columnas={columnas} vacio="No hay datos para los filtros actuales." />}
                    <div className="table-footer"><span>Fuente: backend FastAPI</span><span>Actualización automática cada 20 segundos</span></div>
                  </div>
                  <BarraPaginacion offset={offset} total={datos.total} visibles={datos.items.length} onCambiar={setOffset} />
                </>
              )}
            </section>
          )}
          {BUSQUEDA_GLOBAL_HABILITADA && busquedaGlobalAbierta ? (
            <div className="global-search-backdrop" role="presentation" onMouseDown={(evento) => { if (evento.target === evento.currentTarget) setBusquedaGlobalAbierta(false); }}>
              <section ref={dialogoBusquedaGlobalRef} className="global-search-dialog" role="dialog" aria-modal="true" aria-label="Búsqueda global" tabIndex={-1}>
                <div className="global-search-input-wrap"><span aria-hidden="true">⌕</span><input autoFocus type="search" aria-label="Buscar en el panel de administración" value={consultaGlobal} onChange={(evento) => setConsultaGlobal(evento.target.value)} placeholder="Buscar por ID, usuario, viaje, reserva o ticket…" /><kbd>ESC</kbd></div>
                <div className="global-search-results">
                  {buscandoGlobal ? <div className="global-search-empty">Buscando en los registros…</div> : consultaGlobal.trim().length < 2 ? <div className="global-search-empty">Escribí al menos dos caracteres para buscar.</div> : resultadosGlobales.length ? resultadosGlobales.map((item) => (
                    <button className="global-search-result" type="button" key={item.tipo + "-" + item.id} onClick={() => { setSeccion(item.seccion as Seccion); setBusqueda(item.id); setOffset(0); setBusquedaGlobalAbierta(false); setConsultaGlobal(""); }}>
                      <span className="global-result-type">{item.tipo}</span><span className="global-result-main"><strong>{item.titulo}</strong><small>{item.detalle} · {item.id}</small></span><span className="global-result-state">{item.estado || "Ver"}</span>
                    </button>
                  )) : <div className="global-search-empty">No encontramos coincidencias.</div>}
                </div>
                <div className="global-search-footer">Seleccioná una coincidencia para abrirla · No se muestran correos ni datos documentales.</div>
              </section>
            </div>
          ) : null}
          <footer className="admin-footer"><span>Ruta Compartida <b>·</b> Panel de desarrollo</span><span>Diagnóstico y trazabilidad técnica del backend móvil.</span></footer>
        </div>
      </main>
    </div>
  );
}
