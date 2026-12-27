// Archivo: mobile/src/presentation/hooks/usePublicarViaje.ts
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { CrearViaje, ViajeDto } from '../../data/datasources/ViajesApi';
import type { DatosPublicacionViaje } from '../utils/ConstruirSolicitudPublicarViaje';
import { construirSolicitudPublicarViaje } from '../utils/ConstruirSolicitudPublicarViaje';
import {
  validarCondicionesPublicacion,
  validarPrecioPublicacion,
  validarPublicacionCompleta,
  validarRutaPublicacion,
  type ErroresPublicacion,
} from '../utils/ValidarPublicacionViaje';

type PasoPublicacion = 1 | 2 | 3;

interface Props {
  datos: DatosPublicacionViaje;
  publicarViaje: (datos: CrearViaje) => Promise<ViajeDto>;
  onPublicado: (viaje: ViajeDto) => void;
  onError: (titulo: string, mensaje: string) => void;
  onPasoConError: (paso: PasoPublicacion) => void;
}

/** Valida el borrador y ejecuta una única publicación del viaje. */
export function usePublicarViaje({
  datos,
  publicarViaje,
  onPublicado,
  onError,
  onPasoConError,
}: Props) {
  const [guardando, setGuardando] = useState(false);
  const [erroresCampos, setErroresCampos] = useState<ErroresPublicacion>({});
  const publicacionEnCurso = useRef(false);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);

  const validarPaso = (paso: PasoPublicacion): boolean => {
    const errores = paso === 1
      ? validarRutaPublicacion(datos)
      : paso === 2
        ? {
          ...validarPrecioPublicacion(datos),
          ...(!datos.vehiculoId ? { vehiculo: 'Elegí el vehículo que vas a utilizar en este viaje.' } : {}),
        }
        : validarCondicionesPublicacion({
          aceptaMascotas: datos.aceptaMascotas,
          condicionesMascotas: datos.condicionesMascotas,
          aceptaBebes: datos.aceptaBebes,
          condicionesBebes: datos.condicionesBebes,
        });
    setErroresCampos(errores);
    return Object.keys(errores).length === 0;
  };

  const publicar = async () => {
    if (publicacionEnCurso.current || guardando) return;
    const errores = validarPublicacionCompleta(
      {
        fechaDia: datos.fechaDia,
        horaSalida: datos.horaSalida,
        origenTipo: datos.origenTipo,
        destinoTipo: datos.destinoTipo,
        origenLocalidad: datos.origenLocalidad,
        destinoLocalidad: datos.destinoLocalidad,
        origenEvento: datos.origenEvento,
        destinoEvento: datos.destinoEvento,
      },
      {
        asientos: datos.asientos,
        precio: datos.precio,
        monedaDecimales: datos.monedaDecimales,
        metodosPagoSeleccionados: datos.metodosPagoSeleccionados,
      },
      {
        aceptaMascotas: datos.aceptaMascotas,
        condicionesMascotas: datos.condicionesMascotas,
        aceptaBebes: datos.aceptaBebes,
        condicionesBebes: datos.condicionesBebes,
      },
    );
    const erroresConVehiculo = datos.vehiculoId
      ? errores
      : { ...errores, vehiculo: 'Elegí el vehículo que vas a utilizar en este viaje.' };
    setErroresCampos(erroresConVehiculo);

    if (Object.keys(erroresConVehiculo).length > 0) {
      if (['fecha', 'hora', 'origen', 'destino'].some(clave => Boolean(erroresConVehiculo[clave]))) {
        onPasoConError(1);
      } else if (['asientos', 'precio', 'pago', 'vehiculo'].some(clave => Boolean(erroresConVehiculo[clave]))) {
        onPasoConError(2);
      } else {
        onPasoConError(3);
      }
      return;
    }

    publicacionEnCurso.current = true;
    setGuardando(true);
    try {
      const resultado = await publicarViaje(construirSolicitudPublicarViaje(datos));
      if (montadaRef.current) onPublicado(resultado);
    } catch (error) {
      if (montadaRef.current) onError(
        'No se pudo publicar',
        error instanceof Error ? error.message : 'Revisá los datos y probá de nuevo.',
      );
    } finally {
      publicacionEnCurso.current = false;
      if (montadaRef.current) setGuardando(false);
    }
  };

  const actualizarErrores: Dispatch<SetStateAction<ErroresPublicacion>> = setErroresCampos;

  return { guardando, erroresCampos, actualizarErrores, validarPaso, publicar };
}
