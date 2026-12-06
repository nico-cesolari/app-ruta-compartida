// Archivo: mobile/src/presentation/components/reservas/TiposPasoPasajerosReserva.ts
// ¿Para qué sirve? Define los contratos entre el paso de pasajeros y sus subcomponentes.
// ¿Qué hace? Tipifica datos de asiento, selección de persona, formulario y pago.

import type { Dispatch, SetStateAction } from 'react';
import type { PasajeroGuardadoDto } from '../../../data/datasources/ViajesApi';
import type { AmigoReservaDto as AmigoDto } from '../../../modules/amigos/domain/Amistad';
import type { User } from '../../../modules/identidad';
import type { PasajeroReservaBorrador } from '../../../modules/reservas';

export interface PasoPasajerosReservaProps {
  cantidadSeleccionada: number;
  pasajeros: PasajeroReservaBorrador[];
  numerosAsientos: Map<string, number>;
  asientosSeleccionados: string[];
  usuario: User | null;
  amigos: AmigoDto[];
  pasajerosGuardados: PasajeroGuardadoDto[];
  cargandoAcompanantes: boolean;
  mismoMetodoPagoParaTodos: boolean;
  setMismoMetodoPagoParaTodos: Dispatch<SetStateAction<boolean>>;
  metodosPagoDisponibles: string[];
  enviando: boolean;
  editarPasajero: (indice: number, cambios: Partial<PasajeroReservaBorrador>) => void;
  cambiarModoPasajero: (indice: number, modo: 'amigos' | 'cargar') => void;
  seleccionarYo: (indice: number) => void;
  seleccionarAmigo: (indice: number, amigo: AmigoDto) => void;
  seleccionarGuardado: (indice: number, pasajero: PasajeroGuardadoDto) => void;
  identidadBorrador: (pasajero: PasajeroReservaBorrador) => string | null;
  identidadGuardada: (pasajero: PasajeroGuardadoDto) => string | null;
  formatearFechaNacimiento: (valor: string) => string;
  validarFechaNacimiento: (valor: string) => string | null;
  etiquetaMetodoPago: (metodo: string) => string;
  cambiarMetodoPago: (indice: number, metodo: string, aplicarATodos: boolean) => void;
}

export interface TarjetaPasajeroReservaProps
  extends Omit<PasoPasajerosReservaProps, 'cantidadSeleccionada' | 'numerosAsientos' | 'asientosSeleccionados' | 'setMismoMetodoPagoParaTodos'> {
  pasajero: PasajeroReservaBorrador;
  indice: number;
  numeroAsiento: number;
}

export type SelectorFuentePasajeroProps = Pick<
  TarjetaPasajeroReservaProps,
  | 'pasajero'
  | 'indice'
  | 'pasajeros'
  | 'usuario'
  | 'amigos'
  | 'cargandoAcompanantes'
  | 'cambiarModoPasajero'
  | 'seleccionarYo'
  | 'seleccionarAmigo'
  | 'identidadBorrador'
>;

export type FormularioDatosPasajeroProps = Pick<
  TarjetaPasajeroReservaProps,
  | 'pasajero'
  | 'indice'
  | 'pasajeros'
  | 'pasajerosGuardados'
  | 'identidadBorrador'
  | 'identidadGuardada'
  | 'seleccionarGuardado'
  | 'editarPasajero'
  | 'formatearFechaNacimiento'
  | 'validarFechaNacimiento'
>;

export type SelectorMetodoPagoProps = Pick<
  TarjetaPasajeroReservaProps,
  | 'pasajero'
  | 'indice'
  | 'metodosPagoDisponibles'
  | 'etiquetaMetodoPago'
  | 'enviando'
  | 'cambiarMetodoPago'
> & {
  mismoMetodoPagoParaTodos: boolean;
};
