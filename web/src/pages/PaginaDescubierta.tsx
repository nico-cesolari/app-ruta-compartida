// Archivo: web/src/pages/PaginaDescubierta.tsx
// Página pública que se habilita al resolver el acertijo de la portada.
import { useEffect, useState, type FormEvent } from "react";
import LogoRutaCompartida from "../components/LogoRutaCompartida";
import { LANDING_CONFIG as CONFIG, type LandingAnalyticsEvent } from "./landing.config";

interface TiempoRestante {
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
}
type EstadoFormulario = "idle" | "loading" | "success" | "error";
const URL_APP_STORE = ((import.meta as ImportMeta & { env?: { VITE_IOS_APP_URL?: string } }).env?.VITE_IOS_APP_URL ?? "").trim();
const URL_GOOGLE_PLAY = ((import.meta as ImportMeta & { env?: { VITE_ANDROID_APP_URL?: string } }).env?.VITE_ANDROID_APP_URL ?? "").trim();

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
function registrarEvento(evento: LandingAnalyticsEvent, datos: Record<string, string | number> = {}) {
  window.dispatchEvent(new CustomEvent(CONFIG.analyticsEvent, { detail: { evento, ...datos } }));
  const capa = (window as Window & { dataLayer?: Array<Record<string, unknown>> }).dataLayer;
  if (capa) capa.push({ event: "ruta_compartida_" + evento, ...datos });
}
async function guardarCorreo(email: string) {
  const endpoint = CONFIG.waitlist.endpoint.trim();
  if (!endpoint) throw new Error(CONFIG.waitlist.endpointError);
  const respuesta = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), source: "acertijo" }),
  });
  if (!respuesta.ok) throw new Error(CONFIG.waitlist.submitError);
}
function Marca({ footer = false }: { footer?: boolean }) {
  return (
    <span className={"landing-brand " + (footer ? "landing-brand-footer" : "")}>
      <LogoRutaCompartida className="landing-brand-symbol" decorative />
      <span>{CONFIG.brand}</span>
    </span>
  );
}
function Icono({ nombre }: { nombre: string }) {
  const atributos = {
    viewBox: "0 0 48 48",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.1,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (nombre === "route") return <svg {...atributos}><path d="M9 38c7-3 4-14 13-17s10-7 17-12" /><path d="m31 8 8 1-1 8" /><circle cx="10" cy="38" r="4" /><circle cx="39" cy="9" r="4" /></svg>;
  if (nombre === "people") return <svg {...atributos}><circle cx="18" cy="16" r="7" /><path d="M5 39v-3c0-6 5-10 13-10s13 4 13 10v3" /><path d="M31 11c5 1 8 5 8 10s-3 8-7 9M35 29c5 1 8 4 8 9v1" /></svg>;
  if (nombre === "wallet" || nombre === "coins") return <svg {...atributos}><rect x="6" y="12" width="36" height="27" rx="6" /><path d="M6 19h36M32 27h7" /><circle cx="17" cy="27" r="5" /><path d="M17 24v6M14.5 26h5" /></svg>;
  if (nombre === "shield") return <svg {...atributos}><path d="M24 5 39 11v11c0 10-6 16-15 21C15 38 9 32 9 22V11L24 5Z" /><path d="m17 24 5 5 10-11" /></svg>;
  if (nombre === "heart") return <svg {...atributos}><path d="M24 40S7 30 7 17a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 13-17 23-17 23Z" /></svg>;
  return <svg {...atributos}><path d="M24 42c-9-7-15-16-13-26 1-5 5-8 10-7l3 7 3-7c5-1 9 2 10 7 2 10-4 19-13 26Z" /><path d="M24 41V21M24 29l-8-7M24 34l8-8" /></svg>;
}

export default function PaginaDescubierta() {
  const fechaObjetivo = Date.parse(CONFIG.launchAt);
  const [ahora, setAhora] = useState(() => Date.now());
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<EstadoFormulario>("idle");
  const [mensaje, setMensaje] = useState("");
  const [mensajeCompartir, setMensajeCompartir] = useState("");

  useEffect(() => {
    document.title = "Ruta Compartida | Descubrí la experiencia";
    if (!Number.isFinite(fechaObjetivo) || fechaObjetivo <= Date.now()) return;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [fechaObjetivo]);

  const restante = calcularTiempoRestante(fechaObjetivo, ahora);
  const fechaLanzamiento = new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: CONFIG.timezone,
  }).format(fechaObjetivo);
  const unidades = [
    { etiqueta: CONFIG.countdownLabels[0], valor: restante.dias },
    { etiqueta: CONFIG.countdownLabels[1], valor: restante.horas },
    { etiqueta: CONFIG.countdownLabels[2], valor: restante.minutos },
    { etiqueta: CONFIG.countdownLabels[3], valor: restante.segundos },
  ];

  async function registrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (estado === "loading") return;
    setEstado("loading");
    setMensaje("");
    try {
      await guardarCorreo(email);
      setEstado("success");
      setMensaje(CONFIG.waitlist.success);
      registrarEvento("registro", { origen: "pagina_desbloqueada" });
      setEmail("");
    } catch (fallo) {
      setEstado("error");
      setMensaje(fallo instanceof Error ? fallo.message : CONFIG.waitlist.submitError);
    }
  }

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/descubierto");
      setMensajeCompartir(CONFIG.sharing.copiedLabel);
      registrarEvento("compartir", { canal: "copiar" });
    } catch {
      setMensajeCompartir(CONFIG.sharing.copyError);
    }
  }

  const mensajeCompartido = CONFIG.sharing.text;
  const enlaceCompartir = window.location.origin + "/descubierto";
  const whatsapp = "https://wa.me/?text=" + encodeURIComponent(mensajeCompartido + " " + enlaceCompartir);
  const enlaceX = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(mensajeCompartido) + "&url=" + encodeURIComponent(enlaceCompartir);

  return (
    <main className="pantalla-espera landing-v2 landing-reveal-page">
      <header className="landing-nav">
        <a className="landing-logo-link" href="/" aria-label="Ruta Compartida, inicio"><Marca /></a>
        <a className="landing-back-link" href="/">Volver a la portada</a>
      </header>

      <section className="landing-hero" aria-label="Presentación de Ruta Compartida">
        <div className="landing-hero-copy">
          <div className="landing-heading">
            <span className="landing-eyebrow"><span aria-hidden="true">✦</span>Acertijo resuelto · Acceso prioritario</span>
            <h1>Tu próximo viaje empieza acá.</h1>
            <p className="landing-existing-intro">{CONFIG.existingIntro}</p>
            <p className="landing-value-proposition">{CONFIG.valueProposition}</p>
            <p className="landing-launch-date">{CONFIG.launchLabel}: {fechaLanzamiento}</p>
            <div className="landing-prize-chip"><span aria-hidden="true">✦</span>{CONFIG.riddle.prize}</div>
          </div>

          {estado === "success" ? (
            <div className="landing-form-feedback success" role="status" aria-live="polite">
              <span className="landing-feedback-icon" aria-hidden="true">✓</span><span>{mensaje}</span>
            </div>
          ) : (
            <form className={"landing-waitlist-form" + (CONFIG.waitlist.endpoint.trim() ? "" : " is-unavailable")} onSubmit={registrar}>
              <label className="landing-sr-only" htmlFor="landing-email">{CONFIG.ui.emailLabel}</label>
              <input
                id="landing-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={CONFIG.waitlist.endpoint.trim() ? CONFIG.ui.emailPlaceholder : CONFIG.waitlist.unavailablePlaceholder}
                value={email}
                onChange={(evento) => { setEmail(evento.target.value); if (estado === "error") setEstado("idle"); }}
                required
                maxLength={254}
                disabled={!CONFIG.waitlist.endpoint.trim() || estado === "loading"}
                aria-describedby="landing-email-trust landing-email-status"
              />
              <button type="submit" disabled={!CONFIG.waitlist.endpoint.trim() || estado === "loading"}>
                {estado === "loading"
                  ? <><span className="landing-spinner" aria-hidden="true" /> {CONFIG.waitlist.loading}</>
                  : CONFIG.waitlist.endpoint.trim() ? CONFIG.waitlist.cta : CONFIG.waitlist.unavailableCta}
                {estado !== "loading" && CONFIG.waitlist.endpoint.trim() && <span aria-hidden="true">→</span>}
              </button>
              <p id="landing-email-trust" className="landing-trust-line">
                <span aria-hidden="true">{CONFIG.waitlist.endpoint.trim() ? "✓" : "i"}</span>
                {CONFIG.waitlist.endpoint.trim() ? CONFIG.waitlist.trust : CONFIG.waitlist.unavailableNotice}
              </p>
              <p id="landing-email-status" className={"landing-form-feedback " + (estado === "error" ? "error" : "")} aria-live="polite" role={estado === "error" ? "alert" : "status"}>
                {estado === "error" ? mensaje : ""}
              </p>
            </form>
          )}

          <div className="landing-countdown-wrap">
            <div className="landing-countdown-heading"><span>{CONFIG.ui.countdownTitle}</span><span className="landing-countdown-date">{fechaLanzamiento}</span></div>
            <section className="cuenta-regresiva landing-countdown" role="timer" aria-label="Tiempo restante para el lanzamiento" aria-live="off">
              {unidades.map((unidad) => (
                <div className="cuenta-regresiva-unidad landing-countdown-unit" key={unidad.etiqueta}>
                  <strong className="landing-countdown-number">{dosDigitos(unidad.valor)}</strong>
                  <span>{unidad.etiqueta}</span>
                </div>
              ))}
            </section>
          </div>
        </div>

        <div className="landing-scene" aria-label={CONFIG.ui.sceneLabel}>
          <img
            className="landing-scene-image"
            src="/images/imagen_sin_pasajero_original.svg"
            alt={CONFIG.ui.sceneAlt}
            width="1100"
            height="850"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <span className="landing-cloud landing-cloud-one" aria-hidden="true" />
          <span className="landing-cloud landing-cloud-two" aria-hidden="true" />
          <span className="landing-map-pin landing-map-pin-one" aria-hidden="true"><i /></span>
          <span className="landing-map-pin landing-map-pin-two" aria-hidden="true"><i /></span>
          <div className="landing-floating-card landing-trip-card" aria-hidden="true">
            <span className="landing-mini-icon">↗</span>
            <span><strong>{CONFIG.ui.floatingTripTitle}</strong><small>{CONFIG.ui.floatingTripText}</small></span>
          </div>
          <div className="landing-floating-card landing-community-card" aria-hidden="true">
            <span className="landing-avatars"><i /><i /><i /></span>
            <span><strong>{CONFIG.ui.floatingCommunityTitle}</strong><small>{CONFIG.ui.floatingCommunityText}</small></span>
          </div>
        </div>
      </section>

      <section className="landing-download-section" id="descargas" aria-labelledby="landing-download-title">
        <div className="landing-download-copy">
          <span className="landing-eyebrow">ELEGÍ CÓMO VIAJAR</span>
          <h2 id="landing-download-title">Ruta Compartida te acompaña en cada camino.</h2>
          <p>Usá la web desde tu computadora o llevá la experiencia con vos en el celular.</p>
          <a className="landing-web-portal-link" href="/portal">Ingresar o registrarme desde la web <span aria-hidden="true">→</span></a>
        </div>
        <div className="landing-store-links" aria-label="Descargar la aplicación">
          {URL_APP_STORE
            ? <a className="landing-store-badge" href={URL_APP_STORE} target="_blank" rel="noopener noreferrer"><span className="landing-store-symbol" aria-hidden="true">A</span><span><small>Descargá en</small><strong>App Store</strong></span></a>
            : <div className="landing-store-badge is-pending" aria-label="App Store, próximamente"><span className="landing-store-symbol" aria-hidden="true">A</span><span><small>Disponible próximamente</small><strong>App Store</strong></span></div>}
          {URL_GOOGLE_PLAY
            ? <a className="landing-store-badge" href={URL_GOOGLE_PLAY} target="_blank" rel="noopener noreferrer"><span className="landing-store-symbol" aria-hidden="true">▶</span><span><small>Descargá en</small><strong>Google Play</strong></span></a>
            : <div className="landing-store-badge is-pending" aria-label="Google Play, próximamente"><span className="landing-store-symbol" aria-hidden="true">▶</span><span><small>Disponible próximamente</small><strong>Google Play</strong></span></div>}
        </div>
      </section>

      <section className="landing-how-section">
        <div className="landing-section-heading">
          <span className="landing-eyebrow">{CONFIG.ui.howEyebrow}</span>
          <h2>{CONFIG.howItWorks.title}</h2>
          <p>{CONFIG.howItWorks.intro}</p>
        </div>
        <div className="landing-steps-grid">
          {CONFIG.howItWorks.steps.map((paso, indice) => (
            <article key={paso.title} className="landing-step-card">
              <span className="landing-step-number">0{indice + 1}</span>
              <span className="landing-step-icon"><Icono nombre={paso.icon} /></span>
              <h3>{paso.title}</h3>
              <p>{paso.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-benefits-section">
        <div className="landing-section-heading">
          <span className="landing-eyebrow">{CONFIG.ui.benefitsEyebrow}</span>
          <h2>{CONFIG.benefits.title}</h2>
        </div>
        <div className="landing-benefits-grid">
          {CONFIG.benefits.items.map((beneficio, indice) => (
            <article key={beneficio.title} className={"landing-benefit-card landing-benefit-" + (indice + 1)}>
              <span className="landing-benefit-icon"><Icono nombre={beneficio.icon} /></span>
              <h3>{beneficio.title}</h3>
              <p>{beneficio.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-community-section">
        <div className="landing-community-content">
          <div className="landing-community-copy">
            <span className="landing-eyebrow">{CONFIG.ui.communityEyebrow}</span>
            <h2>{CONFIG.ui.communityTitle}</h2>
            <p>{mensajeCompartido}.</p>
            {CONFIG.waitlistCount > 0 && (
              <p className="landing-waitlist-count">
                <strong>{CONFIG.waitlistCount.toLocaleString("es-AR")}</strong> {CONFIG.ui.waitlistCountSuffix}
              </p>
            )}
          </div>
          <div className="landing-community-share">
            <div className="landing-share-actions">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => registrarEvento("compartir", { canal: "whatsapp" })}>
                <span aria-hidden="true" className="landing-share-symbol">◉</span>{CONFIG.sharing.whatsappLabel}
              </a>
              <a href={enlaceX} target="_blank" rel="noopener noreferrer" onClick={() => registrarEvento("compartir", { canal: "x" })}>
                <span aria-hidden="true" className="landing-share-symbol">𝕏</span>{CONFIG.sharing.xLabel}
              </a>
              <button type="button" onClick={copiarEnlace}>
                <span aria-hidden="true" className="landing-share-symbol">↗</span>{CONFIG.sharing.copyLabel}
              </button>
            </div>
            <p className="landing-share-feedback" aria-live="polite">{mensajeCompartir}</p>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <a className="landing-footer-brand" href="/" aria-label="Ruta Compartida, inicio"><Marca footer /></a>
        <nav className="landing-footer-links" aria-label={CONFIG.ui.socialDescription}>
          {CONFIG.footer.socials.map((red) => (
            <a key={red.label} href={red.href}>{red.label}</a>
          ))}
        </nav>
        <nav className="landing-footer-legal" aria-label={CONFIG.ui.legalDescription}>
          <a href={CONFIG.footer.termsHref}>{CONFIG.ui.footerTerms}</a>
          <a href={CONFIG.footer.privacyHref}>{CONFIG.ui.footerPrivacy}</a>
        </nav>
        <span className="landing-copyright">{CONFIG.footer.copyright}</span>
      </footer>
    </main>
  );
}
