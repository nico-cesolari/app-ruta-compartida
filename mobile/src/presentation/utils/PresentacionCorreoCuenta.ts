/**
 * Archivo: mobile/src/presentation/utils/PresentacionCorreoCuenta.ts
 * para que sirve? Unifica cómo se muestra el correo de la cuenta en el perfil.
 * que hace? Protege los alias privados de Apple y explica el destino de sus avisos.
 */

export interface PresentacionCorreo {
  esCorreoPrivadoApple: boolean;
  valorVisible: string;
  descripcion: string;
}

/** Devuelve el texto seguro y la explicación apropiada para el correo de acceso. */
export function presentarCorreoCuenta(correo: string): PresentacionCorreo {
  const correoVisible = correo.trim();
  // Los valores cifrados son datos internos de persistencia, nunca texto para mostrar.
  // La capa móvil no dispone de la clave del servidor: ante ese formato, se usa un
  // estado neutro en lugar de intentar descifrarlo o exponer el contenido.
  if (/enc:v[0-9]+:/i.test(correoVisible)) {
    return {
      esCorreoPrivadoApple: false,
      valorVisible: 'Correo no disponible',
      descripcion: 'No pudimos mostrar el correo asociado a tu cuenta.',
    };
  }

  const esCorreoPrivadoApple = correoVisible.toLowerCase().endsWith('@privaterelay.appleid.com');

  if (esCorreoPrivadoApple) {
    return {
      esCorreoPrivadoApple: true,
      valorVisible: 'Cuenta de Apple',
      descripcion: 'Apple utiliza un alias privado para proteger tu dirección. Los avisos enviados a ese alias se reenvían a la dirección verificada de tu cuenta. No se muestra en tu perfil público.',
    };
  }

  return {
    esCorreoPrivadoApple: false,
    valorVisible: correoVisible || 'Correo no disponible',
    descripcion: 'Este correo está asociado a tu cuenta y sirve para enviarte avisos importantes. No se muestra en tu perfil público.',
  };
}
