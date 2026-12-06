// Archivo: mobile/src/presentation/hooks/useFormularioBusquedaInicio.ts
// ¿Para qué sirve? Mantiene el estado del formulario de búsqueda de viajes en Inicio.
// ¿Qué hace? Expone criterios editables y deriva la validez, clave y contadores de filtros.

import { useState } from 'react';
import type { Evento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { FranjaHorarioSalida, TipoVehiculoFiltro } from '../../modules/viajes';
import { sameRoute } from '../../core/utils/localidad';

/** Fecha local inicial para evitar conversiones UTC al abrir la búsqueda. */
function fechaDeHoyLocal(): string {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return anio + '-' + mes + '-' + dia;
}

/**
 * Mantiene los criterios editables de la búsqueda de viajes.
 * Expone valores derivados para que la pantalla no replique reglas de formulario.
 */
export function useFormularioBusquedaInicio() {
  const [evento, setEvento] = useState('');
  const [eventoElegido, setEventoElegido] = useState<Evento | null>(null);
  const [fecha, setFecha] = useState(fechaDeHoyLocal);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [fechaManual, setFechaManual] = useState(false);
  const [origenSeleccionado, setOrigenSeleccionado] = useState<LocalidadArgentina | null>(null);
  const [destinoSeleccionado, setDestinoSeleccionado] = useState<LocalidadArgentina | null>(null);
  const [asientosMinimos, setAsientosMinimos] = useState('1');
  const [precioMaximo, setPrecioMaximo] = useState('');
  const [franjaHorario, setFranjaHorario] = useState<FranjaHorarioSalida | ''>('');
  const [tipoVehiculo, setTipoVehiculo] = useState<TipoVehiculoFiltro | ''>('');
  const [aceptaMascotas, setAceptaMascotas] = useState(false);
  const [soloVerificados, setSoloVerificados] = useState(false);
  const [aceptaPaquetes, setAceptaPaquetes] = useState(false);
  const [masFiltros, setMasFiltros] = useState(false);

  const fechaFiltro = fechaManual ? fecha.trim() : '';
  const fechaBusquedaCompleta = Boolean(fechaFiltro || (desde && hasta));
  const destinosIguales = Boolean(
    origenSeleccionado
    && destinoSeleccionado
    && sameRoute(origenSeleccionado.etiqueta, destinoSeleccionado.etiqueta),
  );
  const rutaCompleta = Boolean(origenSeleccionado && destinoSeleccionado && !destinosIguales);
  const rutaCompletaConFecha = rutaCompleta && fechaBusquedaCompleta;
  const hayCriteriosBusqueda = Boolean(
    origenSeleccionado || destinoSeleccionado || eventoElegido?.nombre || evento.trim()
    || fechaFiltro || desde.trim() || hasta.trim() || Number(asientosMinimos)>1
    || precioMaximo.trim() || franjaHorario || tipoVehiculo || aceptaMascotas || aceptaPaquetes || soloVerificados,
  );
  const puedeBuscar = hayCriteriosBusqueda && !destinosIguales;

  const claveBusquedaActual = JSON.stringify([
    origenSeleccionado?.etiqueta ?? '',
    destinoSeleccionado?.etiqueta ?? '',
    eventoElegido?.nombre || evento.trim(),
    fechaFiltro,
    desde.trim(),
    hasta.trim(),
    asientosMinimos,
    precioMaximo.trim(),
    franjaHorario,
    tipoVehiculo,
    aceptaMascotas,
    aceptaPaquetes,
    soloVerificados,
  ]);

  // Solo cuenta los filtros secundarios del desplegable «Más filtros».
  const cantidadFiltrosSecundariosActivos = Number(Boolean(evento.trim() || eventoElegido))
    + Number(Boolean(precioMaximo.trim()))
    + Number(Boolean(franjaHorario))
    + Number(Boolean(tipoVehiculo))
    + Number(aceptaMascotas)
    + Number(aceptaPaquetes)
    + Number(soloVerificados);

  const hayFiltrosParaBorrar = Boolean(
    origenSeleccionado
    || destinoSeleccionado
    || evento.trim()
    || eventoElegido
    || fechaManual
    || desde
    || hasta
    || asientosMinimos !== '1'
    || precioMaximo.trim()
    || franjaHorario
    || tipoVehiculo
    || aceptaMascotas
    || aceptaPaquetes
    || soloVerificados,
  );

  return {
    evento,
    setEvento,
    eventoElegido,
    setEventoElegido,
    fecha,
    setFecha,
    desde,
    setDesde,
    hasta,
    setHasta,
    fechaManual,
    setFechaManual,
    origenSeleccionado,
    setOrigenSeleccionado,
    destinoSeleccionado,
    setDestinoSeleccionado,
    asientosMinimos,
    setAsientosMinimos,
    precioMaximo,
    setPrecioMaximo,
    franjaHorario,
    setFranjaHorario,
    tipoVehiculo,
    setTipoVehiculo,
    aceptaMascotas,
    setAceptaMascotas,
    soloVerificados,
    setSoloVerificados,
    aceptaPaquetes,
    setAceptaPaquetes,
    masFiltros,
    setMasFiltros,
    fechaBusquedaCompleta,
    fechaFiltro,
    destinosIguales,
    rutaCompleta,
    rutaCompletaConFecha,
    hayCriteriosBusqueda,
    puedeBuscar,
    claveBusquedaActual,
    cantidadFiltrosSecundariosActivos,
    hayFiltrosParaBorrar,
  };
}
