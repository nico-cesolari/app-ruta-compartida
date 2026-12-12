// Archivo: mobile/src/presentation/hooks/TiposLocalidadInicio.ts
import type { MutableRefObject } from 'react';
import type { Animated } from 'react-native';
import type { LocalidadArgentina } from '../../modules/localidades';

export interface ReferenciasLocalidadInicio {
  origenSeleccionadoRef: MutableRefObject<LocalidadArgentina | null>;
  destinoSeleccionadoRef: MutableRefObject<LocalidadArgentina | null>;
  revisionOrigenRef: MutableRefObject<number>;
  origenFueUbicacionActual: MutableRefObject<boolean>;
  origenLimpiadoManualmente: MutableRefObject<boolean>;
}

export interface AnimacionesLocalidadInicio {
  progresoRellenoOrigen: Animated.Value;
  progresoRellenoDestino: Animated.Value;
  progresoConfirmacionOrigen: Animated.Value;
  progresoConfirmacionDestino: Animated.Value;
  progresoDestinoActivado: Animated.Value;
}

export interface SecuenciaLocalidadInicio {
  secuenciaOrigenRef: MutableRefObject<boolean>;
  iniciarFlujoOrigen: () => void;
  limpiarTemporizadoresOrigen: () => void;
  completarRellenoOrigen: () => void;
  animarConfirmacionDestino: () => void;
}
