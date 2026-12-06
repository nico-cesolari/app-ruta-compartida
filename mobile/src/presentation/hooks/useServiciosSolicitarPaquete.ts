// Archivo: mobile/src/presentation/hooks/useServiciosSolicitarPaquete.ts
// ¿Para qué sirve? Conecta el formulario de paquetes con los casos de uso inyectados.
// ¿Qué hace? Expone la configuración del servidor y la acción para solicitar un envío.

import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores para consultar condiciones y enviar una solicitud de paquete. */
export function useServiciosSolicitarPaquete() {
  return useMemo(() => ({
    obtenerConfiguracion: async () => {
      const configuracion = await container.obtenerConfiguracionPaquetes.ejecutar();
      return {
        sena_seguridad: configuracion.senaSeguridad,
        moneda: configuracion.moneda,
        requiere_pago_previo: configuracion.requierePagoPrevio,
        peso_maximo_kg: configuracion.pesoMaximoKg,
      };
    },
    solicitar: (datos: Parameters<typeof container.requestPackage.ejecutar>[0]) =>
      container.requestPackage.ejecutar(datos),
  }), []);
}
