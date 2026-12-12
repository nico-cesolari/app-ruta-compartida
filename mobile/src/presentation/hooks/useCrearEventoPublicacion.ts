// Archivo: mobile/src/presentation/hooks/useCrearEventoPublicacion.ts
import { useCallback, useRef, useState } from 'react';
import type { Evento, NuevoEvento } from '../../modules/eventos';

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
  const [fecha, setFecha] = useState('');
  const [creando, setCreando] = useState(false);
  const creandoRef = useRef(false);

  const abrir = useCallback(() => setVisible(true), []);
  const cerrar = useCallback(() => setVisible(false), []);

  const crear = useCallback(async () => {
    if (creandoRef.current) return;
    if (nombre.trim().length < 2 || ubicacion.trim().length < 2) {
      mostrarAviso('Datos incompletos', 'Indicá el nombre y la ubicación del evento.');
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
  }, [crearEvento, fecha, nombre, onCreado, mostrarAviso, ubicacion]);

  return {
    visible,
    nombre,
    ubicacion,
    fecha,
    creando,
    abrir,
    cerrar,
    setNombre,
    setUbicacion,
    setFecha,
    crear,
  };
}
