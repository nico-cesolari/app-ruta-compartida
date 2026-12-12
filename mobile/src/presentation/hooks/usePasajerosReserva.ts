// Archivo: mobile/src/presentation/hooks/usePasajerosReserva.ts
import { useCallback, useState } from 'react';
import type { PasajeroGuardadoDto } from '../../data/datasources/ViajesApi';
import type { AmigoReservaDto as AmigoDto } from '../../modules/amigos/domain/Amistad';
import {
  fechaNacimientoAFechaVisible,
  identidadPasajeroBorrador,
  identidadPasajeroDto,
  separarNombreCompleto,
  type PasajeroReservaBorrador,
} from '../../modules/reservas';

type MetodoPago = 'efectivo' | 'transferencia' | 'mercadopago';

interface UsuarioReserva {
  googleId: string;
  nombre: string;
  fechaNacimiento?: string | null;
}

interface OpcionesPasajerosReserva {
  usuario: UsuarioReserva | null;
  metodoPagoPreferido: MetodoPago;
  setMetodoPagoPreferido: (metodo: MetodoPago) => void;
  metodosPagoDisponibles: string[];
  mostrarErrorValidacion: (mensaje: string) => void;
}

/** Administra pasajeros, identidades únicas y métodos de pago por asiento en una reserva. */
export function usePasajerosReserva({
  usuario,
  metodoPagoPreferido,
  setMetodoPagoPreferido,
  metodosPagoDisponibles,
  mostrarErrorValidacion,
}: OpcionesPasajerosReserva) {
  const [pasajerosReserva, setPasajerosReserva] = useState<PasajeroReservaBorrador[]>([]);

  const crearBorradorPasajero = useCallback((indice: number): PasajeroReservaBorrador => ({
    clave: `pasajero-${indice}`,
    usuario_id: null,
    nombre: '',
    apellido: '',
    fechaNacimientoTexto: '',
    nacionalidad: '',
    genero: '',
    tieneCuenta: false,
    modo: 'ninguno',
    pasajeroGuardadoId: null,
    guardarEnProximos: false,
    metodoPago: metodosPagoDisponibles.includes(metodoPagoPreferido) ? metodoPagoPreferido : null,
  }), [metodoPagoPreferido, metodosPagoDisponibles]);

  const editarPasajeroReserva = useCallback((indice: number, cambios: Partial<PasajeroReservaBorrador>) => {
    if (cambios.metodoPago) setMetodoPagoPreferido(cambios.metodoPago);
    setPasajerosReserva(actuales => actuales.map((pasajero, i) =>
      i === indice ? { ...pasajero, ...cambios } : pasajero,
    ));
  }, [setMetodoPagoPreferido]);

  const cambiarModoPasajero = useCallback((indice: number, modo: 'amigos' | 'cargar') => {
    setPasajerosReserva(actuales => actuales.map((actual, i) => i !== indice ? actual : {
      ...crearBorradorPasajero(i),
      clave: actual.clave,
      modo,
      metodoPago: actual.metodoPago,
    }));
  }, [crearBorradorPasajero]);

  const seleccionarYoComoPasajero = useCallback((indice: number) => {
    if (!usuario) return;
    const usuarioId = usuario.googleId;
    if (pasajerosReserva.some((otro, i) => i !== indice && identidadPasajeroBorrador(otro) === 'cuenta:' + usuarioId)) {
      mostrarErrorValidacion('Ya asignaste tu perfil a otro asiento. Elegí una persona diferente.');
      return;
    }
    const nombre = separarNombreCompleto(usuario.nombre);
    setPasajerosReserva(actuales => actuales.map((actual, i) => i !== indice ? actual : {
      ...crearBorradorPasajero(i),
      clave: actual.clave,
      modo: 'yo',
      usuario_id: usuarioId,
      nombre: nombre.nombre,
      apellido: nombre.apellido,
      fechaNacimientoTexto: fechaNacimientoAFechaVisible(usuario.fechaNacimiento),
      tieneCuenta: true,
      metodoPago: actual.metodoPago,
    }));
  }, [usuario, pasajerosReserva, mostrarErrorValidacion, crearBorradorPasajero]);

  const seleccionarPasajeroGuardado = useCallback((indice: number, pasajero: PasajeroGuardadoDto) => {
    const identidad = identidadPasajeroDto(pasajero);
    if (identidad && pasajerosReserva.some((otro, i) => i !== indice && identidadPasajeroBorrador(otro) === identidad)) {
      mostrarErrorValidacion('Ese pasajero ya está asignado a otro asiento. Elegí una persona diferente.');
      return;
    }
    setPasajerosReserva(actuales => actuales.map((actual, i) => i !== indice ? actual : {
      ...actual,
      modo: 'cargar',
      pasajeroGuardadoId: pasajero.id,
      usuario_id: pasajero.usuario_id ?? null,
      nombre: pasajero.nombre,
      apellido: pasajero.apellido,
      fechaNacimientoTexto: fechaNacimientoAFechaVisible(pasajero.fecha_nacimiento),
      nacionalidad: pasajero.nacionalidad ?? '',
      genero: pasajero.genero ?? '',
      tieneCuenta: Boolean(pasajero.usuario_id),
      guardarEnProximos: false,
    }));
  }, [pasajerosReserva, mostrarErrorValidacion]);

  /** Cambia el método de un pasajero o sincroniza todas las plazas si está activo el modo compartido. */
  const cambiarMetodoPagoPasajero = useCallback((
    indice: number,
    metodo: string,
    aplicarATodos: boolean,
  ) => {
    const pasajero = pasajerosReserva[indice];
    if (!pasajero) return;

    const nuevoMetodo = pasajero.metodoPago === metodo
      ? null
      : metodo as PasajeroReservaBorrador['metodoPago'];

    if (aplicarATodos && nuevoMetodo) {
      setPasajerosReserva(actuales => actuales.map(actual => ({
        ...actual,
        metodoPago: nuevoMetodo,
      })));
      return;
    }

    editarPasajeroReserva(indice, { metodoPago: nuevoMetodo });
  }, [editarPasajeroReserva, pasajerosReserva, setPasajerosReserva]);

  const seleccionarAmigoComoPasajero = useCallback((indice: number, amigo: AmigoDto) => {
    if (pasajerosReserva.some((otro, i) => i !== indice && identidadPasajeroBorrador(otro) === 'cuenta:' + amigo.google_id)) {
      mostrarErrorValidacion((amigo.nombre || 'Ese amigo') + ' ya está asignado a otro asiento. Elegí otra persona.');
      return;
    }
    const nombre = separarNombreCompleto(amigo.nombre);
    setPasajerosReserva(actuales => actuales.map((actual, i) => i !== indice ? actual : {
      ...crearBorradorPasajero(i),
      clave: actual.clave,
      modo: 'amigos',
      usuario_id: amigo.google_id,
      nombre: nombre.nombre,
      apellido: nombre.apellido,
      tieneCuenta: true,
      metodoPago: actual.metodoPago,
    }));
  }, [pasajerosReserva, mostrarErrorValidacion, crearBorradorPasajero]);

  return {
    pasajerosReserva,
    setPasajerosReserva,
    crearBorradorPasajero,
    editarPasajeroReserva,
    cambiarModoPasajero,
    seleccionarYoComoPasajero,
    seleccionarPasajeroGuardado,
    seleccionarAmigoComoPasajero,
    cambiarMetodoPagoPasajero,
  };
}
