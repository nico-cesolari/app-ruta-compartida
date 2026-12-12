// Archivo: web/src/components/ErrorBoundary.tsx
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  componentStack: string;
}

/** Evita una pantalla vacía y conserva el diagnóstico del error de render. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error): State {
    return { error, componentStack: "" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const componentStack = info.componentStack || "";
    this.setState({ componentStack });
    console.error("Error inesperado al mostrar Ruta Compartida Web:", error, componentStack);
  }

  render() {
    const error = this.state.error;
    if (!error) return this.props.children;

    return (
      <main
        role="alert"
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          color: "#17243B",
          background: "#F6F4F0",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <section
          style={{
            width: "min(560px, 100%)",
            padding: "30px 28px",
            border: "1px solid #E7E2D9",
            borderRadius: 18,
            background: "#FFFFFF",
            boxShadow: "0 18px 55px rgba(22, 34, 55, .08)",
          }}
        >
          <span style={{ color: "#C45D18", fontSize: 11, fontWeight: 800, letterSpacing: 1.2 }}>
            RUTA COMPARTIDA · PANEL INTERNO
          </span>
          <h1 style={{ margin: "12px 0 8px", fontSize: 23, lineHeight: 1.25 }}>
            No pudimos mostrar el dashboard
          </h1>
          <p style={{ margin: "0 0 12px", color: "#667085", fontSize: 14, lineHeight: 1.65 }}>
            Ocurrió un error al representar esta vista. El detalle técnico queda disponible para identificar el componente responsable.
          </p>
          <pre
            style={{
              maxHeight: 150,
              overflow: "auto",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              padding: 12,
              borderRadius: 8,
              background: "#F7F8FA",
              color: "#344054",
              fontSize: 12,
              lineHeight: 1.5,
            }}
          >
            {error.name}: {error.message || "Error sin mensaje"}
          </pre>
          {this.state.componentStack ? (
            <details style={{ margin: "0 0 18px", color: "#667085", fontSize: 12 }}>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>Ver componente que falló</summary>
              <pre style={{ maxHeight: 180, overflow: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {this.state.componentStack}
              </pre>
            </details>
          ) : null}
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: 44,
              padding: "0 18px",
              border: 0,
              borderRadius: 10,
              color: "#FFFFFF",
              background: "#E97A24",
              fontSize: 13,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
        </section>
      </main>
    );
  }
}
