// Archivo: mobile/src/presentation/utils/ValidarPublicacionViaje.ts
import { contarCaracteresAlfanumericosUnicode } from './TextoUnicode';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import { normalizarLocalidad } from '../../core/utils/localidad';

export type TipoExtremoPublicacion = 'lugar' | 'evento';

interface DatosRutaPublicacion {
  fechaDia: string;
  horaSalida: string;
  origenTipo: TipoExtremoPublicacion;
  destinoTipo: TipoExtremoPublicacion;
  origenLocalidad: LocalidadArgentina | null;
  destinoLocalidad: LocalidadArgentina | null;
  origenDireccion?: string;
  destinoDireccion?: string;
  origenEvento: Evento | null;
  destinoEvento: Evento | null;
}

interface DatosPrecioPublicacion {
  asientos: string;
  precio: string;
  monedaDecimales?: number;
  metodosPagoSeleccionados: string[];
}

interface DatosCondicionesPublicacion {
  aceptaMascotas: boolean;
  condicionesMascotas: string;
  aceptaBebes: boolean;
  condicionesBebes: string;
}

export type ErroresPublicacion = Record<string, string>;

export function mismaRutaPublicacion(datos: Pick<
  DatosRutaPublicacion,
  'origenTipo' | 'destinoTipo' | 'origenLocalidad' | 'destinoLocalidad'
  | 'origenDireccion' | 'destinoDireccion' | 'origenEvento' | 'destinoEvento'
>): boolean {
  if (datos.origenTipo !== datos.destinoTipo) return false;
  if (datos.origenTipo === 'lugar') {
    return Boolean(
      datos.origenLocalidad
      && datos.destinoLocalidad
      && normalizarLocalidad(datos.origenLocalidad.etiqueta) === normalizarLocalidad(datos.destinoLocalidad.etiqueta)
      && Boolean(datos.origenDireccion?.trim())
      && Boolean(datos.destinoDireccion?.trim())
      && normalizarLocalidad(datos.origenDireccion) === normalizarLocalidad(datos.destinoDireccion),
    );
  }
  return Boolean(
    datos.origenEvento
    && datos.destinoEvento
    && datos.origenEvento.id === datos.destinoEvento.id,
  );
}

function fechaArgentina(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const obtener = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  return `${obtener('year')}-${obtener('month')}-${obtener('day')}`;
}

export function validarRutaPublicacion(
  datos: DatosRutaPublicacion,
  ahora = new Date(),
): ErroresPublicacion {
  const errores: ErroresPublicacion = {};
  if (!datos.fechaDia) {
    errores.fecha = 'Elegí el día de salida.';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fechaDia)
    || Number.isNaN(Date.parse(`${datos.fechaDia}T00:00:00Z`))
    || new Date(`${datos.fechaDia}T00:00:00Z`).toISOString().slice(0, 10) !== datos.fechaDia) {
    errores.fecha = 'La fecha de salida no es válida.';
  } else if (datos.fechaDia < fechaArgentina(ahora)) {
    errores.fecha = 'La fecha de salida no puede ser anterior a hoy.';
  }
  const horaValida = /^([01]\d|2[0-3]):[0-5]\d$/.test(datos.horaSalida);
  if (!horaValida) {
    errores.hora = 'Ingresá una hora válida en formato 24 horas.';
  } else if (datos.fechaDia === fechaArgentina(ahora)) {
    const partesHora = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Argentina/Cordoba',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(ahora);
    const horaActual = `${partesHora.find(parte => parte.type === 'hour')?.value ?? '00'}:${partesHora.find(parte => parte.type === 'minute')?.value ?? '00'}`;
    if (datos.horaSalida <= horaActual) {
      errores.hora = 'La hora de salida debe ser posterior a la hora actual.';
    }
  }
  if (datos.origenTipo === 'lugar' && !datos.origenLocalidad) {
    errores.origen = 'Elegí una localidad de las sugerencias.';
  }
  if (datos.origenTipo === 'lugar' && datos.origenLocalidad && !datos.origenDireccion?.trim()) {
    errores.origenDireccion = 'Elegí el punto exacto en el mapa.';
  }
  if (datos.origenTipo === 'evento' && !datos.origenEvento) {
    errores.origen = 'Seleccioná el evento de salida.';
  }
  if (datos.destinoTipo === 'lugar' && !datos.destinoLocalidad) {
    errores.destino = 'Elegí una localidad de las sugerencias.';
  }
  if (datos.destinoTipo === 'lugar' && datos.destinoLocalidad && !datos.destinoDireccion?.trim()) {
    errores.destinoDireccion = 'Elegí el punto exacto en el mapa.';
  }
  if (datos.destinoTipo === 'evento' && !datos.destinoEvento) {
    errores.destino = 'Seleccioná el evento de llegada.';
  }
  if (mismaRutaPublicacion(datos)) {
    errores.origen = 'El origen y el destino deben ser distintos.';
    errores.destino = 'El origen y el destino deben ser distintos.';
  }
  return errores;
}

export function validarPrecioPublicacion(datos: DatosPrecioPublicacion): ErroresPublicacion {
  const errores: ErroresPublicacion = {};
  const cantidad = Number(datos.asientos);
  const costo = Number(datos.precio);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 60) {
    errores.asientos = 'Ingresá entre 1 y 60 lugares para pasajeros.';
  }
  const decimalesPermitidos = Number.isInteger(datos.monedaDecimales)
    ? Math.max(0, Math.min(4, datos.monedaDecimales as number))
    : 2;
  const parteDecimal = datos.precio.split('.')[1] ?? '';
  const decimalesIngresados = parteDecimal.length;
  if (!datos.precio.trim() || !Number.isFinite(costo) || costo < 0 || costo > 10000000) {
    errores.precio = 'Ingresá un precio válido entre 0 y 10.000.000 por asiento.';
  } else if (decimalesIngresados > decimalesPermitidos) {
    errores.precio = `Esta moneda admite hasta ${decimalesPermitidos} decimales por asiento.`;
  }
  if (datos.metodosPagoSeleccionados.length === 0) {
    errores.pago = 'Elegí al menos una forma de pago.';
  }
  return errores;
}

export function validarCondicionesPublicacion(
  datos: DatosCondicionesPublicacion,
): ErroresPublicacion {
  const errores: ErroresPublicacion = {};
  if (datos.aceptaMascotas && contarCaracteresAlfanumericosUnicode(datos.condicionesMascotas) < 3) {
    errores.mascotas = 'Describí qué mascotas aceptás y cómo deben viajar (al menos 3 letras o números).';
  }
  if (datos.aceptaBebes && contarCaracteresAlfanumericosUnicode(datos.condicionesBebes) < 3) {
    errores.bebes = 'Indicá cómo coordinar el espacio y el sistema de retención infantil (al menos 3 letras o números).';
  }
  return errores;
}

export function validarPublicacionCompleta(
  ruta: DatosRutaPublicacion,
  precio: DatosPrecioPublicacion,
  condiciones: DatosCondicionesPublicacion,
): ErroresPublicacion {
  return {
    ...validarRutaPublicacion(ruta),
    ...validarPrecioPublicacion(precio),
    ...validarCondicionesPublicacion(condiciones),
  };
}

export function calcularReferenciaPrecio(
  precios: number[],
): { mediana: number; cantidad: number } | null {
  const validos = precios
    .filter(valor => Number.isFinite(valor) && valor > 0 && valor <= 10000000)
    .sort((a, b) => a - b);
  if (validos.length === 0) return null;

  const medio = Math.floor(validos.length / 2);
  const mediana = validos.length % 2
    ? validos[medio]
    : (validos[medio - 1] + validos[medio]) / 2;
  return {
    mediana: Math.round((mediana + Number.EPSILON) * 100) / 100,
    cantidad: validos.length,
  };
}
