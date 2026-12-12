// Archivo: mobile/__tests__/FiltrosExtraBusqueda.test.tsx
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { FiltrosExtraBusqueda } from '../src/presentation/components/inicio/FiltrosExtraBusqueda';
import { IdiomaProvider } from '../src/presentation/context/IdiomaContext';

jest.mock('../src/presentation/components/HojaInferior', () => ({
  HojaInferior: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function FiltrosDePrueba({ onCerrar = () => undefined }: { onCerrar?: () => void }) {
  const [soloVerificados, setSoloVerificados] = useState(false);
  return (
    <IdiomaProvider>
    <FiltrosExtraBusqueda
      visible
      reducirMovimiento
      eventos={[]}
      evento=""
      setEvento={() => undefined}
      eventoElegido={null}
      setEventoElegido={() => undefined}
      precioMaximo=""
      setPrecioMaximo={() => undefined}
      franjaHorario=""
      setFranjaHorario={() => undefined}
      tipoVehiculo=""
      setTipoVehiculo={() => undefined}
      aceptaMascotas={false}
      setAceptaMascotas={() => undefined}
      soloVerificados={soloVerificados}
      setSoloVerificados={setSoloVerificados}
      aceptaPaquetes={false}
      setAceptaPaquetes={() => undefined}
      onCerrar={onCerrar}
    />
    </IdiomaProvider>
  );
}

describe('FiltrosExtraBusqueda', () => {
  it('cierra el panel con una acción que no promete ejecutar la búsqueda', () => {
    const onCerrar = jest.fn();
    const pantalla = render(<FiltrosDePrueba onCerrar={onCerrar} />);

    expect(pantalla.getByRole('button', { name: 'Cerrar filtros y volver al formulario de búsqueda' })).toBeTruthy();
    expect(pantalla.queryByText('Ver viajes')).toBeNull();

    fireEvent.press(pantalla.getByRole('button', { name: 'Cerrar filtros y volver al formulario de búsqueda' }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('activa y desactiva el filtro de conductores verificados', () => {
    const pantalla = render(<FiltrosDePrueba />);
    const filtro = pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' });

    expect(filtro.props.accessibilityState).toEqual({ checked: false });
    fireEvent.press(filtro);
    expect(pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' }).props.accessibilityState)
      .toEqual({ checked: true });

    fireEvent.press(pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' }));
    expect(pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' }).props.accessibilityState)
      .toEqual({ checked: false });
  });

  it('restablece también el filtro de conductores verificados', () => {
    const pantalla = render(<FiltrosDePrueba />);
    fireEvent.press(pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' }));
    fireEvent.press(pantalla.getByRole('button', { name: 'Restablecer' }));

    expect(pantalla.getByRole('checkbox', { name: 'Solo conductores verificados' }).props.accessibilityState)
      .toEqual({ checked: false });
  });
});
