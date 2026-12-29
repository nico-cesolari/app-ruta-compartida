// Archivo: mobile/src/presentation/hooks/useBorradorPerfilEdicion.ts
/** Persiste el borrador textual del perfil para continuar después de cerrar la app. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useServiciosAlmacenamiento } from './useServiciosAlmacenamiento';
import {
  leerBorradorPerfilEdicion,
  serializarBorradorPerfilEdicion,
  sonCamposPerfilBorradorIguales,
  type CamposPerfilBorrador,
} from '../utils/BorradorPerfilEdicion';

type EstadoBorrador = 'guardando' | 'guardado' | 'error' | null;

interface Props {
  usuarioId: string | undefined;
  original: CamposPerfilBorrador | null;
  actual: CamposPerfilBorrador;
  aplicar: (campos: CamposPerfilBorrador) => void;
}

export function useBorradorPerfilEdicion({
  usuarioId,
  original,
  actual,
  aplicar,
}: Props) {
  const almacenamiento = useServiciosAlmacenamiento();
  const [restaurandoBorrador, setRestaurandoBorrador] = useState(true);
  const [borradorRecuperado, setBorradorRecuperado] = useState(false);
  const [estadoBorrador, setEstadoBorrador] = useState<EstadoBorrador>(null);
  const colaEscriturasRef = useRef<Promise<void>>(Promise.resolve());
  const secuenciaRef = useRef(0);
  const montadoRef = useRef(true);
  const clave = usuarioId ? `perfil_edicion_borrador:${usuarioId}` : null;

  const encolar = useCallback((accion: () => Promise<void>) => {
    const tarea = colaEscriturasRef.current
      .catch(() => undefined)
      .then(accion);
    colaEscriturasRef.current = tarea;
    return tarea;
  }, []);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      secuenciaRef.current += 1;
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    setRestaurandoBorrador(true);
    setBorradorRecuperado(false);
    setEstadoBorrador(null);

    if (!usuarioId || !clave) {
      setRestaurandoBorrador(false);
      return () => { vigente = false; };
    }

    void (async () => {
      try {
        const contenido = await almacenamiento.leerDatoLocal(clave);
        const borrador = leerBorradorPerfilEdicion(contenido, usuarioId);
        if (!vigente) return;
        if (borrador && original && sonCamposPerfilBorradorIguales(original, borrador)) {
          // El perfil ya se guardó en el servidor; evita restaurar un borrador obsoleto si falló su borrado local.
          await encolar(() => almacenamiento.eliminarDatoLocal(clave));
        } else if (borrador) {
          aplicar({
            nombre: borrador.nombre,
            telefono: borrador.telefono,
            ciudad: borrador.ciudad,
            bio: borrador.bio,
            fechaNacimientoTexto: borrador.fechaNacimientoTexto,
          });
          setBorradorRecuperado(true);
          setEstadoBorrador('guardado');
        } else if (contenido) {
          await encolar(() => almacenamiento.eliminarDatoLocal(clave));
        }
      } catch {
        if (vigente) setEstadoBorrador('error');
      } finally {
        if (vigente) setRestaurandoBorrador(false);
      }
    })();

    return () => { vigente = false; };
  }, [almacenamiento, aplicar, clave, encolar, original, usuarioId]);

  useEffect(() => {
    if (restaurandoBorrador || !usuarioId || !clave || !original) return;
    const hayCambios = !sonCamposPerfilBorradorIguales(original, actual);
    const contenido = hayCambios
      ? serializarBorradorPerfilEdicion(usuarioId, actual)
      : null;
    const secuencia = ++secuenciaRef.current;
    setEstadoBorrador(hayCambios ? 'guardando' : null);

    void encolar(async () => {
      if (contenido) {
        await almacenamiento.guardarDatoLocal(clave, contenido);
      } else {
        await almacenamiento.eliminarDatoLocal(clave);
      }
      if (montadoRef.current && secuencia === secuenciaRef.current) {
        setEstadoBorrador(hayCambios ? 'guardado' : null);
      }
    }).catch(() => {
      if (montadoRef.current && secuencia === secuenciaRef.current) {
        setEstadoBorrador('error');
      }
    });
  }, [actual, almacenamiento, clave, encolar, original, restaurandoBorrador, usuarioId]);

  const limpiarBorrador = useCallback(async () => {
    if (!clave) return;
    const secuencia = ++secuenciaRef.current;
    setBorradorRecuperado(false);
    setEstadoBorrador(null);
    await encolar(() => almacenamiento.eliminarDatoLocal(clave));
    if (montadoRef.current && secuencia === secuenciaRef.current) {
      setEstadoBorrador(null);
    }
  }, [almacenamiento, clave, encolar]);

  return {
    restaurandoBorrador,
    borradorRecuperado,
    estadoBorrador,
    limpiarBorrador,
  };
}
