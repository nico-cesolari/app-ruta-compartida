// Archivo: mobile/src/presentation/constants/zoomMapa.ts
/**
 * Límites nativos de zoom compartidos por los mapas de resultados y seguimiento.
 * Android usa el nivel máximo de Google Maps; iOS usa la distancia mínima de MapKit.
 */
export const ZOOM_MAXIMO_MAPA_ANDROID = 16;

export const RANGO_CAMARA_MAPA_IOS = {
  // MapKit mide la distancia mínima entre la cámara y el centro del mapa en metros.
  // 1.200 m mantiene una escala de ciudad/barrio y evita el acercamiento a nivel de fachada.
  minCenterCoordinateDistance: 1200,
  animated: false,
} as const;
