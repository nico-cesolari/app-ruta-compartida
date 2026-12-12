// Archivo: web/src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ErrorBoundary from "./components/ErrorBoundary";
import MarketingLanding from "./pages/MarketingLanding";
import PortalUsuarios from "./pages/PortalUsuarios";
import ViajesCompartidosPublicos from "./pages/ViajesCompartidosPublicos";
import "../styles.css";
import "./landing.css";
import "./landing-pro.css";
import "./design-system.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("No se encontró el contenedor raíz de Ruta Compartida Web.");
}

const partesRutaCompartida = window.location.pathname.split("/");
const candidatoCodigoCompartido = partesRutaCompartida[2] ?? "";
const codigoCompartido = partesRutaCompartida.length === 3
  && partesRutaCompartida[1] === "v"
  && /^[A-Z0-9]{8}$/i.test(candidatoCodigoCompartido)
  ? candidatoCodigoCompartido
  : null;

function tienePortalDesbloqueado(): boolean {
  try {
    return window.localStorage.getItem("rc_riddle_solved") === "1";
  } catch {
    return false;
  }
}

const esPortalDesbloqueado = window.location.pathname === "/portal"
  && tienePortalDesbloqueado();
const esViajesCompartidos = window.location.pathname === "/viajes-compartidos"
  || codigoCompartido !== null;

const contenido = esViajesCompartidos
  ? <ViajesCompartidosPublicos codigo={codigoCompartido} />
  : esPortalDesbloqueado
    ? <PortalUsuarios />
    : <MarketingLanding />;

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      {contenido}
    </ErrorBoundary>
  </StrictMode>,
);
