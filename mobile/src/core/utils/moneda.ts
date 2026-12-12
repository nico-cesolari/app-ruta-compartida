// Archivo: mobile/src/core/utils/moneda.ts
/**
 * Registro de adaptadores de presentación monetaria de Ruta Compartida.
 *
 * El backend entrega la moneda ISO persistida en cada viaje/paquete/cobro.
 * La moneda activa solo aplica a operaciones nuevas; la presentación usa
 * siempre el código histórico recibido desde la API.
 */
export interface AdaptadorMoneda {
  readonly codigo: string;
  readonly decimales: number;
  readonly nombre?: string;
  readonly simbolo?: string;
  readonly incrementoSugerido?: number;
  formatear(importe: number): string;
}

const adaptadorPesoArgentino: AdaptadorMoneda = {
  codigo: 'ARS',
  nombre: 'Peso argentino',
  simbolo: '$',
  decimales: 2,
  incrementoSugerido: 500,
  formatear(importe) {
    const valor = Number.isFinite(importe) ? importe : 0;
    const numero = new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: this.decimales,
    }).format(valor);
    return '$' + numero;
  },
};

const adaptadores: Record<string, AdaptadorMoneda> = {
  ARS: adaptadorPesoArgentino,
};

/**
 * Registra un adapter explícito para una moneda adicional.
 * El formato y la precisión quedan encapsulados en la implementación.
 */
export function registrarAdaptadorMoneda(adaptador: AdaptadorMoneda): void {
  const codigo = String(adaptador?.codigo ?? '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(codigo)) {
    throw new Error('El código de moneda debe tener tres letras ISO 4217.');
  }
  if (
    !Number.isInteger(adaptador.decimales) ||
    adaptador.decimales < 0 ||
    adaptador.decimales > 4
  ) {
    throw new Error('La precisión de la moneda debe ser un entero entre 0 y 4.');
  }
  if (typeof adaptador.formatear !== 'function') {
    throw new Error('El adaptador debe implementar formatear(importe).');
  }
  if (
    adaptador.incrementoSugerido !== undefined &&
    (!Number.isFinite(adaptador.incrementoSugerido) || adaptador.incrementoSugerido <= 0)
  ) {
    throw new Error('El incremento sugerido debe ser un número positivo.');
  }

  adaptadores[codigo] = {
    codigo,
    decimales: adaptador.decimales,
    nombre: adaptador.nombre,
    simbolo: adaptador.simbolo,
    incrementoSugerido: adaptador.incrementoSugerido,
    formatear: adaptador.formatear.bind(adaptador),
  };
}

export function obtenerAdaptadorMoneda(codigo: string = 'ARS'): AdaptadorMoneda {
  const clave = String(codigo ?? '').trim().toUpperCase();
  const adaptador = adaptadores[clave];
  if (!adaptador) {
    throw new Error('No hay un adaptador de presentación para la moneda ' + clave + '.');
  }
  return adaptador;
}

export function formatearImporte(importe: number, codigo: string = 'ARS'): string {
  return obtenerAdaptadorMoneda(codigo).formatear(importe);
}
