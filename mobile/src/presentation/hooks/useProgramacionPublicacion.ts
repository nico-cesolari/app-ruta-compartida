// Archivo: mobile/src/presentation/hooks/useProgramacionPublicacion.ts
import { useState } from 'react';

/** Estado de fecha y selector de hora del formulario de publicación. */
export function useProgramacionPublicacion() {
  const [fechaDia, setFechaDia] = useState('');
  const [horaSalida, setHoraSalida] = useState('18:00');
  const [horaSelectorVisible, setHoraSelectorVisible] = useState(false);
  const [horaTemporal, setHoraTemporal] = useState('18:00');

  const abrirSelectorHora = () => {
    setHoraTemporal(horaSalida);
    setHoraSelectorVisible(true);
  };

  const confirmarHora = () => {
    setHoraSalida(horaTemporal);
    setHoraSelectorVisible(false);
  };

  return {
    fechaDia,
    setFechaDia,
    horaSalida,
    setHoraSalida,
    horaSelectorVisible,
    setHoraSelectorVisible,
    horaTemporal,
    setHoraTemporal,
    abrirSelectorHora,
    confirmarHora,
  };
}
