// Archivo: mobile/src/presentation/hooks/useFormularioCorreo.ts
// ¿Para qué sirve? Gestiona el estado visual y los mensajes de validación del formulario de correo.
// ¿Qué hace? Controla los campos, el foco y la presentación de errores inmediatos antes de enviar datos al backend.

import { useMemo, useState } from 'react';
import {
  errorConfirmacion,
  errorContrasena,
  errorCorreo,
} from '../../domain/validation/credenciales';

type Campo = 'correo' | 'contrasena' | 'confirmacion';

export function useFormularioCorreo(esRegistro: boolean) {
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [tocados, setTocados] = useState<Record<Campo, boolean>>({
    correo: false,
    contrasena: false,
    confirmacion: false,
  });
  const [intentado, setIntentado] = useState(false);
  const [enfocados, setEnfocados] = useState<Record<Campo, boolean>>({
    correo: false,
    contrasena: false,
    confirmacion: false,
  });

  const errores = useMemo(
    () => ({
      correo: errorCorreo(correo),
      contrasena: errorContrasena(contrasena, esRegistro),
      confirmacion: esRegistro
        ? errorConfirmacion(contrasena, confirmacion)
        : undefined,
    }),
    [correo, contrasena, confirmacion, esRegistro],
  );

  // Registra que la persona ya interactuó con el campo indicado.
  const tocar = (campo: Campo) =>
    setTocados(t => (t[campo] ? t : { ...t, [campo]: true }));

  /** Props listas para esparcir sobre <CampoTexto />. */
  // Construye las propiedades de presentación y el error visible para cada campo.
  const props = (campo: Campo) => {
    const visible = !enfocados[campo] && (intentado || tocados[campo]);
    const error = visible ? errores[campo] : undefined;
    return {
      error,
      valido: !enfocados[campo] && tocados[campo] && !errores[campo],
      onFocus: () => setEnfocados(t => t[campo] ? t : { ...t, [campo]: true }),
      onBlur: () => {
        setEnfocados(t => t[campo] ? { ...t, [campo]: false } : t);
        tocar(campo);
      },
    };
  };

  // El texto se edita libremente; la validación visible ocurre al salir o al enviar.
  // Actualiza el texto del campo sin bloquear la escritura por errores de validación.
  const alCambiar = (_campo: Campo, set: (v: string) => void) => (v: string) => {
    set(v);
  };

  /** Marca todo como intentado; devuelve true si no hay errores. */
  const validar = (): boolean => {
    setIntentado(true);
    return !errores.correo && !errores.contrasena && !errores.confirmacion;
  };

  return {
    correo,
    contrasena,
    confirmacion,
    cambiarCorreo: alCambiar('correo', setCorreo),
    cambiarContrasena: alCambiar('contrasena', setContrasena),
    cambiarConfirmacion: alCambiar('confirmacion', setConfirmacion),
    props,
    validar,
  };
}
