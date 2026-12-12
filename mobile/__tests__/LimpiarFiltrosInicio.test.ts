// Archivo: mobile/__tests__/LimpiarFiltrosInicio.test.ts
import { Animated } from 'react-native';
import { limpiarFiltrosInicio } from '../src/presentation/utils/LimpiarFiltrosInicio';
import type { LocalidadArgentina } from '../src/modules/localidades';

function animacionFalsa() {
  return {
    stopAnimation: jest.fn(),
    setValue: jest.fn(),
  } as unknown as Animated.Value;
}

function referenciasFalsas() {
  const origen: LocalidadArgentina = { id: 'origen', nombre: 'Bell Ville', provincia: 'Córdoba', etiqueta: 'Bell Ville, Córdoba' };
  const destino: LocalidadArgentina = { id: 'destino', nombre: 'Villa María', provincia: 'Córdoba', etiqueta: 'Villa María, Córdoba' };
  return {
    revisionOrigen: { current: 4 },
    secuenciaOrigen: { current: true },
    intercambioRotado: { current: true },
    origenLimpiadoManualmente: { current: false },
    origenFueUbicacionActual: { current: true },
    origenSeleccionado: { current: origen },
    destinoSeleccionado: { current: destino },
  };
}

function accionesFalsas() {
  return {
    setUsandoUbicacion: jest.fn(),
    setSecuenciaOrigenActiva: jest.fn(),
    setOrigenConfirmadoAnimado: jest.fn(),
    setDestinoConfirmadoAnimado: jest.fn(),
    setErrorUbicacion: jest.fn(),
    setLocalidadEditando: jest.fn(),
    setMasFiltros: jest.fn(),
    setSelectorResetKey: jest.fn(),
    setSugerenciasOcultasTrasBorrar: jest.fn(),
    setCalendarResetKey: jest.fn(),
    setSolicitudAbrirCalendario: jest.fn(),
    setOrigenSeleccionado: jest.fn(),
    setDestinoSeleccionado: jest.fn(),
    setEvento: jest.fn(),
    setEventoElegido: jest.fn(),
    setFecha: jest.fn(),
    setDesde: jest.fn(),
    setHasta: jest.fn(),
    setFranjaHorario: jest.fn(),
    setTipoVehiculo: jest.fn(),
    setFechaManual: jest.fn(),
    setAsientosMinimos: jest.fn(),
    setPrecioMaximo: jest.fn(),
    setAceptaMascotas: jest.fn(),
    setSoloVerificados: jest.fn(),
    setAceptaPaquetes: jest.fn(),
    setClaveUltimaBusqueda: jest.fn(),
  };
}

describe('limpiarFiltrosInicio', () => {
  it('invalida geolocalización y secuencia antes de restablecer el formulario', () => {
    const referencias = referenciasFalsas();
    const acciones = accionesFalsas();
    const orden: string[] = [];
    acciones.setUsandoUbicacion.mockImplementation(() => {
      orden.push(`ubicacion:${referencias.revisionOrigen.current}`);
    });
    const limpiarTemporizadoresOrigen = jest.fn(() => orden.push('temporizadores'));
    const limpiarRechazoRuta = jest.fn(() => orden.push('rechazo'));
    const recargar = jest.fn().mockResolvedValue(undefined);

    limpiarFiltrosInicio({
      referencias,
      acciones,
      animaciones: [animacionFalsa(), animacionFalsa()],
      limpiarTemporizadoresOrigen,
      limpiarRechazoRuta,
      recargar,
    });

    expect(referencias.revisionOrigen.current).toBe(5);
    expect(referencias.secuenciaOrigen.current).toBe(false);
    expect(referencias.intercambioRotado.current).toBe(false);
    expect(referencias.origenLimpiadoManualmente.current).toBe(true);
    expect(referencias.origenFueUbicacionActual.current).toBe(false);
    expect(referencias.origenSeleccionado.current).toBeNull();
    expect(referencias.destinoSeleccionado.current).toBeNull();
    expect(orden).toEqual(['ubicacion:5', 'temporizadores', 'rechazo']);
    expect(acciones.setOrigenSeleccionado).toHaveBeenCalledWith(null);
    expect(acciones.setDestinoSeleccionado).toHaveBeenCalledWith(null);
    expect(acciones.setAsientosMinimos).toHaveBeenCalledWith('1');
    expect(acciones.setSoloVerificados).toHaveBeenCalledWith(false);
    expect(acciones.setClaveUltimaBusqueda).toHaveBeenCalledWith(null);
    expect(recargar).toHaveBeenCalledWith({});
  });

  it('detiene y reinicia cada animación antes de cargar una búsqueda vacía', () => {
    const referencias = referenciasFalsas();
    const acciones = accionesFalsas();
    const animaciones = [animacionFalsa(), animacionFalsa(), animacionFalsa()];
    const recargar = jest.fn().mockResolvedValue(undefined);

    limpiarFiltrosInicio({
      referencias,
      acciones,
      animaciones,
      limpiarTemporizadoresOrigen: jest.fn(),
      limpiarRechazoRuta: jest.fn(),
      recargar,
    });

    for (const animacion of animaciones) {
      expect(animacion.stopAnimation).toHaveBeenCalledTimes(1);
      expect(animacion.setValue).toHaveBeenCalledWith(0);
    }
    expect(acciones.setEvento).toHaveBeenCalledWith('');
    expect(acciones.setEventoElegido).toHaveBeenCalledWith(null);
    expect(acciones.setFecha).toHaveBeenCalledWith('');
    expect(acciones.setDesde).toHaveBeenCalledWith('');
    expect(acciones.setHasta).toHaveBeenCalledWith('');
    expect(acciones.setFechaManual).toHaveBeenCalledWith(false);
    expect(acciones.setPrecioMaximo).toHaveBeenCalledWith('');
    expect(recargar).toHaveBeenCalledTimes(1);
  });
});
