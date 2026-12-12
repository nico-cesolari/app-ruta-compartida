// Archivo: mobile/src/presentation/utils/AbrirCompositorWhatsapp.ts
import { Linking, Share } from 'react-native';
import { crearUrlWhatsappViaje } from '../../core/utils/MensajeCompartirViajeWhatsapp';

/**
 * Abre el selector nativo con el mensaje completo. Si no está disponible,
 * intenta WhatsApp directamente y finalmente su enlace universal.
 */
export async function abrirCompositorWhatsapp(
  mensaje: string,
  titulo = 'Ruta Compartida',
): Promise<void> {
  try {
    await Share.share({ title: titulo, message: mensaje });
    return;
  } catch {
    // En algunos dispositivos el selector nativo no está disponible.
  }

  try {
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(mensaje)}`);
    return;
  } catch {
    // El esquema de WhatsApp puede no estar registrado en el dispositivo.
  }

  await Linking.openURL(crearUrlWhatsappViaje(mensaje));
}
