// Archivo: mobile/src/presentation/hooks/useCrearEventoPublicacion.ts
import { useCallback, useRef, useState } from 'react';
import type { Evento, NuevoEvento } from '../../modules/eventos';
import type { LocalidadArgentina } from '../../modules/localidades';

interface Props {
  crearEvento: (datos: NuevoEvento) => Promise<Evento>;
  onCreado: (evento: Evento) => void;
  mostrarAviso: (titulo: string, mensaje: string, tipo?: 'advertencia' | 'error') => void;
}

/** Gestiona el formulario y el envío de un nuevo evento. */
export function useCrearEventoPublicacion({
  crearEvento,
  onCreado,
  mostrarAviso,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [nombre, setNombre] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [direccion, setDireccion] = useState('');
  const [localidad, setLocalidad] = useState<LocalidadArgentina | null>(null);
  const [fecha, setFecha] = useState('');
  const [creando, setCreando] = useState(false);
  const creandoRef = useRef(false);

  const abrir = useCallback(() => setVisible(true), []);
  const cerrar = useCallback(() => setVisible(false), []);

  const seleccionarUbicacion = useCallback((nuevaLocalidad: LocalidadArgentina, nuevaDireccion: string) => {
    const direccionLimpia = nuevaDireccion.trim();
    const localidadEtiqueta = nuevaLocalidad.etiqueta || nuevaLocalidad.nombre;
    setLocalidad(nuevaLocalidad);
    setDireccion(direccionLimpia);
    setUbicacion([direccionLimpia, localidadEtiqueta].filter(Boolean).join(', '));
  }, []);

  const crear = useCallback(async () => {
    if (creandoRef.current) return;
    if (nombre.trim().length < 2 || !localidad || ubicacion.trim().length < 2) {
      mostrarAviso('Datos incompletos', 'Indicá el nombre y elegí una dirección en el mapa.');
      return;
    }

    creandoRef.current = true;
    setCreando(true);
    try {
      const evento = await crearEvento({
        nombre: nombre.trim(),
        ubicacion: ubicacion.trim(),
        fechaInicio: fecha ? `${fecha}T12:00:00-03:00` : undefined,
      });
      onCreado(evento);
      setVisible(false);
      setNombre('');
      setUbicacion('');
      setDireccion('');
      setLocalidad(null);
      setFecha('');
    } catch (error) {
      mostrarAviso(
        'No se pudo crear el evento',
        error instanceof Error ? error.message : 'Revisá los datos e intentá de nuevo.',
        'error',
      );
    } finally {
      creandoRef.current = false;
      setCreando(false);
    }
  }, [crearEvento, fecha, localidad, nombre, onCreado, mostrarAviso, ubicacion]);

  return {
    visible,
    nombre,
    ubicacion,
    direccion,
    localidad,
    fecha,
    creando,
    abrir,
    cerrar,
    setNombre,
    setFecha,
    seleccionarUbicacion,
    crear,
  };
}
