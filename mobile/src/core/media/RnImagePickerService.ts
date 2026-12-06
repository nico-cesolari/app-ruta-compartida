/**
 * Archivo: mobile/src/core/media/RnImagePickerService.ts
 * Responsabilidad: Abstrae capacidad transversal «rn image picker service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { AppError } from '../errors/AppError';
import { ImagePickerService } from './ImagePickerService';

/** Selector de imágenes compatible con Expo Go. */
export class RnImagePickerService implements ImagePickerService {
  async elegirFoto(): Promise<string | null> {
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      allowsMultipleSelection: false,
      quality: 0.7,
    });
    if (resultado.canceled) return null;
    const foto = resultado.assets[0];
    if (!foto?.uri) throw new AppError('No se pudo leer la foto elegida.');
    const reducida = await ImageManipulator.manipulateAsync(
      foto.uri, [{ resize: foto.width >= foto.height ? { width: 512 } : { height: 512 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!reducida.base64) throw new AppError('No se pudo leer la foto elegida.');
    return `data:image/jpeg;base64,${reducida.base64}`;
  }

  async elegirDocumento(): Promise<string | null> {
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: false, allowsMultipleSelection: false, quality: 0.8,
    });
    if (resultado.canceled) return null;
    const foto = resultado.assets[0];
    if (!foto?.uri) throw new AppError('No se pudo leer la imagen de la licencia.');
    const reducida = await ImageManipulator.manipulateAsync(
      foto.uri, [{ resize: foto.width >= foto.height ? { width: 1800 } : { height: 1400 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!reducida.base64) throw new AppError('No se pudo leer la imagen de la licencia.');
    return `data:image/jpeg;base64,${reducida.base64}`;
  }
}
