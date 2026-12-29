// Archivo: mobile/src/presentation/components/errors/ErrorBoundaryAplicacion.tsx
/**
 * Aísla errores de renderizado para que una pantalla dañada no cierre la aplicación.
 * No registra mensajes, props ni datos del usuario.
 */
import React from 'react';
import { TarjetaErrorPantalla } from './TarjetaErrorPantalla';

interface Props {
  children: React.ReactNode;
}

interface State {
  fallido: boolean;
  version: number;
}

export class ErrorBoundaryAplicacion extends React.Component<Props, State> {
  state: State = { fallido: false, version: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { fallido: true };
  }

  componentDidCatch(): void {
    // La telemetría externa se mantiene desacoplada; nunca volcamos datos o props al log.
    if (__DEV__) console.warn('[App] Se aisló un error de renderizado.');
  }

  private reintentar = (): void => {
    this.setState(estado => ({
      fallido: false,
      version: estado.version + 1,
    }));
  };

  render(): React.ReactNode {
    if (this.state.fallido) {
      return (
        <TarjetaErrorPantalla
          etiqueta="RUTA COMPARTIDA"
          titulo="Tuvimos un problema inesperado"
          detalle="La aplicación sigue disponible. Podés volver a intentar abrir la pantalla."
          accion="Reintentar"
          onAccion={this.reintentar}
        />
      );
    }

    return <React.Fragment key={this.state.version}>{this.props.children}</React.Fragment>;
  }
}
