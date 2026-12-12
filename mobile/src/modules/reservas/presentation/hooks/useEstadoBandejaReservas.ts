// Archivo: mobile/src/modules/reservas/presentation/hooks/useEstadoBandejaReservas.ts
import { useEffect, useRef, useState } from 'react';

export type VistaReservas = 'mias' | 'recibidas';
export type FiltroSolicitudesReservas = 'pendientes' | 'confirmadas' | 'cerradas';

interface OpcionesEstadoBandejaReservas {
  reservaEntradaId?: string | null;
  vistaInicial?: VistaReservas;
  viajeIdInicial?: string | null;
  navegacionId?: number;
}

/** Estado de navegación y filtros de la bandeja, sin acceso a datos ni servicios. */
export function useEstadoBandejaReservas({
  reservaEntradaId,
  vistaInicial = 'mias',
  viajeIdInicial = null,
  navegacionId,
}: OpcionesEstadoBandejaReservas) {
  const [vista, setVista] = useState<VistaReservas>(vistaInicial);
  const [viajeIdFiltro, setViajeIdFiltro] = useState<string | null>(viajeIdInicial);
  const [busquedaSolicitudesRecibidas, setBusquedaSolicitudesRecibidas] = useState('');
  const [filtroSolicitudesRecibidas, setFiltroSolicitudesRecibidas] =
    useState<FiltroSolicitudesReservas>('pendientes');
  const navegacionAnteriorRef = useRef(navegacionId);
  const vistaInicialAnteriorRef = useRef(vistaInicial);

  useEffect(() => {
    const nuevaNavegacion = navegacionId !== navegacionAnteriorRef.current;
    const cambioDeModo = vistaInicial !== vistaInicialAnteriorRef.current;
    if (!nuevaNavegacion && !cambioDeModo) return;

    navegacionAnteriorRef.current = navegacionId;
    vistaInicialAnteriorRef.current = vistaInicial;
    // Una nueva navegación push o un cambio de modo restablece la bandeja
    // al destino coherente, incluso si el usuario la había filtrado manualmente.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVista(vistaInicial);
    setViajeIdFiltro(viajeIdInicial);
    setBusquedaSolicitudesRecibidas('');
    setFiltroSolicitudesRecibidas('pendientes');
  }, [navegacionId, vistaInicial, viajeIdInicial]);

  useEffect(() => {
    if (!reservaEntradaId) return;
    // Una reserva recién enviada siempre vuelve a la cronología del pasajero.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- La confirmación debe devolver la bandeja a Mis reservas.
    setVista('mias');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- La nueva solicitud inicia en el filtro predeterminado.
    setFiltroSolicitudesRecibidas('pendientes');
    setBusquedaSolicitudesRecibidas('');
    setViajeIdFiltro(null);
  }, [reservaEntradaId]);

  return {
    vista,
    setVista,
    viajeIdFiltro,
    setViajeIdFiltro,
    busquedaSolicitudesRecibidas,
    setBusquedaSolicitudesRecibidas,
    filtroSolicitudesRecibidas,
    setFiltroSolicitudesRecibidas,
  };
}
