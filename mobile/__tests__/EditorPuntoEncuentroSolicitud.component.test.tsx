// Archivo: mobile/__tests__/EditorPuntoEncuentroSolicitud.component.test.tsx
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { EditorPuntoEncuentroSolicitud } from '../src/modules/reservas/presentation/components/EditorPuntoEncuentroSolicitud';

const propsBase = {
  pasajeroNombre: 'Ana',
  valor: 'Terminal de Ómnibus',
  valorGuardado: 'Terminal de Ómnibus',
  actualizado: '2026-11-24T12:30:00.000Z',
  guardando: false,
  onCambiar: jest.fn(),
  onGuardar: jest.fn(),
};

describe('EditorPuntoEncuentroSolicitud', () => {
  beforeEach(() => jest.clearAllMocks());

  it('resume el punto guardado y deja la edición cerrada por defecto', () => {
    const { getByText, queryByLabelText, getByLabelText } = render(
      <EditorPuntoEncuentroSolicitud {...propsBase} />,
    );

    expect(getByText('UBICACIÓN COMPARTIDA')).toBeTruthy();
    expect(getByText('Terminal de Ómnibus')).toBeTruthy();
    expect(getByLabelText('Editar punto de encuentro')).toBeTruthy();
    expect(queryByLabelText('Punto de encuentro para Ana')).toBeNull();
  });

  it('abre el campo de edición y permite guardar el nuevo punto', () => {
    const { getByLabelText, getByText, rerender, queryByLabelText } = render(
      <EditorPuntoEncuentroSolicitud {...propsBase} />,
    );

    fireEvent.press(getByLabelText('Editar punto de encuentro'));
    const campo = getByLabelText('Punto de encuentro para Ana');
    fireEvent.changeText(campo, 'Plaza principal');
    fireEvent.press(getByText('Guardar punto'));

    expect(propsBase.onCambiar).toHaveBeenCalledWith('Plaza principal');
    expect(propsBase.onGuardar).toHaveBeenCalledTimes(1);

    rerender(
      <EditorPuntoEncuentroSolicitud
        {...propsBase}
        valor="Plaza principal"
        valorGuardado="Plaza principal"
      />,
    );
    return waitFor(() => expect(queryByLabelText('Punto de encuentro para Ana')).toBeNull());
  });

  it('permite cancelar la edición y restaura el punto compartido', () => {
    const { getByLabelText, getByText, queryByLabelText } = render(
      <EditorPuntoEncuentroSolicitud {...propsBase} />,
    );

    fireEvent.press(getByLabelText('Editar punto de encuentro'));
    fireEvent.changeText(getByLabelText('Punto de encuentro para Ana'), 'Terminal nueva');
    fireEvent.press(getByLabelText('Cancelar edición del punto de encuentro'));

    expect(propsBase.onCambiar).toHaveBeenLastCalledWith('Terminal de Ómnibus');
    expect(queryByLabelText('Punto de encuentro para Ana')).toBeNull();
    expect(getByText('Terminal de Ómnibus')).toBeTruthy();
  });

  it('mantiene abierto el formulario cuando todavía no hay un punto guardado', () => {
    const { getByLabelText, queryByText } = render(
      <EditorPuntoEncuentroSolicitud
        {...propsBase}
        valor=""
        valorGuardado=""
        actualizado={null}
      />,
    );

    expect(getByLabelText('Punto de encuentro para Ana')).toBeTruthy();
    expect(queryByText('UBICACIÓN COMPARTIDA')).toBeNull();
  });
});
