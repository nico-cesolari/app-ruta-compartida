// Archivo: mobile/src/modules/reservas/application/PrepararDatosSolicitudReserva.ts
// ¿Para qué sirve? Prepara los datos del formulario de solicitud de reserva para enviarlos a la API.
// ¿Qué hace? Ofrece validaciones inmediatas de UX y transforma los borradores de pantalla; el backend vuelve a validar todas las reglas de negocio.

import { calcularEdadDesdeISO } from '../../../core/utils/fechaNacimiento';
import type { Ride } from '../../viajes';
import {
  fechaVisibleAFechaNacimiento,
  identidadPasajeroBorrador,
  type PasajeroReservaBorrador,
} from './PasajerosReserva';
import type { AcompanantesReserva, MotivoViajeReserva, PasajeroReserva, SolicitudReservaDatos } from '../domain/SolicitudReserva';

export interface EntradaPrepararDatosSolicitudReserva {
  viaje: Pick<Ride, 'id' | 'aceptaMascotas' | 'aceptaBebes'>;
  asientosIds: string[];
  pasajeros: PasajeroReservaBorrador[];
  motivoViaje: MotivoViajeReserva | null;
  detalleMotivoViaje: string;
  viajaConMascota: boolean;
  detalleMascotas: string;
  viajaConBebe: boolean;
  detalleBebes: string;
  confirmoCondicionesBebe: boolean;
}

export type ResultadoPrepararDatosSolicitudReserva =
  | { ok: false; mensaje: string }
  | {
      ok: true;
      datos: SolicitudReservaDatos;
      pasajerosParaGuardar: Omit<PasajeroReserva, 'metodo_pago'>[];
    };

/** Valida reglas del formulario y traduce borradores de UI al contrato de solicitud del dominio. */
export function prepararDatosSolicitudReserva(
  entrada: EntradaPrepararDatosSolicitudReserva,
): ResultadoPrepararDatosSolicitudReserva {
  const {
    viaje, asientosIds, pasajeros, motivoViaje, detalleMotivoViaje, viajaConMascota, detalleMascotas,
    viajaConBebe, detalleBebes, confirmoCondicionesBebe,
  } = entrada;
  const asientosNormalizados = asientosIds.map(id =>
    typeof id === 'string' ? id.trim() : '',
  );
  if (asientosNormalizados.some(id => !id)) {
    return { ok: false, mensaje: 'Hay asientos inválidos. Volvé a seleccionarlos antes de continuar.' };
  }
  if (new Set(asientosNormalizados).size !== asientosNormalizados.length) {
    return { ok: false, mensaje: 'Hay asientos repetidos en tu selección. Revisá los lugares elegidos.' };
  }
  const cantidad = asientosNormalizados.length;

  // RN-022: La reserva debe seleccionar al menos un asiento. (Validación de UX; el backend vuelve a validar esta regla.)
  if (cantidad < 1) return { ok: false, mensaje: 'Elegí al menos un asiento para continuar.' };
  if (!motivoViaje) return { ok: false, mensaje: 'Seleccioná el motivo de tu viaje para continuar.' };
  if (motivoViaje === 'otro' && detalleMotivoViaje.trim().length < 3) {
    return { ok: false, mensaje: 'Contanos cuál es el motivo de tu viaje (al menos 3 caracteres).' };
  }
  // RN-063: El pasajero solo puede incluir mascotas si el conductor las acepta en ese viaje. (Validación de UX; el backend vuelve a validar esta regla.)
  if (viajaConMascota && !viaje.aceptaMascotas) {
    return { ok: false, mensaje: 'Este conductor no acepta mascotas en este viaje.' };
  }
  // RN-063: La solicitud debe describir la mascota y las condiciones de su traslado. (Validación de UX; el backend vuelve a validar esta regla.)
  if (viajaConMascota && detalleMascotas.trim().length < 3) {
    return { ok: false, mensaje: 'Describí el tipo o tamaño de la mascota y cómo viajará.' };
  }
  // RN-063: El pasajero solo puede incluir bebés si el conductor los acepta en ese viaje. (Validación de UX; el backend vuelve a validar esta regla.)
  if (viajaConBebe && !viaje.aceptaBebes) {
    return { ok: false, mensaje: 'Este conductor no acepta bebés en este viaje.' };
  }
  // RN-063: El pasajero debe confirmar que coordinó espacio y sistema de retención infantil con el conductor. (Validación de UX; el backend vuelve a validar esta regla.)
  if (viajaConBebe && !confirmoCondicionesBebe) {
    return { ok: false, mensaje: 'Confirmá que coordinaste con el conductor el espacio y el sistema de retención infantil adecuado.' };
  }
  const pasajerosSeleccionados = pasajeros.slice(0, cantidad);
  // RN-061: Debe completarse la identificación de cada pasajero asignado a los asientos solicitados. (Validación de UX; el backend vuelve a validar esta regla.)
  if (pasajerosSeleccionados.length !== cantidad) {
    return { ok: false, mensaje: 'Elegí quién ocupa cada asiento.' };
  }

  const indiceSinPersona = pasajerosSeleccionados.findIndex(pasajero => pasajero.modo === 'ninguno');
  // RN-061: No puede quedar un asiento reservado sin una persona asignada. (Validación de UX; el backend vuelve a validar esta regla.)
  if (indiceSinPersona >= 0) {
    return { ok: false, mensaje: `Elegí una persona para el asiento ${indiceSinPersona + 1}.` };
  }
  const indiceSinAmigo = pasajerosSeleccionados.findIndex(
    pasajero => pasajero.modo === 'amigos' && !pasajero.usuario_id,
  );
  // RN-061: Si se reserva para un amigo, debe identificarse la cuenta de ese amigo. (Validación de UX; el backend vuelve a validar esta regla.)
  if (indiceSinAmigo >= 0) {
    return { ok: false, mensaje: `Elegí un amigo para el pasajero ${indiceSinAmigo + 1}.` };
  }
  const indiceSinPago = pasajerosSeleccionados.findIndex(pasajero => !pasajero.metodoPago);
  // RN-064: Cada pasajero debe tener seleccionado un método de pago para su plaza. (Validación de UX; el backend vuelve a validar esta regla.)
  if (indiceSinPago >= 0) {
    return { ok: false, mensaje: `Elegí el método de pago del pasajero ${indiceSinPago + 1}.` };
  }

  const pasajerosApi: PasajeroReserva[] = [];
  const pasajerosParaGuardar: Omit<PasajeroReserva, 'metodo_pago'>[] = [];
  for (let i = 0; i < pasajerosSeleccionados.length; i += 1) {
    const pasajero = pasajerosSeleccionados[i];
    const identidadActual = identidadPasajeroBorrador(pasajero);
    // RN-061: La misma identidad no puede asignarse a más de un asiento en la solicitud. (Validación de UX; el backend vuelve a validar esta regla.)
    if (identidadActual && pasajerosSeleccionados
      .slice(0, i)
      .some(otro => identidadPasajeroBorrador(otro) === identidadActual)) {
      return {
        ok: false,
        mensaje: `${[pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ') || 'Esa persona'} ya está asignada a otro asiento. Elegí una persona diferente.`,
      };
    }
    if (pasajero.usuario_id) {
      pasajerosApi.push({
        usuario_id: pasajero.usuario_id,
        nombre: pasajero.nombre.trim() || 'Pasajero',
        apellido: pasajero.apellido.trim(),
        metodo_pago: pasajero.metodoPago,
      });
      continue;
    }

    const fechaNacimiento = fechaVisibleAFechaNacimiento(pasajero.fechaNacimientoTexto);
    const edadPasajero = calcularEdadDesdeISO(fechaNacimiento);
    // RN-061: Un pasajero sin cuenta debe declarar sus datos personales y tener entre 18 y 99 años. (Validación de UX; el backend vuelve a validar esta regla.)
    if (pasajero.nombre.trim().length < 2 || pasajero.apellido.trim().length < 2
      || !fechaNacimiento || edadPasajero === null || edadPasajero < 18 || edadPasajero >= 100
      || !pasajero.nacionalidad.trim() || !pasajero.genero) {
      const errorEdad = edadPasajero !== null && edadPasajero < 18
        ? 'El pasajero debe tener al menos 18 años.'
        : edadPasajero !== null && edadPasajero >= 100
          ? 'La edad máxima permitida es de 99 años.'
          : `Completá nombre, apellido, una fecha de nacimiento válida, nacionalidad y género del pasajero ${i + 1}.`;
      return { ok: false, mensaje: errorEdad };
    }

    const pasajeroCargado: PasajeroReserva = {
      nombre: pasajero.nombre.trim(),
      apellido: pasajero.apellido.trim(),
      fecha_nacimiento: fechaNacimiento,
      nacionalidad: pasajero.nacionalidad.trim(),
      genero: pasajero.genero,
      metodo_pago: pasajero.metodoPago,
    };
    pasajerosApi.push(pasajeroCargado);
    if (pasajero.modo === 'cargar' && !pasajero.pasajeroGuardadoId && pasajero.guardarEnProximos) {
      pasajerosParaGuardar.push({
        nombre: pasajeroCargado.nombre,
        apellido: pasajeroCargado.apellido,
        fecha_nacimiento: pasajeroCargado.fecha_nacimiento,
        nacionalidad: pasajeroCargado.nacionalidad,
        genero: pasajeroCargado.genero,
      });
    }
  }

  const acompanantes: AcompanantesReserva = {
    viaja_con_mascota: viajaConMascota,
    cantidad_mascotas: viajaConMascota ? 1 : 0,
    detalle_mascotas: viajaConMascota ? detalleMascotas.trim() : '',
    viaja_con_bebe: viajaConBebe,
    cantidad_bebes: viajaConBebe ? 1 : 0,
    detalle_bebes: viajaConBebe ? detalleBebes.trim() : '',
    confirmo_condiciones_bebe: viajaConBebe && confirmoCondicionesBebe,
  };

  return {
    ok: true,
    datos: {
      viajeId: viaje.id,
      cantidadAsientos: cantidad,
      motivoViaje,
      detalleMotivoViaje: motivoViaje === 'otro' ? detalleMotivoViaje.trim() : '',
      metodoPago: pasajerosApi[0]?.metodo_pago ?? undefined,
      asientosIds: asientosNormalizados,
      pasajeros: pasajerosApi,
      acompanantes,
    },
    pasajerosParaGuardar,
  };
}
