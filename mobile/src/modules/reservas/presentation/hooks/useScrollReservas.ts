// Archivo: mobile/src/modules/reservas/presentation/hooks/useScrollReservas.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FlatList, LayoutChangeEvent, ViewInstance } from 'react-native';

interface OpcionesScrollReservas {
  solicitudVolverArriba: number;
}

/** Centraliza medición del contenedor y navegación al inicio de la lista de reservas. */
export function useScrollReservas<TItem>({ solicitudVolverArriba }: OpcionesScrollReservas) {
  const [dimensionesRaiz, setDimensionesRaiz] = useState({ width: 0, height: 0 });
  const raizTransicionRef = useRef<ViewInstance>(null);
  const scrollReservasRef = useRef<FlatList<TItem> | null>(null);
  const ultimaSolicitudVolverArribaRef = useRef(solicitudVolverArriba);

  useEffect(() => {
    if (solicitudVolverArriba === ultimaSolicitudVolverArribaRef.current) return;
    ultimaSolicitudVolverArribaRef.current = solicitudVolverArriba;
    scrollReservasRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [solicitudVolverArriba]);

  const registrarDimensionesRaiz = useCallback((evento: LayoutChangeEvent) => {
    setDimensionesRaiz({
      width: evento.nativeEvent.layout.width,
      height: evento.nativeEvent.layout.height,
    });
  }, []);

  return {
    dimensionesRaiz,
    raizTransicionRef,
    scrollReservasRef,
    registrarDimensionesRaiz,
  };
}
