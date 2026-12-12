// Archivo: web/src/dashboard-main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ErrorBoundary from "./components/ErrorBoundary";
import App from "./App";
import "../styles.css";
import "./landing.css";
import "./landing-pro.css";
import "./design-system.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("No se encontró el contenedor raíz del panel interno.");
}

document.title = "Acceso interno";
createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
