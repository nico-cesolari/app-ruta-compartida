// Archivo: mobile/src/modules/reservas/application/PasajerosReserva.ts
import { calcularEdadDesdeISO, fechaNacimientoVisibleAISO } from '../../../core/utils/fechaNacimiento';

export interface PasajeroReservaBorrador {
  clave: string;
  usuario_id: string | null;
  nombre: string;
  apellido: string;
  fechaNacimientoTexto: string;
  nacionalidad: string;
  genero: string;
  tieneCuenta: boolean;
  modo: 'ninguno' | 'yo' | 'amigos' | 'cargar';
  pasajeroGuardadoId: string | null;
  guardarEnProximos: boolean;
  metodoPago: 'efectivo' | 'transferencia' | 'mercadopago' | null;
}

export interface PasajeroIdentificable {
  usuario_id?: string | null;
  nombre_completo?: string | null;
  nombre: string;
  apellido: string;
  fecha_nacimiento?: string | null;
}

export function separarNombreCompleto(valor?: string | null): { nombre: string; apellido: string } {
  const partes = (valor ?? '').trim().split(/\s+/).filter(Boolean);
  return { nombre: partes[0] ?? '', apellido: partes.slice(1).join(' ') };
}

export function fechaNacimientoAFechaVisible(valor?: string | null): string {
  if (!valor) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function fechaVisibleAFechaNacimiento(valor: string): string | null {
  return fechaNacimientoVisibleAISO(valor);
}

export function validarFechaNacimientoVisible(valor: string): string | null {
  if (!valor.trim()) return null;
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor.trim())) {
    return 'Usá el formato DD/MM/AAAA. Por ejemplo: 24/08/1995.';
  }
  const iso = fechaNacimientoVisibleAISO(valor);
  if (!iso) return 'La fecha no es válida. Revisá el día, el mes y el año.';
  const edad = calcularEdadDesdeISO(iso);
  if (edad === null) return 'Ingresá una fecha de nacimiento válida.';
  // RN-061: Los pasajeros sin cuenta deben tener entre 18 y 99 años. (Validación de UX; el backend vuelve a validar esta regla.)
  if (edad < 18 || edad >= 100) return 'El pasajero debe tener entre 18 y 99 años.';
  return null;
}

export function claveIdentidadPasajero(
  usuarioId: string | null | undefined,
  nombreCompleto: string,
  fechaNacimiento: string | null | undefined,
): string | null {
  const id = usuarioId?.trim();
  if (id) return 'cuenta:' + id;
  const nombre = nombreCompleto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR')
    .replace(/\s+/g, ' ')
    .trim();
  const fecha = fechaNacimiento?.trim();
  return nombre && fecha ? 'externo:' + nombre + ':' + fecha : null;
}

export function identidadPasajeroBorrador(pasajero: PasajeroReservaBorrador): string | null {
  return claveIdentidadPasajero(
    pasajero.usuario_id,
    [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' '),
    fechaVisibleAFechaNacimiento(pasajero.fechaNacimientoTexto),
  );
}

export function identidadPasajeroDto(pasajero: PasajeroIdentificable): string | null {
  return claveIdentidadPasajero(
    pasajero.usuario_id,
    pasajero.nombre_completo || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' '),
    pasajero.fecha_nacimiento,
  );
}

export function pasajeroReservaCompleto(pasajero: PasajeroReservaBorrador): boolean {
  if (pasajero.modo === 'yo' || pasajero.modo === 'amigos') {
    return Boolean(pasajero.usuario_id);
  }
  if (pasajero.modo !== 'cargar') return false;
  if (pasajero.pasajeroGuardadoId) return true;
  const fecha = fechaVisibleAFechaNacimiento(pasajero.fechaNacimientoTexto);
  const edad = calcularEdadDesdeISO(fecha);
  return pasajero.nombre.trim().length >= 2
    && pasajero.apellido.trim().length >= 2
    && edad !== null
    && edad >= 18
    && edad < 100
    && Boolean(pasajero.nacionalidad.trim())
    && Boolean(pasajero.genero);
}
