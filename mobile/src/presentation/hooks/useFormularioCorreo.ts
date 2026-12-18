// Archivo: mobile/src/presentation/hooks/useFormularioCorreo.ts
// ¿Para qué sirve? Gestiona el estado visual y los mensajes de validación del formulario de correo.
// ¿Qué hace? Controla campos, foco y errores, y permite restaurar un borrador de registro.
import { useMemo, useState } from 'react';
import {
  errorConfirmacion,
  errorContrasena,
  errorCorreo,
} from '../../domain/validation/credenciales';

type Campo = 'correo' | 'contrasena' | 'confirmacion';

export interface ValoresInicialesFormularioCorreo {
  correo?: string;
  contrasena?: string;
  confirmacion?: string;
}

/** Inicializa el formulario con un borrador sin persistir credenciales en disco. */
export function useFormularioCorreo(
  esRegistro: boolean,
  iniciales: ValoresInicialesFormularioCorreo = {},
) {
  const [correo, setCorreo] = useState(iniciales.correo ?? '');
  const [contrasena, setContrasena] = useState(iniciales.contrasena ?? '');
  const [confirmacion, setConfirmacion] = useState(iniciales.confirmacion ?? '');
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

  /** Construye las propiedades de presentación y el error visible de cada campo. */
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

  /** Actualiza el texto del campo sin bloquear la escritura por errores de validación. */
  const alCambiar = (set: (v: string) => void) => (valor: string) => set(valor);

  /** Marca todo como intentado; devuelve true si no hay errores. */
  const validar = (): boolean => {
    setIntentado(true);
    return !errores.correo && !errores.contrasena && !errores.confirmacion;
  };

  return {
    correo,
    contrasena,
    confirmacion,
    cambiarCorreo: alCambiar(setCorreo),
    cambiarContrasena: alCambiar(setContrasena),
    cambiarConfirmacion: alCambiar(setConfirmacion),
    props,
    validar,
  };
}
