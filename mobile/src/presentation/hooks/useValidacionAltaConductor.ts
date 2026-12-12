// Archivo: mobile/src/presentation/hooks/useValidacionAltaConductor.ts
/**
 * Gestiona la selección y validación de la licencia y la confirmación del rol.
 * La habilitación no consulta, crea ni modifica vehículos.
 */
import { useCallback, useRef, useState } from 'react';
import type { useServiciosRoles } from './useServiciosRoles';
import type { useDatosRolesConductor } from './useDatosRolesConductor';
import type { useFormularioAltaConductor } from './useFormularioAltaConductor';
import { crearRolesConductor, licenciaVigente } from '../utils/ReglasAltaConductor';

type Servicios = ReturnType<typeof useServiciosRoles>;
type Datos = ReturnType<typeof useDatosRolesConductor>;
type Formulario = ReturnType<typeof useFormularioAltaConductor>;
type Alertar = (titulo: string, mensaje?: string) => void;

interface Props {
  servicios: Servicios;
  datos: Datos;
  formulario: Formulario;
  alertar: Alertar;
}

function mensajeError(error: unknown, alternativo: string): string {
  return error instanceof Error ? error.message : alternativo;
}

export function useValidacionAltaConductor({
  servicios,
  datos,
  formulario,
  alertar,
}: Props) {
  const [validandoLicencia, setValidandoLicencia] = useState(false);
  const [consentimientoAnalisisIA, setConsentimientoAnalisisIA] = useState(false);
  const operacionEnCurso = useRef(false);
  const intentoLicenciaInciertoRef = useRef<{ validadaEnAnterior: string | null } | null>(null);

  const elegirLicenciaConducir = useCallback(async () => {
    try {
      const imagen = await servicios.elegirDocumento();
      if (imagen && datos.montadoRef.current) {
        formulario.setImagenLicencia(imagen);
        intentoLicenciaInciertoRef.current = null;
        setConsentimientoAnalisisIA(false);
      }
    } catch (error) {
      alertar('No se pudo elegir la licencia', mensajeError(error, 'Intentá de nuevo.'));
    }
  }, [alertar, datos, formulario, servicios]);

  const continuarLicencia = useCallback(async () => {
    if (validandoLicencia || operacionEnCurso.current) return;
    if (licenciaVigente(datos.licencia) && !formulario.imagenLicencia) {
      formulario.avanzarAConfirmacion();
      return;
    }
    if (!formulario.imagenLicencia) {
      formulario.setErrorAlta('Primero subí una foto de tu licencia de conducir.');
      return;
    }
    if (!consentimientoAnalisisIA) {
      formulario.setErrorAlta('Para continuar, aceptá el envío de la imagen a OpenAI para extraer los datos visibles.');
      return;
    }

    operacionEnCurso.current = true;
    setValidandoLicencia(true);
    formulario.setErrorAlta(null);
    const validadaEnAnterior = datos.licencia?.validada_en ?? null;
    try {
      if (intentoLicenciaInciertoRef.current) {
        // Antes de repetir una subida cuyo resultado se perdió, consultamos el servidor.
        // Así no procesamos dos veces una licencia que sí llegó a guardarse.
        let licenciaRecuperada: Awaited<ReturnType<Servicios['obtenerLicencia']>> = null;
        try {
          licenciaRecuperada = await servicios.obtenerLicencia();
        } catch {
          formulario.setErrorAlta('No podemos comprobar si recibimos la licencia. Recuperá la conexión y volvé a intentar verificar antes de subirla otra vez.');
          return;
        }
        if (
          licenciaRecuperada
          && licenciaRecuperada.validada_en !== intentoLicenciaInciertoRef.current.validadaEnAnterior
        ) {
          if (!datos.montadoRef.current) return;
          intentoLicenciaInciertoRef.current = null;
          datos.setLicencia(licenciaRecuperada);
          await datos.cargarDatos();
          if (!datos.montadoRef.current) return;
          formulario.avanzarAConfirmacion();
          return;
        }
        intentoLicenciaInciertoRef.current = null;
      }
      const resultado = await servicios.validarLicencia(
        formulario.imagenLicencia,
        consentimientoAnalisisIA,
      );
      if (!datos.montadoRef.current) return;
      datos.setLicencia(resultado);
      await datos.cargarDatos();
      if (!datos.montadoRef.current) return;
      // "pendiente" significa que el documento se recibió y espera revisión humana.
      // Rechazadas y vencidas también se muestran como resultado para explicar el motivo.
      formulario.avanzarAConfirmacion();
    } catch (error) {
      if (datos.montadoRef.current) {
        // Si la respuesta se cortó después de persistir, reconciliamos por la fecha de recepción.
        try {
          const licenciaRecuperada = await servicios.obtenerLicencia();
          if (
            licenciaRecuperada
            && licenciaRecuperada.validada_en !== validadaEnAnterior
          ) {
            datos.setLicencia(licenciaRecuperada);
            await datos.cargarDatos();
            if (!datos.montadoRef.current) return;
            formulario.avanzarAConfirmacion();
            return;
          }
        } catch {
          intentoLicenciaInciertoRef.current = { validadaEnAnterior };
          formulario.setErrorAlta('Se interrumpió la conexión y no pudimos confirmar si recibimos tu licencia. No la vuelvas a subir todavía; recuperá la conexión y tocá Continuar para verificar el estado.');
          return;
        }
        formulario.setErrorAlta(
          mensajeError(error, 'No pudimos validar la licencia. Intentá nuevamente.'),
        );
      }
    } finally {
      operacionEnCurso.current = false;
      if (datos.montadoRef.current) setValidandoLicencia(false);
    }
  }, [consentimientoAnalisisIA, datos, formulario, servicios, validandoLicencia]);

  const completarAltaConductor = useCallback(async () => {
    if (validandoLicencia || operacionEnCurso.current) return;
    const licencia = datos.licencia;
    if (!licenciaVigente(licencia)) {
      alertar(
        'La licencia todavía no está validada',
        'Validá una licencia vigente para habilitar el rol Conductor. No necesitás asociar un vehículo para este trámite.',
      );
      return;
    }

    operacionEnCurso.current = true;
    setValidandoLicencia(true);
    try {
      const rolesActualizados = await servicios.guardarRoles(
        crearRolesConductor(datos.roles),
      );
      if (!datos.montadoRef.current) return;
      datos.setRoles(rolesActualizados);
      formulario.cerrar();
      alertar(
        '¡Rol Conductor habilitado!',
        'La licencia quedó validada y el acceso para publicar viajes está activo. Tus vehículos se administran por separado y podés elegir uno al publicar.',
      );
    } catch (error) {
      alertar(
        'No se pudo completar la habilitación',
        mensajeError(error, 'Revisá el estado de tu licencia e intentá nuevamente.'),
      );
    } finally {
      operacionEnCurso.current = false;
      if (datos.montadoRef.current) setValidandoLicencia(false);
    }
  }, [alertar, datos, formulario, servicios, validandoLicencia]);

  return {
    validandoLicencia,
    elegirLicenciaConducir,
    continuarLicencia,
    completarAltaConductor,
    consentimientoAnalisisIA,
    setConsentimientoAnalisisIA,
    validarLicenciaDeshabilitado: validandoLicencia
      || !formulario.imagenLicencia
      || !consentimientoAnalisisIA,
  };
}
