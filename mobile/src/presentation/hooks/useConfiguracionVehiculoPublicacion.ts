// Archivo: mobile/src/presentation/hooks/useConfiguracionVehiculoPublicacion.ts
import { useCallback, useEffect, useState } from 'react';
import { crearLayoutAsientosPorVehiculo } from '../components/asientos/ModeloSelectorAsientos';
import type { TipoVehiculo } from '../../data/datasources/ViajesApi';
import type { MetodoPagoViaje } from '../utils/ConstruirSolicitudPublicarViaje';

/** Mantiene la selección de vehículo, plazas, precio y pagos del borrador. */
export function useConfiguracionVehiculoPublicacion() {
  const [tipoVehiculo, actualizarTipoVehiculo] = useState<TipoVehiculo>('auto');
  const [vehiculoId, setVehiculoId] = useState<string | null>(null);
  const [asientos, setAsientos] = useState('4');
  const [asientosNoDisponibles, setAsientosNoDisponibles] = useState<string[]>([]);
  const [asientosOcupadosConductor, setAsientosOcupadosConductor] = useState<string[]>([]);
  const [precio, setPrecio] = useState('');

  const cambiarTipoVehiculo = useCallback((tipo: TipoVehiculo) => {
    actualizarTipoVehiculo(tipo);
  }, []);

  useEffect(() => {
    const cantidad = Number(asientos) || 4;
    const idsValidos = new Set(
      crearLayoutAsientosPorVehiculo(cantidad, tipoVehiculo)
        .filter(asiento => asiento.rol === 'pasajero')
        .map(asiento => asiento.id),
    );
    setAsientosNoDisponibles(actuales => {
      const filtrados = actuales.filter(id => idsValidos.has(id));
      return filtrados.length === actuales.length ? actuales : filtrados;
    });
    setAsientosOcupadosConductor(actuales => {
      const filtrados = actuales.filter(id => idsValidos.has(id));
      return filtrados.length === actuales.length ? actuales : filtrados;
    });
  }, [asientos, tipoVehiculo]);
  const cambiarCantidadAsientos = useCallback((valor: string) => {
    setAsientos(valor);
    const cantidad = Number(valor);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 60) return;
    const idsValidos = new Set(crearLayoutAsientosPorVehiculo(cantidad, tipoVehiculo)
      .filter(asiento => asiento.rol === 'pasajero')
      .map(asiento => asiento.id));
    setAsientosNoDisponibles(actuales => actuales.filter(id => idsValidos.has(id)));
    setAsientosOcupadosConductor(actuales => actuales.filter(id => idsValidos.has(id)));
  }, [tipoVehiculo]);

  const [metodosPagoSeleccionados, setMetodosPagoSeleccionados] =
    useState<MetodoPagoViaje[]>(['efectivo']);

  const alternarMetodoPago = (metodo: MetodoPagoViaje) => {
    setMetodosPagoSeleccionados(actuales =>
      actuales.includes(metodo)
        ? actuales.filter(valor => valor !== metodo)
        : [...actuales, metodo],
    );
  };

  return {
    tipoVehiculo,
    vehiculoId,
    setVehiculoId,
    setTipoVehiculo: cambiarTipoVehiculo,
    asientos,
    setAsientos: cambiarCantidadAsientos,
    asientosNoDisponibles,
    setAsientosNoDisponibles,
    asientosOcupadosConductor,
    setAsientosOcupadosConductor,
    precio,
    setPrecio,
    metodosPagoSeleccionados,
    alternarMetodoPago,
  };
}
