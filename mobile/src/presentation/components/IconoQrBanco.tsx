// Archivo: mobile/src/presentation/components/IconoQrBanco.tsx
/**
 * Icono QR 1341632 de Magnific (Flaticon), con patrón central amplio y un margen visible respecto de las cuatro esquinas.
 * https://www.flaticon.es/icono-gratis/codigo-qr_1341632
 */
import React from 'react';
import { Image, PixelRatio, View } from 'react-native';
import type { ColorValue } from 'react-native';

interface Props {
  size?: number;
  color?: ColorValue;
}

const QR_FLATICON_URI = 'https://cdn-icons-png.flaticon.com/512/1341/1341632.png';
const ZONA_QR = 0.72;

/**
 * Conserva el QR de referencia, centrado dentro del espacio del icono.
 * Es un icono ilustrativo: no se usa como código de cobro escaneable.
 */
export function IconoQrBanco({ size = 32, color = '#161616' }: Props) {
  // Ajusta el recorte y la escala a la grilla física.
  const zona = PixelRatio.roundToNearestPixel(size * ZONA_QR);
  const inicioZona = PixelRatio.roundToNearestPixel((size - zona) / 2);
  const desplazamiento = PixelRatio.roundToNearestPixel(size * 0.04);
  const imagen = zona + desplazamiento * 2;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Código QR"
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        testID="qr-zona-centrada"
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: zona,
          height: zona,
          left: inicioZona,
          top: inicioZona,
          overflow: 'hidden',
        }}
      >
        <Image
          testID="qr-recurso-flaticon"
          source={{ uri: QR_FLATICON_URI }}
          style={{
            position: 'absolute',
            width: imagen,
            height: imagen,
            left: -desplazamiento,
            top: -desplazamiento,
            tintColor: color,
          }}
          resizeMode="stretch"
          fadeDuration={0}
          accessible={false}
        />
      </View>
    </View>
  );
}
