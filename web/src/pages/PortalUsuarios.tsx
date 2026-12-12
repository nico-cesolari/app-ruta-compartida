// Archivo: web/src/pages/PortalUsuarios.tsx
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import LogoRutaCompartida from "../components/LogoRutaCompartida";
import LocalidadAutocomplete from "../components/LocalidadAutocomplete";
import "./PortalUsuarios.css";
import {
  API_MOVIL as API,
  apiPortal as api,
  leerTokenSesion,
  respuestaJson,
  sesionGuardar,
  sesionLimpiar,
} from "../api/portal";

type Seccion = "buscar" | "alertas" | "publicar" | "notificaciones" | "soporte" | "perfil";
type Usuario = { google_id: string; email: string; nombre?: string; telefono?: string | null; ciudad?: string | null; bio?: string | null };
type Viaje = { id: string; origen: string; destino: string; fecha_salida: string; asientos_disponibles: number; precio_por_asiento: number; conductor_id?: string; conductor_nombre?: string; es_demo?: boolean };
type Vehiculo = { id: string; marca_modelo: string; anio: number; patente: string; color?: string; tipo_vehiculo?: string; estado: string; estado_patente: string; es_principal: boolean; revision: number };
type VehiculoPiloto = { marca_modelo: string; anio: number; color: string; tipo_vehiculo: string; foto_vehiculo?: string | null; es_principal: boolean };
type ConductorPiloto = { id: string; nombre: string; foto?: string | null; ciudad: string; bio: string; es_demo: true; vehiculos: VehiculoPiloto[] };
type PreferenciasWeb = { radioBusquedaKm: 5 | 10 | 25 | 50 | 100; modoColor: "claro" | "oscuro" };
const PREFERENCIAS_WEB_DEFAULT: PreferenciasWeb = { radioBusquedaKm: 25, modoColor: "claro" };
function leerPreferenciasWeb(usuarioId: string): PreferenciasWeb {
  try {
    const guardadas = window.localStorage.getItem("rc_web_preferencias:" + usuarioId);
    if (!guardadas) return { ...PREFERENCIAS_WEB_DEFAULT };
    const valor: unknown = JSON.parse(guardadas);
    if (typeof valor !== "object" || valor === null) return { ...PREFERENCIAS_WEB_DEFAULT };
    const datos = valor as Record<string, unknown>;
    const radios = [5, 10, 25, 50, 100] as const;
    return {
      radioBusquedaKm: radios.includes(datos.radioBusquedaKm as PreferenciasWeb["radioBusquedaKm"])
        ? datos.radioBusquedaKm as PreferenciasWeb["radioBusquedaKm"]
        : PREFERENCIAS_WEB_DEFAULT.radioBusquedaKm,
      modoColor: datos.modoColor === "oscuro" ? "oscuro" : "claro",
    };
  } catch {
    return { ...PREFERENCIAS_WEB_DEFAULT };
  }
}
type NuevoVehiculo = { marca: string; modelo: string; anio: string; patente: string; color: string; tipo_vehiculo: "auto" | "colectivo" | "trafic"; foto_vehiculo: string };
type Solicitud = { id: string; origen: string; destino: string; fecha_salida: string; estado: string };
type Ticket = { id: string; tipo: string; asunto: string; descripcion: string; estado: string; respuesta_usuario?: string; creado: string };
type Notificacion = { id: string; titulo: string; cuerpo: string; creado: string; leida: number };
type Aviso = { tipo: "ok" | "error"; texto: string };

const ZONA_HORARIA_ARGENTINA = "America/Argentina/Cordoba";

interface PartesFechaArgentina {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
}

/** Descompone un instante según el huso horario que usa la API para los viajes. */
function partesFechaArgentina(fecha: Date): PartesFechaArgentina {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_ARGENTINA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valor = (tipo: string) => Number(partes.find(parte => parte.type === tipo)?.value);
  return {
    anio: valor("year"),
    mes: valor("month"),
    dia: valor("day"),
    hora: valor("hour"),
    minuto: valor("minute"),
    segundo: valor("second"),
  };
}

/** Convierte un datetime-local (sin zona) como hora de Argentina, no del navegador. */
function fechaIso(v: string): string {
  const local = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if (!local) {
    const instante = new Date(v);
    if (Number.isNaN(instante.getTime())) throw new Error("Ingresá una fecha válida.");
    return instante.toISOString();
  }

  const [, anioTexto, mesTexto, diaTexto, horaTexto, minutoTexto, segundoTexto = "0"] = local;
  const objetivo: PartesFechaArgentina = {
    anio: Number(anioTexto),
    mes: Number(mesTexto),
    dia: Number(diaTexto),
    hora: Number(horaTexto),
    minuto: Number(minutoTexto),
    segundo: Number(segundoTexto),
  };
  const localComoUtc = Date.UTC(
    objetivo.anio, objetivo.mes - 1, objetivo.dia,
    objetivo.hora, objetivo.minuto, objetivo.segundo,
  );

  // Resuelve el offset IANA para el instante solicitado; no presupone UTC-3.
  let candidato = localComoUtc;
  for (let intento = 0; intento < 3; intento += 1) {
    const partes = partesFechaArgentina(new Date(candidato));
    const representacionUtc = Date.UTC(
      partes.anio, partes.mes - 1, partes.dia,
      partes.hora, partes.minuto, partes.segundo,
    );
    const siguiente = localComoUtc - (representacionUtc - candidato);
    if (siguiente === candidato) break;
    candidato = siguiente;
  }

  const verificacion = partesFechaArgentina(new Date(candidato));
  const coincide = Object.keys(objetivo).every(
    clave => verificacion[clave as keyof PartesFechaArgentina] === objetivo[clave as keyof PartesFechaArgentina],
  );
  if (!coincide) {
    throw new Error("La fecha y hora ingresadas no son válidas para el huso horario de Argentina.");
  }
  return new Date(candidato).toISOString();
}

/** Muestra los horarios de salida en el mismo huso que valida el servidor. */
function fechaTexto(v: string) {
  const fecha = new Date(v);
  return Number.isNaN(fecha.getTime())
    ? "Fecha a confirmar"
    : new Intl.DateTimeFormat("es-AR", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: ZONA_HORARIA_ARGENTINA,
      }).format(fecha);
}
function precio(v: number) { return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(v || 0); }
function fechaHoraMinimaArgentina(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Cordoba",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const valor = (tipo: string) => partes.find(parte => parte.type === tipo)?.value || "";
  return `${valor("year")}-${valor("month")}-${valor("day")}T${valor("hour")}:${valor("minute")}`;
}
function fechaHoyArgentina(): string { return fechaHoraMinimaArgentina().slice(0, 10); }
const VEHICULO_INICIAL: NuevoVehiculo = { marca: "", modelo: "", anio: String(new Date().getFullYear()), patente: "", color: "", tipo_vehiculo: "auto", foto_vehiculo: "" };
function primerNombre(u: Usuario | null) { return (u?.nombre || u?.email || "viajero").trim().split(/\s+/)[0]; }
function Logo() { return <a href="/" className="portal-brand"><LogoRutaCompartida decorative /><span><b>Ruta Compartida</b><small>Tu espacio de viaje</small></span></a>; }
function Icono({ nombre }: { nombre: string }) {
  const paths: Record<string, string> = {
    buscar: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm6-2 5 5",
    alerta: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
    publicar: "M12 5v14m-7-7h14", campana: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4",
    soporte: "M4 5h16v12H8l-4 3V5Zm4 5h8m-8 4h5", perfil: "M20 21a8 8 0 0 0-16 0m8-10a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
    calendario: "M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
    pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    auto: "M3 13l2-6h14l2 6v6h-2v-2H5v2H3v-6Zm3-6-1 6h14l-1-6", flecha: "M5 12h14m-6-6 6 6-6 6",
    salida: "M10 17l5-5-5-5m5 5H3m11-9h6v18h-6", check: "m5 12 4 4L19 6"
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[nombre] || paths.check} /></svg>;
}
function AvisoVista({ aviso }: { aviso: Aviso | null }) { return aviso ? <div className={"portal-notice " + aviso.tipo} role={aviso.tipo === "error" ? "alert" : "status"}>{aviso.texto}</div> : null; }

function Acceso({ onAcceso }: { onAcceso: (u: Usuario) => void }) {
  const [modo, setModo] = useState<"ingresar" | "registro" | "codigo">("ingresar");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [codigo, setCodigo] = useState("");
  const [cargando, setCargando] = useState(false); const [error, setError] = useState(""); const [mensaje, setMensaje] = useState("");
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setCargando(true); setError(""); setMensaje("");
    try {
      if (modo === "registro") {
        await respuestaJson(await fetch(API + "/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), password }) }));
        setModo("codigo"); setMensaje("Enviamos un código de seis dígitos a tu correo. Revisá también la carpeta de spam."); return;
      }
      const ruta = modo === "codigo" ? "/auth/register/confirmar" : "/auth/login";
      const cuerpo = modo === "codigo" ? { email: email.trim().toLowerCase(), codigo } : { email: email.trim().toLowerCase(), password };
      const s = await respuestaJson<{ token: string; refresh_token?: string; usuario: Usuario }>(await fetch(API + ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }));
      sesionGuardar(s); onAcceso(s.usuario);
    } catch (x) { setError(x instanceof Error ? x.message : "No pudimos validar tus datos."); }
    finally { setCargando(false); }
  }
  return <main className="portal-auth-screen"><section className="portal-auth-card"><Logo /><span className="portal-eyebrow">TU PRÓXIMO VIAJE, MÁS CERCA</span><h1>{modo === "registro" ? "Creá tu cuenta" : modo === "codigo" ? "Confirmá tu correo" : "Bienvenido de nuevo"}</h1><p>{modo === "codigo" ? "Ingresá el código de seis dígitos que te enviamos." : "Ingresá para buscar viajes, publicar recorridos y gestionar tus alertas."}</p>
    <form className="portal-form" onSubmit={enviar}><label>Correo electrónico<input required type="email" autoComplete="email" maxLength={254} value={email} disabled={modo === "codigo"} onChange={e => setEmail(e.target.value)} placeholder="tu@correo.com" /></label>
      {modo === "codigo" ? <label>Código de verificación<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" /></label> : <label>Contraseña<input required type="password" minLength={modo === "registro" ? 15 : 1} maxLength={128} autoComplete={modo === "registro" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder={modo === "registro" ? "Mínimo 15 caracteres" : "Tu contraseña"} /></label>}
      {error ? <div className="portal-inline-error">{error}</div> : null}{mensaje ? <div className="portal-inline-success">{mensaje}</div> : null}
      <button className="portal-btn portal-btn-primary portal-btn-full" disabled={cargando}>{cargando ? "Procesando…" : modo === "registro" ? "Crear cuenta" : modo === "codigo" ? "Confirmar cuenta" : "Ingresar"} <Icono nombre="flecha" /></button>
    </form>
    {modo !== "codigo" ? <p className="portal-auth-toggle">{modo === "ingresar" ? "¿No tenés cuenta?" : "¿Ya tenés cuenta?"} <button type="button" onClick={() => { setModo(modo === "ingresar" ? "registro" : "ingresar"); setError(""); setMensaje(""); }}>{modo === "ingresar" ? "Crear cuenta" : "Ingresar"}</button></p> : <button className="portal-text-btn" type="button" onClick={() => { setModo("ingresar"); setCodigo(""); setMensaje(""); }}>Volver al ingreso</button>}
    <small className="portal-auth-legal">Al continuar, aceptás los términos y la política de privacidad de Ruta Compartida.</small>
  </section></main>;
}

export default function PortalUsuarios() {
  const [usuario, setUsuario] = useState<Usuario | null>(null); const [iniciando, setIniciando] = useState(true);
  const [modoPiloto, setModoPiloto] = useState(true); const [modoPilotoCargando, setModoPilotoCargando] = useState(true);
  const [conductoresPiloto, setConductoresPiloto] = useState<ConductorPiloto[]>([]);
  const [conductoresPilotoCargando, setConductoresPilotoCargando] = useState(false);
  const [conductoresPilotoError, setConductoresPilotoError] = useState(false);
  const [preferenciasWeb, setPreferenciasWeb] = useState<PreferenciasWeb>(PREFERENCIAS_WEB_DEFAULT);
  const [seccion, setSeccion] = useState<Seccion>("buscar"); const [aviso, setAviso] = useState<Aviso | null>(null);
  const [origen, setOrigen] = useState(""); const [destino, setDestino] = useState(""); const [fecha, setFecha] = useState("");
  const [viajes, setViajes] = useState<Viaje[]>([]); const [buscando, setBuscando] = useState(false);
  const [cargandoMasViajes, setCargandoMasViajes] = useState(false);
  const [siguienteCursorViajes, setSiguienteCursorViajes] = useState<string | null>(null);
  const solicitudBusquedaViajesRef = useRef(0);
  const cursorViajesRef = useRef<string | null>(null);
  const consultaBusquedaViajesRef = useRef("");
  const cargandoMasViajesRef = useRef(false);
  const reservasEnCursoRef = useRef(new Set<string>());
  const [reservasEnCurso, setReservasEnCurso] = useState<Set<string>>(new Set());
  const clavesIdempotenciaReservaRef = useRef(new Map<string, string>());
  const [alerta, setAlerta] = useState({ origen: "", destino: "", fecha: "" }); const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]); const [tickets, setTickets] = useState<Ticket[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [rolesCargando, setRolesCargando] = useState(true);
  const [rolesError, setRolesError] = useState(false);
  const solicitudRolesRef = useRef(0);
  const [viajeNuevo, setViajeNuevo] = useState({ origen: "", destino: "", fecha: "", asientos: "3", precio: "0", descripcion: "" });
  const [publicando, setPublicando] = useState(false);
  const [ticket, setTicket] = useState({ tipo: "mejora", asunto: "", descripcion: "" }); const [enviandoTicket, setEnviandoTicket] = useState(false);
  const [perfil, setPerfil] = useState({ nombre: "", telefono: "", ciudad: "", bio: "" }); const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [vehiculosCargando, setVehiculosCargando] = useState(false);
  const [vehiculoGuardando, setVehiculoGuardando] = useState(false);
  const [vehiculoNuevo, setVehiculoNuevo] = useState<NuevoVehiculo>(VEHICULO_INICIAL);
  const [fotoVehiculoNombre, setFotoVehiculoNombre] = useState("");
  const [rolesGuardando, setRolesGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    fetch("/mobile/piloto/estado", { cache: "no-store" })
      .then(respuesta => respuesta.ok ? respuesta.json() : Promise.reject(new Error("Estado piloto no disponible.")))
      .then((estado: { modo_piloto?: boolean }) => { if (vigente) setModoPiloto(estado.modo_piloto !== false); })
      .catch(() => { if (vigente) setModoPiloto(true); })
      .finally(() => { if (vigente) setModoPilotoCargando(false); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    if (modoPilotoCargando || !modoPiloto) {
      setConductoresPiloto([]);
      return;
    }
    let vigente = true;
    setConductoresPilotoCargando(true);
    setConductoresPilotoError(false);
    fetch("/mobile/piloto/conductores", { cache: "no-store" })
      .then(respuesta => respuesta.ok ? respuesta.json() : Promise.reject(new Error("No pudimos cargar los perfiles de muestra.")))
      .then((datos: { conductores?: ConductorPiloto[] }) => {
        if (vigente) setConductoresPiloto(Array.isArray(datos.conductores) ? datos.conductores : []);
      })
      .catch(() => { if (vigente) setConductoresPilotoError(true); })
      .finally(() => { if (vigente) setConductoresPilotoCargando(false); });
    return () => { vigente = false; };
  }, [modoPiloto, modoPilotoCargando]);

  useEffect(() => {
    if (usuario) setPreferenciasWeb(leerPreferenciasWeb(usuario.google_id));
  }, [usuario?.google_id]);

  useEffect(() => () => {
    solicitudBusquedaViajesRef.current += 1;
    cargandoMasViajesRef.current = false;
  }, []);

  const salirPorVencimiento = useCallback(() => { solicitudRolesRef.current += 1; setUsuario(null); setRoles([]); setRolesCargando(true); setRolesError(false); setAviso({ tipo: "error", texto: "La sesión venció. Ingresá nuevamente." }); }, []);
  useEffect(() => {
    window.addEventListener("rc-session-expired", salirPorVencimiento);
    const token = leerTokenSesion();
    if (!token) { setIniciando(false); return () => window.removeEventListener("rc-session-expired", salirPorVencimiento); }
    void api<Usuario>("/me").then(u => { setUsuario(u); setPerfil({ nombre: u.nombre || "", telefono: u.telefono || "", ciudad: u.ciudad || "", bio: u.bio || "" }); }).catch(() => sesionLimpiar()).finally(() => setIniciando(false));
    return () => window.removeEventListener("rc-session-expired", salirPorVencimiento);
  }, [salirPorVencimiento]);

  const cargarRoles = useCallback(async () => {
    const solicitud = ++solicitudRolesRef.current;
    setRolesCargando(true);
    setRolesError(false);
    try {
      const d = await api<{ roles: string[] }>("/roles");
      if (solicitud !== solicitudRolesRef.current) return;
      setRoles(d.roles);
    } catch (error) {
      if (solicitud !== solicitudRolesRef.current) return;
      setRolesError(true);
      throw error;
    } finally {
      if (solicitud === solicitudRolesRef.current) setRolesCargando(false);
    }
  }, []);
  const cargarAlertas = useCallback(async () => { const d = await api<{ solicitudes: Solicitud[] }>("/solicitudes-viaje"); setSolicitudes(d.solicitudes); }, []);
  const cargarNotificaciones = useCallback(async () => { const d = await api<{ notificaciones: Notificacion[] }>("/notificaciones"); setNotificaciones(d.notificaciones); }, []);
  const cargarTickets = useCallback(async () => { const d = await api<{ tickets: Ticket[] }>("/soporte/mis-tickets"); setTickets(d.tickets); }, []);
  const cargarVehiculos = useCallback(async () => {
    setVehiculosCargando(true);
    try {
      const d = await api<{ vehiculos: Vehiculo[] }>("/me/vehiculos");
      setVehiculos(d.vehiculos);
    } finally {
      setVehiculosCargando(false);
    }
  }, []);
  const reservasBloqueadas = rolesCargando || rolesError || !roles.includes("pasajero");
  useEffect(() => {
    if (usuario) {
      void cargarRoles().catch(() => setAviso({
        tipo: "error",
        texto: "No pudimos verificar los permisos de tu cuenta. Las reservas quedan bloqueadas hasta poder confirmarlos.",
      }));
    }
  }, [usuario, cargarRoles]);
  useEffect(() => {
    if (!usuario || modoPilotoCargando || modoPiloto) return;
    setAviso(null);
    if (seccion === "alertas") void cargarAlertas().catch(e => setAviso({ tipo: "error", texto: e.message }));
    if (seccion === "notificaciones") void cargarNotificaciones().catch(e => setAviso({ tipo: "error", texto: e.message }));
    if (seccion === "soporte") void cargarTickets().catch(e => setAviso({ tipo: "error", texto: e.message }));
  }, [usuario, seccion, modoPiloto, modoPilotoCargando, cargarAlertas, cargarNotificaciones, cargarTickets]);

  useEffect(() => {
    if (!usuario || seccion !== "perfil") return;
    void cargarVehiculos().catch(error => setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos cargar tus vehículos." }));
  }, [usuario, seccion, cargarVehiculos]);

  useEffect(() => {
    if (!usuario || !modoPiloto || modoPilotoCargando) return;
    const solicitud = ++solicitudBusquedaViajesRef.current;
    consultaBusquedaViajesRef.current = "limit=30";
    cursorViajesRef.current = null;
    setBuscando(true);
    void api<{ viajes: Viaje[]; siguiente_cursor?: string | null }>("/viajes?limit=30")
      .then(datos => {
        if (solicitud !== solicitudBusquedaViajesRef.current) return;
        setViajes(datos.viajes);
        cursorViajesRef.current = datos.siguiente_cursor || null;
        setSiguienteCursorViajes(cursorViajesRef.current);
      })
      .catch(error => {
        if (solicitud === solicitudBusquedaViajesRef.current) setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos cargar los recorridos de muestra." });
      })
      .finally(() => {
        if (solicitud === solicitudBusquedaViajesRef.current) setBuscando(false);
      });
  }, [usuario, modoPiloto, modoPilotoCargando]);

  async function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const solicitud = ++solicitudBusquedaViajesRef.current;
    const q = new URLSearchParams();
    if (origen.trim()) q.set("origen", origen.trim());
    if (destino.trim()) q.set("destino", destino.trim());
    if (fecha) q.set("fecha", fecha);
    q.set("limit", "30");
    consultaBusquedaViajesRef.current = q.toString();
    cursorViajesRef.current = null;
    cargandoMasViajesRef.current = false;
    setSiguienteCursorViajes(null);
    setCargandoMasViajes(false);
    setBuscando(true);
    setAviso(null);
    try {
      const d = await api<{ viajes: Viaje[]; siguiente_cursor?: string | null }>(
        "/viajes?" + q.toString(),
      );
      if (solicitud !== solicitudBusquedaViajesRef.current) return;
      setViajes(d.viajes);
      cursorViajesRef.current = d.siguiente_cursor || null;
      setSiguienteCursorViajes(cursorViajesRef.current);
      if (!d.viajes.length) {
        setAviso({ tipo: "ok", texto: modoPiloto ? "No hay recorridos de muestra para esos filtros. Probá con otro origen, destino o fecha." : "No encontramos viajes. Creá una alerta para avisar a los conductores." });
      }
    } catch (x) {
      if (solicitud === solicitudBusquedaViajesRef.current) {
        setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos buscar viajes." });
      }
    } finally {
      if (solicitud === solicitudBusquedaViajesRef.current) setBuscando(false);
    }
  }

  function limpiarBusqueda() {
    solicitudBusquedaViajesRef.current += 1;
    cursorViajesRef.current = null;
    consultaBusquedaViajesRef.current = "";
    cargandoMasViajesRef.current = false;
    setOrigen("");
    setDestino("");
    setFecha("");
    setViajes([]);
    setSiguienteCursorViajes(null);
    setBuscando(false);
    setCargandoMasViajes(false);
    setAviso(null);
  }

  async function cargarMasViajes() {
    const cursor = cursorViajesRef.current;
    if (!cursor || cargandoMasViajesRef.current) return;
    const solicitud = solicitudBusquedaViajesRef.current;
    const q = new URLSearchParams(consultaBusquedaViajesRef.current);
    q.set("cursor", cursor);
    cargandoMasViajesRef.current = true;
    setCargandoMasViajes(true);
    setAviso(null);
    try {
      const d = await api<{ viajes: Viaje[]; siguiente_cursor?: string | null }>(
        "/viajes?" + q.toString(),
      );
      if (
        solicitud !== solicitudBusquedaViajesRef.current
        || cursor !== cursorViajesRef.current
      ) return;
      setViajes(actuales => {
        const porId = new Map(actuales.map(viaje => [viaje.id, viaje]));
        d.viajes.forEach(viaje => porId.set(viaje.id, viaje));
        return Array.from(porId.values());
      });
      cursorViajesRef.current = d.siguiente_cursor || null;
      setSiguienteCursorViajes(cursorViajesRef.current);
    } catch (x) {
      if (solicitud === solicitudBusquedaViajesRef.current) {
        setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos cargar más viajes." });
      }
    } finally {
      if (solicitud === solicitudBusquedaViajesRef.current) {
        cargandoMasViajesRef.current = false;
        setCargandoMasViajes(false);
      }
    }
  }
  async function reservar(v: Viaje) {
    if (modoPiloto) { setAviso({ tipo: "ok", texto: "Este recorrido es una muestra. Las reservas reales se habilitarán al finalizar el piloto." }); return; }
    if (v.conductor_id && v.conductor_id === usuario?.google_id) {
      setAviso({ tipo: "error", texto: "Este es tu viaje. No podés solicitar un asiento en un recorrido publicado por vos." });
      return;
    }
    if (rolesCargando || rolesError || !roles.includes("pasajero")) {
      setAviso({
        tipo: "error",
        texto: rolesCargando || rolesError
          ? "Todavía no pudimos verificar tus permisos. No se puede solicitar un asiento por ahora."
          : "Habilitá el rol pasajero para solicitar asientos. Podés conservar también tu rol conductor.",
      });
      return;
    }
    if (reservasEnCursoRef.current.has(v.id)) return;

    const usuarioId = usuario?.google_id || "usuario-actual";
    const claveLocal = usuarioId + ":" + v.id;
    let claveIdempotencia = clavesIdempotenciaReservaRef.current.get(claveLocal);

    if (!claveIdempotencia) {
      try {
        claveIdempotencia = window.sessionStorage.getItem("rc_reserva_idempotencia:" + claveLocal) || undefined;
      } catch {
        // El mapa en memoria mantiene el intento durante la vida de esta pantalla.
      }
    }

    if (!claveIdempotencia) {
      claveIdempotencia = window.crypto.randomUUID();
      try {
        window.sessionStorage.setItem("rc_reserva_idempotencia:" + claveLocal, claveIdempotencia);
      } catch {
        // La reserva sigue protegida durante esta sesión por la clave en memoria.
      }
    }

    clavesIdempotenciaReservaRef.current.set(claveLocal, claveIdempotencia);
    reservasEnCursoRef.current.add(v.id);
    setReservasEnCurso(new Set(reservasEnCursoRef.current));
    setAviso(null);

    try {
      await api("/viajes/" + encodeURIComponent(v.id) + "/solicitudes", {
        method: "POST",
        headers: { "Idempotency-Key": claveIdempotencia },
        body: JSON.stringify({ cantidad_asientos: 1 }),
      });
      clavesIdempotenciaReservaRef.current.delete(claveLocal);
      try {
        window.sessionStorage.removeItem("rc_reserva_idempotencia:" + claveLocal);
      } catch {
        // La limpieza en memoria es suficiente para evitar reutilizar la clave.
      }
      setAviso({ tipo: "ok", texto: "Solicitud de reserva enviada al conductor." });
    } catch (x) {
      // Conservamos la clave: si la respuesta se perdió después de crear la reserva,
      // el próximo intento recupera la misma solicitud en lugar de duplicarla.
      setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos enviar la solicitud. Podés reintentar sin duplicar la reserva." });
    } finally {
      reservasEnCursoRef.current.delete(v.id);
      setReservasEnCurso(new Set(reservasEnCursoRef.current));
    }
  }
  async function crearAlerta(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modoPiloto) { setAviso({ tipo: "ok", texto: "Las alertas de viaje estarán disponibles al finalizar el piloto." }); return; }
    setAviso(null);
    try {
      await api("/solicitudes-viaje", { method: "POST", body: JSON.stringify({ origen: alerta.origen.trim(), destino: alerta.destino.trim(), fecha_salida: fechaIso(alerta.fecha) }) });
      setAlerta({ origen: "", destino: "", fecha: "" }); setAviso({ tipo: "ok", texto: "Alerta publicada. Los conductores habilitados recibirán una notificación." }); await cargarAlertas();
    } catch (x) { setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos crear la alerta." }); }
  }
  async function publicarViaje(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modoPiloto) { setAviso({ tipo: "ok", texto: "Durante el piloto solo podés explorar recorridos de muestra. No se publican viajes reales." }); return; }
    setPublicando(true); setAviso(null);
    try {
      if (!roles.includes("conductor")) { const nuevo = [...new Set([...roles, "conductor"])]; await api("/roles", { method: "PUT", body: JSON.stringify({ roles: nuevo }) }); setRoles(nuevo); }
      await api("/viajes", { method: "POST", body: JSON.stringify({
        fecha_salida: fechaIso(viajeNuevo.fecha), origen_tipo: "lugar", origen: viajeNuevo.origen.trim(),
        destino_tipo: "lugar", destino: viajeNuevo.destino.trim(), asientos_totales: Number(viajeNuevo.asientos),
        precio_por_asiento: Number(viajeNuevo.precio), descripcion: viajeNuevo.descripcion.trim(),
        acepta_paquetes: false, tipo_vehiculo: "auto", metodos_pago: ["efectivo"],
      }) });
      setAviso({ tipo: "ok", texto: "Viaje publicado correctamente." }); setViajeNuevo({ origen: "", destino: "", fecha: "", asientos: "3", precio: "0", descripcion: "" });
    } catch (x) { setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No se pudo publicar. Validá tu licencia y el vehículo desde la app." }); }
    finally { setPublicando(false); }
  }
  async function crearTicket(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modoPiloto) { setAviso({ tipo: "ok", texto: "El envío de tickets se habilitará cuando finalice el piloto." }); return; }
    setEnviandoTicket(true); setAviso(null);
    try {
      await api("/soporte/tickets", { method: "POST", body: JSON.stringify({ nombre: usuario?.nombre || primerNombre(usuario), email: usuario?.email, tipo: ticket.tipo, asunto: ticket.asunto.trim(), descripcion: ticket.descripcion.trim(), origen: "web" }) });
      setTicket({ tipo: "mejora", asunto: "", descripcion: "" }); setAviso({ tipo: "ok", texto: "Ticket registrado. Podés consultar el seguimiento en esta sección." }); await cargarTickets();
    } catch (x) { setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos crear el ticket." }); }
    finally { setEnviandoTicket(false); }
  }
  async function guardarPerfil(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setGuardandoPerfil(true); setAviso(null);
    try { await api("/me", { method: "PUT", body: JSON.stringify(perfil) }); const u = await api<Usuario>("/me"); setUsuario(u); setAviso({ tipo: "ok", texto: "Perfil actualizado." }); }
    catch (x) { setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos actualizar tu perfil." }); }
    finally { setGuardandoPerfil(false); }
  }

  async function cambiarRol(rol: "pasajero" | "conductor", habilitado: boolean) {
    const nuevos = Array.from(new Set(habilitado ? [...roles, rol] : roles.filter(item => item !== rol)));
    if (!nuevos.length) { setAviso({ tipo: "error", texto: "Tu cuenta debe conservar al menos un rol." }); return; }
    setRolesGuardando(true);
    setAviso(null);
    try {
      const respuesta = await api<{ roles: string[] }>("/roles", { method: "PUT", body: JSON.stringify({ roles: nuevos }) });
      setRoles(respuesta.roles);
      setAviso({ tipo: "ok", texto: "Tus roles quedaron actualizados." });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos actualizar tus roles." });
    } finally {
      setRolesGuardando(false);
    }
  }

  async function seleccionarFotoVehiculo(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) {
      setAviso({ tipo: "error", texto: "La foto debe ser JPG, PNG o WebP." }); evento.target.value = ""; return;
    }
    if (archivo.size > 1_500_000) {
      setAviso({ tipo: "error", texto: "La foto no puede superar 1,5 MB." }); evento.target.value = ""; return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") {
        setVehiculoNuevo(actual => ({ ...actual, foto_vehiculo: lector.result as string }));
        setFotoVehiculoNombre(archivo.name);
        setAviso(null);
      }
    };
    lector.onerror = () => setAviso({ tipo: "error", texto: "No pudimos leer la foto seleccionada." });
    lector.readAsDataURL(archivo);
  }

  async function asociarVehiculo(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!roles.includes("conductor")) {
      setAviso({ tipo: "error", texto: "Primero habilitá el rol conductor con tu licencia verificada." }); return;
    }
    if (!vehiculoNuevo.foto_vehiculo) {
      setAviso({ tipo: "error", texto: "Seleccioná una foto del vehículo para continuar." }); return;
    }
    setVehiculoGuardando(true); setAviso(null);
    try {
      await api("/me/vehiculos", { method: "POST", body: JSON.stringify({ ...vehiculoNuevo, anio: Number(vehiculoNuevo.anio) }) });
      setVehiculoNuevo(VEHICULO_INICIAL); setFotoVehiculoNombre("");
      await cargarVehiculos();
      setAviso({ tipo: "ok", texto: "El vehículo quedó asociado a tu cuenta." });
    } catch (error) {
      setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos asociar el vehículo." });
    } finally { setVehiculoGuardando(false); }
  }

  async function establecerVehiculoPrincipal(id: string) {
    try {
      await api("/me/vehiculos/" + encodeURIComponent(id) + "/principal", { method: "POST" });
      await cargarVehiculos(); setAviso({ tipo: "ok", texto: "Actualizamos tu vehículo principal." });
    } catch (error) { setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos actualizar el vehículo principal." }); }
  }

  async function darDeBajaVehiculo(id: string) {
    if (!window.confirm("¿Querés dar de baja este vehículo? Podés volver a asociarlo más adelante.")) return;
    try {
      await api("/me/vehiculos/" + encodeURIComponent(id), { method: "DELETE" });
      await cargarVehiculos(); setAviso({ tipo: "ok", texto: "El vehículo quedó dado de baja." });
    } catch (error) { setAviso({ tipo: "error", texto: error instanceof Error ? error.message : "No pudimos dar de baja el vehículo." }); }
  }
  async function marcarLeidas() {
    if (modoPiloto) return;
    try { await api("/notificaciones/leer-todas", { method: "POST" }); await cargarNotificaciones(); }
    catch (x) { setAviso({ tipo: "error", texto: x instanceof Error ? x.message : "No pudimos actualizar las notificaciones." }); }
  }
  function guardarPreferencias() {
    if (!usuario) return;
    try {
      window.localStorage.setItem(
        "rc_web_preferencias:" + usuario.google_id,
        JSON.stringify(preferenciasWeb),
      );
      setAviso({ tipo: "ok", texto: "Tus preferencias quedaron guardadas en este dispositivo." });
    } catch {
      setAviso({ tipo: "error", texto: "El navegador no permitió guardar las preferencias." });
    }
  }

  async function cerrarSesion() { solicitudRolesRef.current += 1; try { await api("/auth/logout", { method: "POST" }); } catch { /* El cierre local no depende de la red. */ } sesionLimpiar(); setUsuario(null); setRoles([]); setRolesCargando(true); setRolesError(false); setViajes([]); }

  const menu: { id: Seccion; texto: string; textoCorto: string; icono: string }[] = [
    { id: "buscar", texto: modoPiloto ? "Comunidad" : "Buscar viajes", textoCorto: modoPiloto ? "Comunidad" : "Buscar", icono: "buscar" }, { id: "alertas", texto: "Mis alertas", textoCorto: "Alertas", icono: "alerta" },
    { id: "publicar", texto: "Publicar viaje", textoCorto: "Publicar", icono: "publicar" }, { id: "notificaciones", texto: "Notificaciones", textoCorto: "Avisos", icono: "campana" },
    { id: "soporte", texto: "Soporte y mejoras", textoCorto: "Soporte", icono: "soporte" }, { id: "perfil", texto: "Mi perfil", textoCorto: "Perfil", icono: "perfil" },
  ];
  if (iniciando) return <main className="portal-loading"><span className="portal-loader" /><p>Preparando tu espacio…</p></main>;
  if (!usuario) return <Acceso onAcceso={u => { solicitudRolesRef.current += 1; setRoles([]); setRolesCargando(true); setRolesError(false); setUsuario(u); setPerfil({ nombre: u.nombre || "", telefono: u.telefono || "", ciudad: u.ciudad || "", bio: u.bio || "" }); setAviso({ tipo: "ok", texto: "Ya podés gestionar tus viajes desde la web." }); }} />;

  return <div className={"portal-app" + (preferenciasWeb.modoColor === "oscuro" ? " portal-theme-dark" : "")}>
    <aside className="portal-sidebar"><Logo /><span className="portal-menu-caption">MI CUENTA</span><nav aria-label="Navegación de mi cuenta">{menu.map(m => <button type="button" key={m.id} className={seccion === m.id ? "active" : ""} aria-current={seccion === m.id ? "page" : undefined} aria-label={m.id === "notificaciones" && notificaciones.some(n => !n.leida) ? "Notificaciones, tenés novedades sin leer" : m.texto} onClick={() => setSeccion(m.id)}><span><Icono nombre={m.icono} /></span><span className="portal-nav-label">{m.texto}</span><span className="portal-nav-label-short">{m.textoCorto}</span>{m.id === "notificaciones" && notificaciones.some(n => !n.leida) ? <i aria-hidden="true" /> : null}</button>)}</nav>
      <div className="portal-sidebar-bottom"><span className="portal-avatar">{primerNombre(usuario).slice(0, 1).toUpperCase()}</span><div><b>{primerNombre(usuario)}</b><small>{usuario.email}</small></div><button type="button" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={() => void cerrarSesion()}><Icono nombre="salida" /></button></div>
    </aside>
    <main className="portal-main"><header className="portal-topbar"><div><span>RUTA COMPARTIDA / MI CUENTA</span><h1>{menu.find(m => m.id === seccion)?.texto}</h1></div><div className="portal-top-user">Hola, <b>{primerNombre(usuario)}</b><span className="portal-avatar">{primerNombre(usuario).slice(0, 1).toUpperCase()}</span></div></header>
      <div className="portal-content"><AvisoVista aviso={aviso} />
        {modoPiloto ? <section className="portal-pilot-banner" role="status" aria-label="Modo de prueba activo">
          <div><span className="portal-pilot-label">ACCESO ANTICIPADO · MODO DE PRUEBA</span><strong>Estás usando Ruta Compartida antes del lanzamiento.</strong>
            <p>Podés guardar tu cuenta, perfil, preferencias, roles y vehículos. No se crean ni se guardan recorridos, viajes, eventos, reservas, pagos, mensajes, seguimiento ni actividad.</p>
          </div><span className="portal-pilot-status">PILOTO ACTIVO</span>
        </section> : null}
        {seccion === "buscar" ? (modoPiloto ? <>
          <section className="portal-hero portal-pilot-hero">
            <div>
              <span className="portal-eyebrow">ACCESO ANTICIPADO · COMUNIDAD</span>
              <h2>Conocé Ruta Compartida antes de salir a la ruta.</h2>
              <p>Explorá perfiles de conductores de muestra, configurá tu cuenta y prepará tus preferencias. Los viajes todavía no se publican ni se almacenan.</p>
              <button className="portal-btn portal-btn-light" type="button" onClick={() => setSeccion("perfil")}>Configurar mi cuenta <Icono nombre="flecha" /></button>
            </div>
            <img src="/images/imagen_sin_pasajero_original.svg" alt="Automóvil compartido recorriendo una ruta" />
          </section>
          <section className="portal-card portal-pilot-directory">
            <div className="portal-card-title">
              <div><span className="portal-eyebrow">PERFILES FICTICIOS</span><h2>Conductores de muestra</h2><p>Personas y vehículos creados exclusivamente para que conozcas la experiencia.</p></div>
              <span className="portal-card-icon"><Icono nombre="perfil" /></span>
            </div>
            {conductoresPilotoCargando ? <div className="portal-empty compact"><b>Cargando perfiles de muestra…</b></div>
              : conductoresPilotoError ? <div className="portal-pilot-disabled"><strong>No pudimos cargar los perfiles de muestra.</strong><span>La gestión de tu cuenta sigue disponible desde Mi perfil.</span></div>
              : conductoresPiloto.length ? <div className="portal-pilot-driver-grid">
                {conductoresPiloto.map(conductor => <article className="portal-pilot-driver-card" key={conductor.id}>
                  <div className="portal-pilot-driver-heading">
                    {conductor.foto ? <img src={conductor.foto} alt={"Foto de perfil de " + conductor.nombre} loading="lazy" /> : <span className="portal-pilot-driver-fallback">{conductor.nombre.slice(0, 1).toUpperCase()}</span>}
                    <div><span className="portal-demo-chip">PERFIL DE MUESTRA</span><h3>{conductor.nombre}</h3><small>{conductor.ciudad}</small></div>
                  </div>
                  {conductor.bio ? <p>{conductor.bio}</p> : null}
                  <div className="portal-pilot-driver-vehicles">
                    <strong>Vehículos de muestra</strong>
                    {conductor.vehiculos.length ? conductor.vehiculos.map((vehiculo, indice) => <div key={conductor.id + "-vehiculo-" + indice}>
                      {vehiculo.foto_vehiculo ? <img src={vehiculo.foto_vehiculo} alt="" loading="lazy" /> : <span className="portal-pilot-vehicle-icon"><Icono nombre="auto" /></span>}
                      <span><b>{vehiculo.marca_modelo}</b><small>{vehiculo.anio} · {vehiculo.color || "Color no informado"}</small></span>
                    </div>) : <small>Sin vehículo de muestra asociado.</small>}
                  </div>
                </article>)}
              </div>
              : <div className="portal-empty compact"><b>Estamos preparando los perfiles de muestra.</b><p>Mientras tanto, podés completar tu cuenta y configurar tus vehículos.</p></div>}
          </section>
          <section className="portal-card portal-pilot-next">
            <div><span className="portal-eyebrow">QUÉ PODÉS PROBAR HOY</span><h2>Prepará tu perfil para el lanzamiento.</h2><p>Registrate, completá tus datos, elegí tus roles y asociá uno o más vehículos. Esa información sí queda guardada.</p></div>
            <button className="portal-btn portal-btn-primary" type="button" onClick={() => setSeccion("perfil")}>Ir a Mi perfil <Icono nombre="flecha" /></button>
          </section>
        </> : <>
          <section className="portal-hero"><div><span className="portal-eyebrow">CONECTÁ TU PRÓXIMO DESTINO</span><h2>El camino se disfruta más cuando se comparte.</h2><p>Encontrá personas que viajan hacia el mismo lugar y organizá tu próximo recorrido.</p><button className="portal-btn portal-btn-light" onClick={() => setSeccion("alertas")}>Crear una alerta <Icono nombre="flecha" /></button></div><img src="/images/imagen_sin_pasajero_original.svg" alt="Automóvil compartido recorriendo una ruta" /></section>
          <section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">EXPLORAR</span><h2>Buscá un viaje</h2><p>Elegí el origen, el destino y la fecha de salida.</p></div><span className="portal-card-icon"><Icono nombre="buscar" /></span></div>
            <form className="portal-search-form" onSubmit={buscar}><LocalidadAutocomplete id="buscar-origen" label="Origen" value={origen} onChange={setOrigen} placeholder="¿Desde dónde salís?" /><LocalidadAutocomplete id="buscar-destino" label="Destino" value={destino} onChange={setDestino} placeholder="¿A dónde vas?" /><label><span><Icono nombre="calendario" /> Fecha</span><input type="date" min={fechaHoyArgentina()} value={fecha} onChange={e => setFecha(e.target.value)} /></label><div className="portal-search-actions"><button className="portal-btn portal-btn-primary" disabled={buscando}>{buscando ? "Buscando…" : "Buscar viajes"} <Icono nombre="flecha" /></button>{(origen.trim() || destino.trim() || fecha) ? <button className="portal-text-btn" type="button" onClick={limpiarBusqueda}>Limpiar filtros</button> : null}</div></form>
          </section>
          <section className="portal-results"><div className="portal-results-heading"><div><h2>Viajes disponibles</h2><p>{viajes.length ? viajes.length + (siguienteCursorViajes ? " resultados cargados" : " resultados") : "Los resultados de tu búsqueda aparecerán acá."}</p></div></div>
            {rolesError ? (
              <div className="portal-role-warning" role="alert">
                <span>No pudimos verificar tus permisos. Las solicitudes de asiento permanecen bloqueadas.</span>
                <button
                  type="button"
                  className="portal-text-btn portal-role-retry"
                  onClick={() => void cargarRoles().catch(() => setAviso({
                    tipo: "error",
                    texto: "No pudimos verificar los permisos. Volvé a intentar.",
                  }))}
                >
                  Reintentar permisos
                </button>
              </div>
            ) : null}
            {viajes.length ? <div className="portal-trip-grid">{viajes.map(v => {
              const esMiViaje = Boolean(v.conductor_id && v.conductor_id === usuario.google_id);
              const detalleViaje = <div><strong>{v.origen} → {v.destino}</strong><span>Salida: {fechaTexto(v.fecha_salida)}</span><span>{v.asientos_disponibles} {v.asientos_disponibles === 1 ? "lugar disponible" : "lugares disponibles"}</span><span>Precio por asiento: {precio(v.precio_por_asiento)}</span>{v.conductor_nombre ? <span>Conductor: {v.conductor_nombre}</span> : null}</div>;
              return <article className="portal-trip-card" key={v.id}>
                {modoPiloto || v.es_demo ? <span className="portal-demo-chip">RECORRIDO DE MUESTRA</span> : null}
                <div className="portal-route"><strong>{v.origen}</strong><span /><strong>{v.destino}</strong></div>
                <div className="portal-trip-meta"><span><Icono nombre="calendario" /> {fechaTexto(v.fecha_salida)}</span><span><Icono nombre="auto" /> {v.asientos_disponibles} lugares</span></div>
                <div className="portal-trip-bottom">
                  <div><b>{precio(v.precio_por_asiento)}</b><small>por asiento</small></div>
                  {modoPiloto ? <span className="portal-pilot-readonly">Solo consulta · sin reservas</span>
                    : esMiViaje ? <details className="portal-trip-details portal-trip-self"><summary>Tu viaje</summary>{detalleViaje}<p>Este recorrido está publicado desde tu cuenta. No podés solicitar un asiento en tu propio viaje.</p></details>
                    : rolesCargando ? <span className="portal-role-pending" role="status">Verificando permisos…</span>
                    : rolesError ? <span className="portal-role-pending">Permisos sin verificar</span>
                    : !roles.includes("pasajero") && roles.includes("conductor") ? <details className="portal-trip-details"><summary>Ver detalle</summary>{detalleViaje}</details>
                    : !roles.includes("pasajero") ? <span className="portal-role-pending">Habilitá el rol pasajero para reservar</span>
                    : <button className="portal-btn portal-btn-primary" disabled={!v.asientos_disponibles || reservasBloqueadas || reservasEnCurso.has(v.id)} onClick={() => void reservar(v)}>{reservasEnCurso.has(v.id) ? "Enviando solicitud…" : "Solicitar lugar"}</button>}
                </div>
              </article>;
            })}</div> : <div className="portal-empty"><Icono nombre="auto" /><b>Sin resultados por ahora</b><p>Buscá otra fecha o creá una alerta para avisar a la comunidad que necesitás viajar.</p></div>}

            {siguienteCursorViajes ? (
              <div className="portal-load-more" aria-live="polite" aria-busy={cargandoMasViajes}>
                <button
                  type="button"
                  className="portal-btn portal-btn-primary"
                  aria-label={cargandoMasViajes ? "Cargando más viajes" : "Cargar más viajes"}
                  disabled={cargandoMasViajes}
                  onClick={() => void cargarMasViajes()}
                >
                  {cargandoMasViajes ? "Cargando…" : "Cargar más viajes"}
                </button>
              </div>
            ) : null}
          </section>
        </>) : null}

        {seccion === "alertas" ? (modoPiloto ? <section className="portal-card portal-pilot-locked">
          <div className="portal-card-title"><div><span className="portal-eyebrow">ALERTAS DE VIAJE</span><h2>Esta función se habilitará más adelante.</h2><p>Durante el período de prueba no se crean ni se guardan solicitudes de viaje.</p></div><span className="portal-card-icon"><Icono nombre="alerta" /></span></div>
          <div className="portal-pilot-disabled"><strong>No se generan alertas ni notificaciones a conductores.</strong><span>Podés seguir explorando la comunidad y preparar tu cuenta.</span></div>
          <button className="portal-btn portal-btn-primary" type="button" onClick={() => setSeccion("buscar")}>Volver a la comunidad <Icono nombre="flecha" /></button>
        </section> : <div className="portal-columns"><section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">AVISÁ A LA COMUNIDAD</span><h2>Creá una alerta de viaje</h2><p>Los conductores recibirán una notificación con el recorrido que necesitás.</p></div><span className="portal-card-icon"><Icono nombre="alerta" /></span></div>
          {modoPiloto ? <div className="portal-pilot-disabled"><strong>Las alertas no se guardan durante el período de prueba.</strong><span>Esta función se habilitará cuando comiencen las operaciones reales.</span></div> : <form className="portal-form-grid" onSubmit={crearAlerta}><LocalidadAutocomplete id="alerta-origen" label="Origen" value={alerta.origen} onChange={origen => setAlerta(actual => ({ ...actual, origen }))} placeholder="Ej. Leones, Córdoba" required /><LocalidadAutocomplete id="alerta-destino" label="Destino" value={alerta.destino} onChange={destino => setAlerta(actual => ({ ...actual, destino }))} placeholder="Ej. Villa María, Córdoba" required /><label className="wide">Fecha y hora<input required type="datetime-local" min={fechaHoraMinimaArgentina()} value={alerta.fecha} onChange={e => setAlerta({ ...alerta, fecha: e.target.value })} /></label><button className="portal-btn portal-btn-primary">Publicar alerta <Icono nombre="flecha" /></button></form>}
          </section><aside className="portal-info"><span><Icono nombre="campana" /></span><h3>{modoPiloto ? "Durante el piloto" : "¿Cómo funciona?"}</h3><p>{modoPiloto ? "Podés conocer esta pantalla, pero las alertas no se publican ni se notifican a conductores durante la prueba." : "Tu pedido queda visible para los conductores habilitados y la plataforma les envía una notificación."}</p><p>{modoPiloto ? "Las alertas se habilitarán cuando comiencen las operaciones reales." : "La alerta no es una reserva. Confirmá el viaje cuando encuentres una opción disponible."}</p></aside>
          <section className="portal-card wide-card"><div className="portal-card-title"><div><span className="portal-eyebrow">SEGUIMIENTO</span><h2>Mis alertas</h2></div><button className="portal-text-btn" onClick={() => void cargarAlertas()}>Actualizar</button></div>{solicitudes.length ? <div className="portal-list">{solicitudes.map(s => <article key={s.id}><span className="portal-list-icon"><Icono nombre="alerta" /></span><div><b>{s.origen} → {s.destino}</b><small>{fechaTexto(s.fecha_salida)}</small></div><em>{s.estado === "activa" ? "Activa" : s.estado}</em></article>)}</div> : <div className="portal-empty compact"><b>No publicaste alertas todavía</b><p>Las alertas que crees se van a mostrar acá.</p></div>}</section></div>) : null}

        {seccion === "publicar" ? (modoPiloto ? <section className="portal-card portal-pilot-locked">
          <div className="portal-card-title"><div><span className="portal-eyebrow">PUBLICACIÓN DE VIAJES</span><h2>La publicación se habilitará con el lanzamiento.</h2><p>En el piloto no se crean ni se guardan recorridos, fechas de salida, precios ni plazas.</p></div><span className="portal-card-icon"><Icono nombre="publicar" /></span></div>
          <div className="portal-pilot-disabled"><strong>Tu rol Conductor y tus vehículos sí se pueden configurar.</strong><span>La publicación quedará disponible cuando comience la operación real de Ruta Compartida.</span></div>
          <button className="portal-btn portal-btn-primary" type="button" onClick={() => setSeccion("perfil")}>Revisar roles y vehículos <Icono nombre="flecha" /></button>
        </section> : <div className="portal-columns portal-publish-layout"><section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">COMPARTÍ TU RECORRIDO</span><h2>Publicá un viaje</h2><p>Ofrecé lugares en tu vehículo a personas que van hacia el mismo destino.</p></div><span className="portal-card-icon"><Icono nombre="publicar" /></span></div>
          {!roles.includes("conductor") ? <div className="portal-requirement"><b>Requisitos del conductor</b><p>Para habilitar este rol se necesita licencia vigente validada y perfil del vehículo completo. La validación documental se realiza desde la app.</p></div> : null}
          {modoPiloto ? <div className="portal-pilot-disabled"><strong>La publicación está en modo vista previa.</strong><span>Podés completar los datos y revisar cómo se verá, pero no se creará ningún viaje real durante el piloto.</span></div> : null}
          <form className="portal-form-grid portal-publish-form" onSubmit={publicarViaje}>
            <LocalidadAutocomplete id="publicar-origen" label="Origen" value={viajeNuevo.origen} onChange={origen => setViajeNuevo(actual => ({ ...actual, origen }))} placeholder="Ej. Leones, Córdoba" required />
            <LocalidadAutocomplete id="publicar-destino" label="Destino" value={viajeNuevo.destino} onChange={destino => setViajeNuevo(actual => ({ ...actual, destino }))} placeholder="Ej. Villa María, Córdoba" required />
            <label className="wide">Fecha y hora de salida<input type="datetime-local" required min={fechaHoraMinimaArgentina()} value={viajeNuevo.fecha} onChange={e => setViajeNuevo(actual => ({ ...actual, fecha: e.target.value }))} aria-describedby="publicar-fecha-ayuda" /><small id="publicar-fecha-ayuda" className="portal-field-help">La fecha y hora se muestran según tu horario local.</small></label>
            <label>Lugares para pasajeros<input type="number" min="1" max="60" step="1" required value={viajeNuevo.asientos} onChange={e => setViajeNuevo(actual => ({ ...actual, asientos: e.target.value }))} aria-describedby="publicar-asientos-ayuda" /><small id="publicar-asientos-ayuda" className="portal-field-help">No incluyas el asiento del conductor.</small></label>
            <label>Precio por asiento (ARS)<input type="number" min="0" max="10000000" step="any" required value={viajeNuevo.precio} onChange={e => setViajeNuevo(actual => ({ ...actual, precio: e.target.value }))} aria-describedby="publicar-precio-ayuda" /><small id="publicar-precio-ayuda" className="portal-field-help">El importe corresponde a cada pasajero.</small></label>
            <label className="wide">Descripción<textarea rows={3} maxLength={2000} value={viajeNuevo.descripcion} onChange={e => setViajeNuevo(actual => ({ ...actual, descripcion: e.target.value }))} aria-describedby="publicar-descripcion-ayuda" /><small id="publicar-descripcion-ayuda" className="portal-field-help">{viajeNuevo.descripcion.length}/2000 caracteres. Podés agregar detalles útiles del recorrido.</small></label>
            <button className="portal-btn portal-btn-primary" disabled={publicando || modoPiloto}>{modoPiloto ? "Publicación deshabilitada durante el piloto" : publicando ? "Publicando…" : "Publicar viaje"} {!modoPiloto ? <Icono nombre="flecha" /> : null}</button>
          </form>
        </section>
        <aside className="portal-publish-aside">
          <section className="portal-card portal-publish-preview" aria-label="Vista previa del viaje">
            <div className="portal-card-title"><div><span className="portal-eyebrow">VISTA PREVIA</span><h2>Así se verá tu viaje</h2><p>El resumen se actualiza mientras completás los datos.</p></div><span className="portal-card-icon"><Icono nombre="auto" /></span></div>
            <div className="portal-publish-route" aria-live="polite">
              <div><small>ORIGEN</small><strong>{viajeNuevo.origen.trim() || "Tu punto de partida"}</strong></div>
              <div><small>DESTINO</small><strong>{viajeNuevo.destino.trim() || "Tu destino"}</strong></div>
            </div>
            <div className="portal-publish-preview-meta">
              <div><small>SALIDA</small><strong>{viajeNuevo.fecha ? fechaTexto(viajeNuevo.fecha) : "Elegí fecha y hora"}</strong></div>
              <div><small>LUGARES</small><strong>{Number(viajeNuevo.asientos) > 0 ? viajeNuevo.asientos + (Number(viajeNuevo.asientos) === 1 ? " lugar" : " lugares") : "A definir"}</strong></div>
            </div>
            <div className="portal-publish-preview-price"><small>PRECIO POR ASIENTO</small><strong>{viajeNuevo.precio === "" ? "A definir" : precio(Number(viajeNuevo.precio))}</strong></div>
            <p className="portal-publish-preview-description">{viajeNuevo.descripcion.trim() || "Los detalles adicionales que escribas aparecerán en esta parte del viaje."}</p>
          </section>
          <section className="portal-info"><span><Icono nombre="auto" /></span><h3>Publicá con confianza</h3><p>La plataforma valida la licencia, el vehículo y los permisos del rol conductor antes de habilitar la publicación.</p><button className="portal-text-btn" type="button" onClick={() => setSeccion("perfil")}>Revisar mi perfil <Icono nombre="flecha" /></button></section>
        </aside>
      </div>) : null}

        {seccion === "notificaciones" ? (modoPiloto
          ? <section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">NOTIFICACIONES</span><h2>Actividad operativa deshabilitada</h2><p>Durante el piloto no se generan notificaciones de reservas, pagos, viajes o mensajes.</p></div><span className="portal-card-icon"><Icono nombre="campana" /></span></div><div className="portal-pilot-disabled"><strong>Tu actividad real no se registra.</strong><span>Las notificaciones se habilitarán cuando comiencen las operaciones reales.</span></div></section>
          : <section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">ACTIVIDAD DE TU CUENTA</span><h2>Tus notificaciones</h2><p>Reservas, alertas y novedades de la plataforma.</p></div><button className="portal-text-btn" onClick={() => void marcarLeidas()}>Marcar todas como leídas</button></div>{notificaciones.length ? <div className="portal-list">{notificaciones.map(n => <article className={!n.leida ? "unread" : ""} key={n.id}><span className="portal-list-icon"><Icono nombre="campana" /></span><div><b>{n.titulo}</b><p>{n.cuerpo}</p><small>{fechaTexto(n.creado)}</small></div></article>)}</div> : <div className="portal-empty"><Icono nombre="campana" /><b>No tenés notificaciones</b><p>Cuando haya novedades sobre tus viajes las vas a encontrar acá.</p></div>}</section>) : null}

        {seccion === "soporte" && modoPiloto ? <section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">SOPORTE</span><h2>Canal de soporte en preparación</h2><p>Durante el piloto no se guardan tickets ni reportes de actividad real.</p></div><span className="portal-card-icon"><Icono nombre="soporte" /></span></div><div className="portal-pilot-disabled"><strong>El soporte transaccional se habilitará con el lanzamiento.</strong><span>Mientras tanto, podés configurar tu cuenta y tus vehículos.</span></div></section> : null}
        {seccion === "soporte" && !modoPiloto ? <div className="portal-columns"><section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">AYUDANOS A MEJORAR</span><h2>Nuevo ticket</h2><p>Reportá un error, enviá una mejora o consultá sobre tu cuenta.</p></div><span className="portal-card-icon"><Icono nombre="soporte" /></span></div>
          <form className="portal-form-grid" onSubmit={crearTicket}><label>Tipo<select value={ticket.tipo} onChange={e => setTicket({ ...ticket, tipo: e.target.value })}><option value="mejora">Mejora</option><option value="problema">Error técnico</option><option value="reclamo">Reclamo</option><option value="pago">Pago o cobro</option><option value="cuenta">Cuenta y perfil</option><option value="seguridad">Seguridad</option><option value="viaje">Viaje</option><option value="otro">Otra consulta</option></select></label><label>Asunto<input required minLength={4} maxLength={120} value={ticket.asunto} onChange={e => setTicket({ ...ticket, asunto: e.target.value })} /></label><label className="wide">Descripción<textarea required minLength={10} maxLength={5000} rows={5} value={ticket.descripcion} onChange={e => setTicket({ ...ticket, descripcion: e.target.value })} /></label><button className="portal-btn portal-btn-primary" disabled={enviandoTicket}>{enviandoTicket ? "Enviando…" : "Enviar ticket"} <Icono nombre="flecha" /></button></form>
          </section><section className="portal-card"><div className="portal-card-title"><div><span className="portal-eyebrow">TUS SOLICITUDES</span><h2>Seguimiento de tickets</h2></div><button className="portal-text-btn" onClick={() => void cargarTickets()}>Actualizar</button></div>{tickets.length ? <div className="portal-ticket-list">{tickets.map(t => <article key={t.id}><div><b>{t.asunto}</b><em>{t.estado.replaceAll("_", " ")}</em></div><small>{t.id} · {fechaTexto(t.creado)}</small><p>{t.descripcion}</p>{t.respuesta_usuario ? <blockquote><b>Respuesta del equipo</b>{t.respuesta_usuario}</blockquote> : null}</article>)}</div> : <div className="portal-empty compact"><b>No tenés tickets todavía</b><p>Las mejoras y reportes que envíes aparecen acá.</p></div>}</section></div> : null}

        {seccion === "perfil" ? <>
          <section className="portal-card portal-profile">
            <div className="portal-card-title"><div><span className="portal-eyebrow">DATOS PERSONALES</span><h2>Tu perfil</h2><p>Actualizá la información básica de tu cuenta.</p></div><span className="portal-avatar large">{primerNombre(usuario).slice(0, 1).toUpperCase()}</span></div>
            <div className="portal-email-field"><small>Correo de la cuenta</small><b>{usuario.email}</b><span>El correo se utiliza para ingresar y no se modifica desde acá.</span></div>
            <form className="portal-form-grid" onSubmit={guardarPerfil} aria-busy={guardandoPerfil}>
              <label>Nombre completo<input required minLength={1} maxLength={80} value={perfil.nombre} onChange={e => setPerfil({ ...perfil, nombre: e.target.value })} /></label>
              <label>Teléfono<input maxLength={30} value={perfil.telefono} onChange={e => setPerfil({ ...perfil, telefono: e.target.value })} /></label>
              <label>Ciudad<input maxLength={80} value={perfil.ciudad} onChange={e => setPerfil({ ...perfil, ciudad: e.target.value })} /></label>
              <label className="wide">Sobre vos<textarea rows={3} maxLength={300} value={perfil.bio} onChange={e => setPerfil({ ...perfil, bio: e.target.value })} /></label>
              <button className="portal-btn portal-btn-primary" type="submit" disabled={guardandoPerfil}>{guardandoPerfil ? "Guardando…" : "Guardar perfil"} <Icono nombre="check" /></button>
            </form>
          </section>
          <section className="portal-card portal-profile">
            <div className="portal-card-title"><div><span className="portal-eyebrow">PERMISOS DE TU CUENTA</span><h2>Roles</h2><p>Podés conservar Pasajero y Conductor en simultáneo. Conductor requiere licencia vigente y validada.</p></div><span className="portal-card-icon"><Icono nombre="perfil" /></span></div>
            {rolesCargando ? <div className="portal-empty compact"><b>Consultando roles…</b></div> : rolesError ? <div className="portal-pilot-disabled"><strong>No pudimos consultar tus roles.</strong><button className="portal-text-btn" type="button" onClick={() => void cargarRoles()}>Reintentar</button></div> : <div className="portal-role-options">
              <label><span><strong>Pasajero</strong><small>Preparar tu cuenta para explorar y viajar.</small></span><input type="checkbox" checked={roles.includes("pasajero")} disabled={rolesGuardando} onChange={e => void cambiarRol("pasajero", e.target.checked)} /></label>
              <label><span><strong>Conductor</strong><small>Administrar tu flota y preparar tu perfil de conductor.</small></span><input type="checkbox" checked={roles.includes("conductor")} disabled={rolesGuardando} onChange={e => void cambiarRol("conductor", e.target.checked)} /></label>
            </div>}
          </section>
          <section className="portal-card portal-profile">
            <div className="portal-card-title"><div><span className="portal-eyebrow">TU FLOTA</span><h2>Vehículos</h2><p>Asociá y administrá tus vehículos. Esta información se guarda durante el piloto.</p></div><span className="portal-card-icon"><Icono nombre="auto" /></span></div>
            {!roles.includes("conductor") ? <div className="portal-pilot-disabled"><strong>Primero habilitá el rol Conductor.</strong><span>La activación requiere una licencia vigente y validada, con el mismo nombre que tu perfil.</span></div> : <>
              {vehiculosCargando ? <div className="portal-empty compact"><b>Cargando vehículos…</b></div> : vehiculos.length ? <div className="portal-vehicle-list">{vehiculos.map(vehiculo => <article key={vehiculo.id}>
                <div><strong>{vehiculo.marca_modelo}</strong><small>{vehiculo.anio} · {vehiculo.patente} · {vehiculo.color || "Color no informado"}</small><span>{vehiculo.estado === "baja" ? "Dado de baja" : vehiculo.estado_patente === "pendiente_verificacion" ? "Patente pendiente de verificación" : "Activo"}{vehiculo.es_principal ? " · Principal" : ""}</span></div>
                {vehiculo.estado === "activo" ? <div className="portal-vehicle-actions">{!vehiculo.es_principal && vehiculo.estado_patente !== "pendiente_verificacion" ? <button className="portal-text-btn" type="button" onClick={() => void establecerVehiculoPrincipal(vehiculo.id)}>Hacer principal</button> : null}<button className="portal-text-btn portal-danger-text" type="button" onClick={() => void darDeBajaVehiculo(vehiculo.id)}>Dar de baja</button></div> : null}
              </article>)}</div> : <div className="portal-empty compact"><b>Todavía no tenés vehículos asociados</b><p>Completá el formulario para registrar el primero.</p></div>}
              <form className="portal-form-grid portal-vehicle-form" onSubmit={asociarVehiculo}>
                <label>Marca<input required minLength={2} maxLength={60} value={vehiculoNuevo.marca} onChange={e => setVehiculoNuevo(actual => ({ ...actual, marca: e.target.value }))} placeholder="Ej. Toyota" /></label>
                <label>Modelo<input required minLength={1} maxLength={80} value={vehiculoNuevo.modelo} onChange={e => setVehiculoNuevo(actual => ({ ...actual, modelo: e.target.value }))} placeholder="Ej. Corolla" /></label>
                <label>Año<input required type="number" min="1970" max={new Date().getFullYear() + 1} value={vehiculoNuevo.anio} onChange={e => setVehiculoNuevo(actual => ({ ...actual, anio: e.target.value }))} /></label>
                <label>Patente<input required minLength={6} maxLength={10} value={vehiculoNuevo.patente} onChange={e => setVehiculoNuevo(actual => ({ ...actual, patente: e.target.value.toUpperCase() }))} placeholder="AA123BB" /></label>
                <label>Color<input maxLength={40} value={vehiculoNuevo.color} onChange={e => setVehiculoNuevo(actual => ({ ...actual, color: e.target.value }))} placeholder="Ej. Blanco" /></label>
                <label>Tipo de vehículo<select value={vehiculoNuevo.tipo_vehiculo} onChange={e => setVehiculoNuevo(actual => ({ ...actual, tipo_vehiculo: e.target.value as NuevoVehiculo["tipo_vehiculo"] }))}><option value="auto">Auto</option><option value="colectivo">Colectivo</option><option value="trafic">Trafic</option></select></label>
                <label className="wide">Foto del vehículo<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={evento => void seleccionarFotoVehiculo(evento)} /><small className="portal-field-help">{fotoVehiculoNombre || "JPG, PNG o WebP · máximo 1,5 MB"}</small></label>
                <button className="portal-btn portal-btn-primary" type="submit" disabled={vehiculoGuardando || !vehiculoNuevo.foto_vehiculo}>{vehiculoGuardando ? "Guardando…" : "Asociar vehículo"} <Icono nombre="check" /></button>
              </form>
            </>}
          </section>
          <section className="portal-card portal-profile portal-preferences-card">
            <div className="portal-card-title"><div><span className="portal-eyebrow">PERSONALIZACIÓN</span><h2>Preferencias de la aplicación</h2><p>Elegí cómo querés ver y configurar Ruta Compartida. Se guardan en este navegador, vinculadas a tu cuenta.</p></div><span className="portal-card-icon"><Icono nombre="check" /></span></div>
            <div className="portal-form-grid portal-preferences-grid">
              <label>Tema visual<select value={preferenciasWeb.modoColor} onChange={e => setPreferenciasWeb(actual => ({ ...actual, modoColor: e.target.value as PreferenciasWeb["modoColor"] }))}><option value="claro">Claro</option><option value="oscuro">Oscuro</option></select><small className="portal-field-help">Podés cambiarlo cuando quieras.</small></label>
              <label>Radio de búsqueda<select value={preferenciasWeb.radioBusquedaKm} onChange={e => setPreferenciasWeb(actual => ({ ...actual, radioBusquedaKm: Number(e.target.value) as PreferenciasWeb["radioBusquedaKm"] }))}><option value={5}>5 km</option><option value={10}>10 km</option><option value={25}>25 km</option><option value={50}>50 km</option><option value={100}>100 km</option></select><small className="portal-field-help">Se aplicará a la búsqueda por cercanía cuando se habiliten los viajes.</small></label>
              <button className="portal-btn portal-btn-primary" type="button" onClick={guardarPreferencias}>Guardar preferencias <Icono nombre="check" /></button>
            </div>
          </section>
        </> : null}
        <footer className="portal-footer"><span>© 2026 Ruta Compartida</span><span>Compartí el camino.</span><a href="/">Volver al sitio</a></footer>
      </div>
    </main>
  </div>;
}
