// Archivo: mobile/src/presentation/hooks/useRelojUbicacionesVivasChat.ts
import { useEffect, useState } from 'react';

interface Props {
  activaPantalla: boolean;
  hayUbicacionesVivas: boolean;
}

export function useRelojUbicacionesVivasChat({
  activaPantalla,
  hayUbicacionesVivas,
}: Props): number {
  const [ahora, setAhora] = useState(Date.now);

  useEffect(() => {
    if (!activaPantalla || !hayUbicacionesVivas) return;
    const intervalo = setInterval(() => setAhora(Date.now()), 5000);
    return () => clearInterval(intervalo);
  }, [activaPantalla, hayUbicacionesVivas]);

  return ahora;
}
