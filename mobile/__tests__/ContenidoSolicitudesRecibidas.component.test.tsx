// Archivo: mobile/__tests__/ContenidoSolicitudesRecibidas.component.test.tsx
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ContenidoSolicitudesRecibidas } from '../src/modules/reservas/presentation/components/ContenidoSolicitudesRecibidas';
import type { ViajeDto } from '../src/modules/viajes';

describe('ContenidoSolicitudesRecibidas', () => {
  it('mantiene visible el contexto del viaje y permite volver a todas las solicitudes', () => {
    const onQuitarFiltroViaje = jest.fn();
    const viaje = {
      id: 'viaje-42',
      origen: 'Leones',
      destino: 'Córdoba',
    } as unknown as ViajeDto;

    const { getByText, getByLabelText, queryByText } = render(
      <ContenidoSolicitudesRecibidas
        viajesPropios={[viaje]}
        viajeIdFiltro="viaje-42"
        onQuitarFiltroViaje={onQuitarFiltroViaje}
        cargando={false}
        error={null}
        busqueda=""
        filtro="pendientes"
        solicitudesRecibidas={[]}
        solicitudesFiltradas={[]}
        paquetesRecibidos={[]}
        cargandoMasPaquetesRecibidos={false}
        hayMasPaquetesRecibidos={false}
        errorPaquetesRecibidos={null}
        onCargarMasPaquetesRecibidos={jest.fn()}
        onReintentarPaquetesRecibidos={jest.fn()}
        seleccionadas={[]}
        puntosEdicion={{}}
        puntoGuardando={null}
        paquetesProcesando={new Set()}
        onCompartirPdf={jest.fn()}
        onCambiarSeleccion={jest.fn()}
        onCambiarPuntoEncuentro={jest.fn()}
        onGuardarPuntoEncuentro={jest.fn()}
        onCancelarPaquete={jest.fn()}
        onCambiarEstadoPaquete={jest.fn()}
      />,
    );

    expect(getByText('SOLICITUDES DE')).toBeTruthy();
    expect(getByText('Leones → Córdoba')).toBeTruthy();
    expect(getByText('Este viaje todavía no tiene solicitudes')).toBeTruthy();
    expect(queryByText('Envíos de tus viajes')).toBeNull();

    fireEvent.press(getByLabelText('Ver solicitudes de todos mis viajes'));
    expect(onQuitarFiltroViaje).toHaveBeenCalledTimes(1);
  });
});
