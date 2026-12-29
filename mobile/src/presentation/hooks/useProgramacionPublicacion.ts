// Archivo: mobile/src/presentation/hooks/useProgramacionPublicacion.ts
import { useState } from 'react';

/** Estado de fechas individuales y hora de salida del formulario de publicación. */
export function useProgramacionPublicacion() {
  const [fechasSeleccionadas, setFechasSeleccionadasInternas] = useState<string[]>([]);
  const [horaSalida, setHoraSalida] = useState('18:00');
  const [horaSelectorVisible, setHoraSelectorVisible] = useState(false);
  const [horaTemporal, setHoraTemporal] = useState('18:00');

  const setFechasSeleccionadas = (fechas: string[]) => {
    setFechasSeleccionadasInternas([...new Set(fechas.filter(Boolean))].sort());
  };
  const fechaDia = fechasSeleccionadas[0] ?? '';
  const setFechaDia = (fecha: string) => setFechasSeleccionadas(fecha ? [fecha] : []);

  const abrirSelectorHora = () => {
    setHoraTemporal(horaSalida);
    setHoraSelectorVisible(true);
  };

  const confirmarHora = (horaConfirmada = horaTemporal) => {
    setHoraTemporal(horaConfirmada);
    setHoraSalida(horaConfirmada);
    setHoraSelectorVisible(false);
  };

  return {
    fechaDia, setFechaDia, fechasSeleccionadas, setFechasSeleccionadas,
    horaSalida, setHoraSalida, horaSelectorVisible, setHoraSelectorVisible,
    horaTemporal, setHoraTemporal, abrirSelectorHora, confirmarHora,
  };
}
