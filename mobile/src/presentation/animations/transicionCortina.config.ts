// Archivo: mobile/src/presentation/animations/transicionCortina.config.ts
// Para qué sirve: centraliza colores y tiempos de la transición.
// Qué hace: permite ajustar la animación desde un solo lugar.

import { COLOR_MARCA } from '../../core/theme/marca';

export const TRANSICION_CORTINA = {
  colorFondo: '#FFF4E6',
  // Es el mismo naranja que usa el pin: así el pin se funde con la cortina
  // sin dejar una silueta de otro tono.
  colorCortina: COLOR_MARCA,
  // Color del pin cuando la cortina lo cubre (sus puntos usan colorCortina).
  colorMarcaSobreCortina: '#FFFFFF',
  centroMarcaVertical: 0.43,

  // 1) Aparición del pin: 440 ms.
  escalaInicialMarca: 0.6,
  escalaMaximaMarca: 1.08,
  escalaFinalMarca: 1,
  duracionPopInicial: 260,
  duracionPopFinal: 180,

  // Si Home tarda en estar listo, el pin "respira" y, como máximo,
  // se espera este tiempo antes de continuar igual.
  escalaRespiracion: 1.06,
  duracionRespiracion: 520,
  esperaMaximaDatos: 4000,

  // 2) La cortina crece desde el pin hasta cubrir la pantalla: 560 ms.
  duracionExpansion: 560,
  retrasoCambioMarca: 120,
  duracionCambioMarca: 160,

  // 3) La cortina se disuelve sobre Home: 380 ms.
  //    Home empieza a entrar 100 ms antes de que termine la expansión.
  duracionDesvanecimiento: 380,
  solapamientoDesvanecimiento: 100,
  escalaSalidaMarca: 1.25,

  // Accesibilidad.
  duracionMovimientoReducido: 200,

  // 4) Entrada de Home.
  duracionEncabezado: 420,
  duracionBloque: 540,
  separacionBloques: 90,
  desplazamientoBloque: 14,
} as const;