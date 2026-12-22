// Archivo: mobile/src/presentation/components/errors/ErrorBoundaryNotificaciones.tsx
/**
 * Aísla fallos de renderizado de la bandeja para que no desmonten la aplicación completa.
 */
import React from 'react';
import { TarjetaErrorPantalla } from './TarjetaErrorPantalla';

interface Props {
  children: React.ReactNode;
  onVolver: () => void;
}

interface State {
  fallo: boolean;
}

export class ErrorBoundaryNotificaciones extends React.Component<Props, State> {
  state: State = { fallo: false };

  static getDerivedStateFromError(): State {
    return { fallo: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Notificaciones] Fallo al renderizar la bandeja:', error, info.componentStack);
  }

  render() {
    if (!this.state.fallo) return this.props.children;

    return (
      <TarjetaErrorPantalla
        etiqueta="NOTIFICACIONES"
        titulo="No pudimos abrir esta pantalla"
        detalle="Ocurrió un problema al mostrar las notificaciones. La aplicación sigue disponible."
        accion="Volver al inicio"
        onAccion={this.props.onVolver}
      />
    );
  }
}
