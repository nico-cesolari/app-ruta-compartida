// Archivo: web/src/pages/MarketingLanding.tsx
// Portada pública de Ruta Compartida: presenta la experiencia y habilita el acceso anticipado.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import LogoRutaCompartida from "../components/LogoRutaCompartida";
import PaginaDescubierta from "./PaginaDescubierta";
import { LANDING_CONFIG as CONFIG, type LandingAnalyticsEvent } from "./landing.config";

interface TiempoRestante {
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
}
type VistaLanding = "reto" | "descubierta";
const CLAVE_DESBLOQUEO = "rc_riddle_solved";

function calcularTiempoRestante(destino: number, ahora: number): TiempoRestante {
  const segundos = Math.max(0, Math.floor((destino - ahora) / 1000));
  return {
    dias: Math.floor(segundos / 86400),
    horas: Math.floor((segundos % 86400) / 3600),
    minutos: Math.floor((segundos % 3600) / 60),
    segundos: segundos % 60,
  };
}

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

function normalizarRespuesta(valor: string): string {
  return valor.trim().toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "");
}

async function validarRespuesta(valor: string): Promise<boolean> {
  if (!window.crypto?.subtle) {
    throw new Error("Este navegador no permite validar el acertijo de forma segura.");
  }
  const bytes = new TextEncoder().encode(normalizarRespuesta(valor));
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hash === CONFIG.riddle.ANSWER_SHA256;
}

function registrarEvento(evento: LandingAnalyticsEvent) {
  // Durante el piloto no se emiten eventos de analítica ni se construye historial.
  void evento;
}

function tieneDesbloqueo(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_DESBLOQUEO) === "1";
  } catch {
    return false;
  }
}

function resolverVistaInicial(): VistaLanding {
  if (typeof window === "undefined") return "reto";
  const ruta = window.location.pathname.replace(/\/+$/, "") || "/";
  if (ruta === "/" && tieneDesbloqueo()) {
    window.location.replace("/portal");
    return "reto";
  }
  if (ruta === "/descubierto" && tieneDesbloqueo()) {
    window.location.replace("/portal");
    return "reto";
  }
  if (ruta === "/descubierto") window.history.replaceState(null, "", "/");
  if (ruta === "/portal" && !tieneDesbloqueo()) {
    window.history.replaceState(null, "", "/#acceso-anticipado");
  }
  return "reto";
}

function Marca({ footer = false }: { footer?: boolean }) {
  return (
    <span className={"rc-brand" + (footer ? " rc-brand-footer" : "")}>
      <LogoRutaCompartida className="rc-brand-symbol" decorative />
      <span>Ruta Compartida</span>
    </span>
  );
}

function IconoRuta() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M9 38c7-3 4-14 13-17s10-7 17-12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="10" cy="38" r="4" fill="currentColor" />
      <circle cx="39" cy="9" r="4" fill="currentColor" />
      <path d="m31 8 8 1-1 8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconoPersonas() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="18" cy="16" r="7" stroke="currentColor" strokeWidth="2.2" />
      <path d="M5 39v-3c0-6 5-10 13-10s13 4 13 10v3M31 11c5 1 8 5 8 10s-3 8-7 9M35 29c5 1 8 4 8 9v1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function IconoAhorro() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="6" y="12" width="36" height="27" rx="6" stroke="currentColor" strokeWidth="2.2" />
      <path d="M6 19h36M32 27h7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="17" cy="27" r="5" stroke="currentColor" strokeWidth="2.2" />
      <path d="M17 24v6M14.5 26h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconoEscudo() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 5 39 11v11c0 10-6 16-15 21C15 38 9 32 9 22V11L24 5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="m17 24 5 5 10-11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MarketingLanding() {
  const fechaObjetivo = Date.parse(CONFIG.launchAt);
  const fechaValida = Number.isFinite(fechaObjetivo);
  const fechaLanzamiento = fechaValida
    ? new Intl.DateTimeFormat("es-AR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: CONFIG.timezone,
      }).format(fechaObjetivo)
    : "Fecha por confirmar";

  const [vista, setVista] = useState<VistaLanding>(resolverVistaInicial);
  const [ahora, setAhora] = useState(() => Date.now());
  const [letras, setLetras] = useState<string[]>(() => Array.from({ length: 10 }, () => ""));
  const casillerosRef = useRef<Array<HTMLInputElement | null>>([]);
  const [enviandoRespuesta, setEnviandoRespuesta] = useState(false);
  const [mensajeAcertijo, setMensajeAcertijo] = useState("");
  const [respuestaIncorrecta, setRespuestaIncorrecta] = useState(false);
  const [intentosFallidos, setIntentosFallidos] = useState(0);
  const [bloqueoHasta, setBloqueoHasta] = useState(0);
  const [ahoraBloqueo, setAhoraBloqueo] = useState(() => Date.now());

  useEffect(() => {
    document.title = "Ruta Compartida | Compartí el camino";
    if (!fechaValida || fechaObjetivo <= Date.now()) return;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [fechaObjetivo, fechaValida]);

  useEffect(() => {
    if (bloqueoHasta <= Date.now()) return;
    const intervalo = window.setInterval(() => setAhoraBloqueo(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [bloqueoHasta]);

  useEffect(() => {
    const sincronizarRuta = () => {
      const ruta = window.location.pathname.replace(/\/+$/, "") || "/";
      if ((ruta === "/" || ruta === "/descubierto") && tieneDesbloqueo()) {
        window.location.replace("/portal");
        return;
      }
      if (ruta === "/descubierto") window.history.replaceState(null, "", "/");
      setVista("reto");
    };
    window.addEventListener("popstate", sincronizarRuta);
    return () => window.removeEventListener("popstate", sincronizarRuta);
  }, []);

  useEffect(() => {
    if (window.location.hash === "#acceso-anticipado") {
      window.requestAnimationFrame(() => {
        document.getElementById("acceso-anticipado")?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    }
  }, []);

  useEffect(() => {
    if (bloqueoHasta > 0 && Math.max(0, Math.ceil((bloqueoHasta - ahoraBloqueo) / 1000)) === 0) {
      setBloqueoHasta(0);
      setMensajeAcertijo("");
      setRespuestaIncorrecta(false);
      window.requestAnimationFrame(() => casillerosRef.current[0]?.focus());
    }
  }, [bloqueoHasta, ahoraBloqueo]);

  const restante = fechaValida ? calcularTiempoRestante(fechaObjetivo, ahora) : null;
  const segundosBloqueo = Math.max(0, Math.ceil((bloqueoHasta - ahoraBloqueo) / 1000));
  const unidades = [
    { etiqueta: CONFIG.countdownLabels[0], valor: restante?.dias },
    { etiqueta: CONFIG.countdownLabels[1], valor: restante?.horas },
    { etiqueta: CONFIG.countdownLabels[2], valor: restante?.minutos },
    { etiqueta: CONFIG.countdownLabels[3], valor: restante?.segundos },
  ];

  function distribuirTexto(indice: number, texto: string) {
    const nuevasLetras = (texto.toLocaleUpperCase("es").match(/[A-Z]/g) ?? []).slice(0, 10 - indice);
    if (!nuevasLetras.length) return;
    setLetras((actuales) => {
      const siguientes = [...actuales];
      nuevasLetras.forEach((letra, desplazamiento) => {
        siguientes[indice + desplazamiento] = letra;
      });
      return siguientes;
    });
    setRespuestaIncorrecta(false);
    setMensajeAcertijo("");
    const destinoFoco = Math.min(indice + nuevasLetras.length, 9);
    window.requestAnimationFrame(() => casillerosRef.current[destinoFoco]?.focus());
  }

  function cambiarLetra(indice: number, valor: string) {
    const ingresadas = valor.toLocaleUpperCase("es").match(/[A-Z]/g) ?? [];
    if (ingresadas.length > 1) {
      distribuirTexto(indice, valor);
      return;
    }
    const letra = ingresadas[0] ?? "";
    setLetras((actuales) => {
      const siguientes = [...actuales];
      siguientes[indice] = letra;
      return siguientes;
    });
    setRespuestaIncorrecta(false);
    setMensajeAcertijo("");
    if (letra && indice < 9) casillerosRef.current[indice + 1]?.focus();
  }

  function manejarTeclado(indice: number, evento: ReactKeyboardEvent<HTMLInputElement>) {
    if (evento.key === "Backspace" && !evento.currentTarget.value && indice > 0) {
      evento.preventDefault();
      setLetras((actuales) => {
        const siguientes = [...actuales];
        siguientes[indice - 1] = "";
        return siguientes;
      });
      setRespuestaIncorrecta(false);
      setMensajeAcertijo("");
      casillerosRef.current[indice - 1]?.focus();
    } else if (evento.key === "ArrowLeft" && indice > 0) {
      evento.preventDefault();
      casillerosRef.current[indice - 1]?.focus();
    } else if (evento.key === "ArrowRight" && indice < 9) {
      evento.preventDefault();
      casillerosRef.current[indice + 1]?.focus();
    }
  }

  function abrirPaginaDescubierta() {
    try {
      window.localStorage.setItem(CLAVE_DESBLOQUEO, "1");
    } catch {
      setMensajeAcertijo("El navegador no permitió guardar el acceso. Habilitá el almacenamiento del navegador e intentá nuevamente.");
      setRespuestaIncorrecta(true);
      return;
    }
    window.location.assign("/portal");
  }

  async function probarRespuesta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const respuesta = letras.join("");
    if (enviandoRespuesta || segundosBloqueo > 0 || respuesta.length !== 10 || letras.some((letra) => !letra)) return;
    setEnviandoRespuesta(true);
    setMensajeAcertijo("");
    setRespuestaIncorrecta(false);
    registrarEvento("intento_acertijo");
    try {
      const correcta = await validarRespuesta(respuesta);
      if (correcta) {
        setIntentosFallidos(0);
        registrarEvento("acierto_acertijo");
        abrirPaginaDescubierta();
        return;
      }
      const siguientesIntentos = intentosFallidos + 1;
      setIntentosFallidos(siguientesIntentos);
      setRespuestaIncorrecta(true);
      setMensajeAcertijo(CONFIG.riddle.incorrect);
      if ("vibrate" in navigator) navigator.vibrate(90);
      if (siguientesIntentos >= CONFIG.riddle.maxAttempts) {
        setBloqueoHasta(Date.now() + CONFIG.riddle.lockDurationMs);
        setAhoraBloqueo(Date.now());
        setIntentosFallidos(0);
      } else {
        window.requestAnimationFrame(() => casillerosRef.current[0]?.focus());
      }
    } catch (fallo) {
      setMensajeAcertijo(fallo instanceof Error ? fallo.message : CONFIG.ui.hashError);
      setRespuestaIncorrecta(true);
    } finally {
      setEnviandoRespuesta(false);
    }
  }

  if (vista === "descubierta") return <PaginaDescubierta />;

  return (
    <main className="rc-home">
      <header className="rc-header">
        <a className="rc-home-logo" href="/" aria-label="Ruta Compartida, inicio"><Marca /></a>
        <nav className="rc-main-nav" aria-label="Navegación principal">
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#seguridad">Viajar con confianza</a>
          <a href="#comunidad">Comunidad</a>
        </nav>
        <div className="rc-header-actions">
          <a className="rc-header-text-link" href="#acceso-anticipado">Quiero viajar</a>
        </div>
      </header>

      <section className="rc-hero" aria-labelledby="rc-hero-title">
        <div className="rc-hero-copy">
          <span className="rc-eyebrow"><i aria-hidden="true" /> UNA NUEVA FORMA DE VIAJAR</span>
          <h1 id="rc-hero-title">El mismo destino.<br /><span>Un mejor viaje.</span></h1>
          <p>Conectamos personas que van hacia el mismo lugar para compartir el recorrido, los gastos y todo lo bueno que pasa en el camino.</p>
          <div className="rc-hero-actions">
            <a className="rc-button-primary" href="#acceso-anticipado">Quiero acceso anticipado <span aria-hidden="true">→</span></a>
            <a className="rc-button-secondary" href="#como-funciona">Conocé cómo funciona</a>
          </div>
          <div className="rc-hero-note">
            <span className="rc-note-icon"><IconoRuta /></span>
            <span><strong>Tu ruta, compartida.</strong><small>Más compañía en cada kilómetro.</small></span>
          </div>
        </div>
        <div className="rc-hero-visual">
          <div className="rc-hero-image-wrap">
            <img
              src="/images/imagen_sin_pasajero_original.svg"
              alt="Automóvil recorriendo una ruta entre paisajes, una representación de los viajes compartidos"
              width="1672"
              height="941"
              fetchPriority="high"
              decoding="async"
            />
            <div className="rc-image-shade" />
            <div className="rc-floating-route">
              <span className="rc-route-mark"><IconoRuta /></span>
              <span><small>UN MISMO CAMINO</small><strong>Muchas historias para compartir</strong></span>
            </div>
            <div className="rc-floating-community">
              <span className="rc-community-avatars"><i>R</i><i>C</i><i>+</i></span>
              <span><strong>Viajamos mejor</strong><small>Cuando vamos juntos</small></span>
            </div>
          </div>
          <span className="rc-visual-caption">Rutas que conectan personas.</span>
        </div>
      </section>

      <section className="rc-value-band" aria-label="Beneficios de Ruta Compartida">
        <div><span className="rc-value-icon"><IconoPersonas /></span><span><strong>Personas con tu mismo destino</strong><small>Encontrá recorridos compatibles.</small></span></div>
        <div><span className="rc-value-icon"><IconoAhorro /></span><span><strong>Gastos compartidos</strong><small>Aprovechá mejor cada kilómetro.</small></span></div>
        <div><span className="rc-value-icon"><IconoEscudo /></span><span><strong>Más información para decidir</strong><small>Perfiles, calificaciones y herramientas de seguridad.</small></span></div>
      </section>

      <section className="rc-section rc-how" id="como-funciona" aria-labelledby="rc-how-title">
        <div className="rc-section-heading">
          <span className="rc-eyebrow">SIMPLE, DE PRINCIPIO A FIN</span>
          <h2 id="rc-how-title">Compartir el viaje<br /><span>es así de simple.</span></h2>
          <p>Organizá tu próximo recorrido desde un solo lugar, tanto si manejás como si buscás un asiento.</p>
        </div>
        <div className="rc-steps">
          <article className="rc-step">
            <span className="rc-step-number">01</span>
            <span className="rc-step-icon"><IconoRuta /></span>
            <h3>Elegí tu recorrido</h3>
            <p>Buscá un viaje o publicá el tuyo con origen, destino, fecha y plazas disponibles.</p>
          </article>
          <article className="rc-step">
            <span className="rc-step-number">02</span>
            <span className="rc-step-icon"><IconoPersonas /></span>
            <h3>Conectá con personas</h3>
            <p>Revisá los detalles del viaje, conocé a quienes participan y coordiná tu lugar.</p>
          </article>
          <article className="rc-step">
            <span className="rc-step-number">03</span>
            <span className="rc-step-icon"><IconoAhorro /></span>
            <h3>Compartí el camino</h3>
            <p>Coordiná el encuentro, distribuí los gastos y disfrutá de llegar acompañado.</p>
          </article>
        </div>
      </section>

      <section className="rc-trust-section" id="seguridad" aria-labelledby="rc-trust-title">
        <div className="rc-trust-visual">
          <div className="rc-trust-card">
            <div className="rc-trust-card-top"><span className="rc-trust-avatar">RC</span><span><strong>Una comunidad conectada</strong><small>Información antes de reservar</small></span><span className="rc-check">✓</span></div>
            <div className="rc-trust-divider" />
            <div className="rc-trust-row"><span className="rc-trust-row-icon"><IconoEscudo /></span><span><strong>Perfiles y calificaciones</strong><small>Conocé la experiencia de otras personas.</small></span></div>
            <div className="rc-trust-row"><span className="rc-trust-row-icon"><IconoPersonas /></span><span><strong>Comunicación directa</strong><small>Coordiná los detalles de cada recorrido.</small></span></div>
            <div className="rc-trust-row"><span className="rc-trust-row-icon"><IconoRuta /></span><span><strong>Herramientas durante el viaje</strong><small>Compartí información y seguimiento cuando corresponda.</small></span></div>
            <p className="rc-trust-card-foot">La información disponible te ayuda a tomar decisiones con más contexto.</p>
          </div>
          <span className="rc-trust-orbit rc-trust-orbit-one" />
          <span className="rc-trust-orbit rc-trust-orbit-two" />
        </div>
        <div className="rc-trust-copy">
          <span className="rc-eyebrow">VIAJAR CON CONFIANZA</span>
          <h2 id="rc-trust-title">La tranquilidad también<br /><span>es parte del viaje.</span></h2>
          <p>Antes de coordinar, necesitás información clara. Ruta Compartida reúne herramientas para que pasajeros y conductores puedan organizarse y comunicarse mejor.</p>
          <ul>
            <li><span>✓</span> Perfiles y calificaciones de la comunidad.</li>
            <li><span>✓</span> Chat y coordinación del punto de encuentro.</li>
            <li><span>✓</span> Opciones para reportar y gestionar situaciones.</li>
          </ul>
          <a className="rc-inline-link" href="#acceso-anticipado">Descubrí Ruta Compartida <span aria-hidden="true">→</span></a>
        </div>
      </section>

      <section className="rc-community-section" id="comunidad">
        <div className="rc-community-inner">
          <div>
            <span className="rc-eyebrow rc-eyebrow-light">HECHO PARA COMPARTIR</span>
            <h2>Hay caminos que<br />se disfrutan más juntos.</h2>
            <p>Encontrá personas que van para el mismo lado. Tu próximo viaje puede empezar acá.</p>
          </div>
          <a className="rc-community-button" href="#acceso-anticipado">Sumarme a la comunidad <span aria-hidden="true">→</span></a>
          <span className="rc-community-decoration" aria-hidden="true"><IconoRuta /></span>
        </div>
      </section>

      <section className="rc-launch-section" id="acceso-anticipado" aria-labelledby="rc-launch-title">
        <div className="rc-launch-copy">
          <span className="rc-eyebrow">MUY PRONTO EN LA RUTA</span>
          <h2 id="rc-launch-title">Tu próximo viaje<br /><span>está más cerca.</span></h2>
          <p>Estamos preparando una nueva manera de compartir recorridos por Argentina.</p>
          <div className="rc-launch-date"><span>LANZAMIENTO</span><strong>{fechaLanzamiento}</strong></div>
          <div className="rc-countdown" role="timer" aria-label="Tiempo restante para el lanzamiento" aria-live="off">
            {unidades.map((unidad) => (
              <div className="rc-countdown-unit" key={unidad.etiqueta}>
                <strong>{unidad.valor === undefined ? "--" : dosDigitos(unidad.valor)}</strong>
                <span>{unidad.etiqueta}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rc-riddle-card">
          <span className="rc-riddle-kicker">UN DESAFÍO PARA LOS QUE LLEGAN PRIMERO</span>
          <h3>{CONFIG.riddle.title}</h3>
          <p className="rc-riddle-subtitle">{CONFIG.riddle.subtitle}<strong>{CONFIG.riddle.prize}</strong></p>
          <div className="rc-riddle-prompt"><span aria-hidden="true">✳</span><p>{CONFIG.riddle.prompt}</p></div>
          <form className={"rc-riddle-form" + (respuestaIncorrecta ? " has-error" : "")} onSubmit={probarRespuesta}>
            <div className="rc-letter-grid" role="group" aria-label={CONFIG.ui.riddleGroupLabel}>
              {letras.map((letra, indice) => (
                <input
                  key={indice}
                  ref={(elemento) => { casillerosRef.current[indice] = elemento; }}
                  className={letra ? "is-filled" : ""}
                  value={letra}
                  onChange={(evento) => cambiarLetra(indice, evento.target.value)}
                  onKeyDown={(evento) => manejarTeclado(indice, evento)}
                  onPaste={(evento) => { evento.preventDefault(); distribuirTexto(indice, evento.clipboardData.getData("text")); }}
                  onFocus={(evento) => {
                    if (window.matchMedia("(max-width: 760px)").matches) {
                      const campo = evento.currentTarget;
                      window.requestAnimationFrame(() => campo.scrollIntoView({ block: "center", behavior: "smooth" }));
                    }
                  }}
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={1}
                  disabled={segundosBloqueo > 0 || enviandoRespuesta}
                  aria-label={"Letra " + (indice + 1) + " de 10"}
                  aria-invalid={respuestaIncorrecta}
                  aria-describedby="rc-riddle-status"
                />
              ))}
            </div>
            <div className="rc-riddle-actions">
              <button type="submit" disabled={enviandoRespuesta || segundosBloqueo > 0 || letras.some((letra) => !letra)}>
                {enviandoRespuesta
                  ? CONFIG.ui.riddleChecking
                  : segundosBloqueo > 0
                    ? CONFIG.ui.riddleWaitPrefix + " " + segundosBloqueo + "s"
                    : CONFIG.ui.riddleSubmit}
                {!enviandoRespuesta && segundosBloqueo === 0 && <span aria-hidden="true">→</span>}
              </button>
              <span>{CONFIG.riddle.hint}</span>
            </div>
            <p id="rc-riddle-status" className="rc-riddle-status" aria-live="polite" role={respuestaIncorrecta ? "alert" : "status"}>
              {mensajeAcertijo || (intentosFallidos > 0
                ? CONFIG.ui.riddleRemaining + (CONFIG.riddle.maxAttempts - intentosFallidos) + "."
                : "")}
            </p>
          </form>
        </div>
      </section>

      <footer className="rc-footer">
        <a className="rc-footer-logo" href="/" aria-label="Ruta Compartida, inicio"><Marca footer /></a>
        <span>{CONFIG.footer.copyright} · Hecho para compartir el camino.</span>
        <nav aria-label="Enlaces del pie de página">
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#seguridad">Confianza</a>
        </nav>
      </footer>
    </main>
  );
}
