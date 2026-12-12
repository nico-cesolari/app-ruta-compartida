// Archivo: mobile/__tests__/PasoPasajerosComponentes.test.tsx
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PasajeroReservaBorrador } from '../src/modules/reservas';
import type { PasajeroGuardadoDto } from '../src/data/datasources/ViajesApi';
import { FormularioDatosPasajeroReserva } from '../src/presentation/components/reservas/FormularioDatosPasajeroReserva';
import { SelectorFuentePasajero } from '../src/presentation/components/reservas/SelectorFuentePasajero';
import type { AmigoReservaDto } from '../src/modules/amigos/domain/Amistad';
import { SelectorMetodoPagoPasajero } from '../src/presentation/components/reservas/SelectorMetodoPagoPasajero';

jest.mock('../src/presentation/components/Icono', () => ({ Icono: () => null }));

function crearBorrador(usuarioId: string | null = null): PasajeroReservaBorrador {
  return {
    clave: 'pasajero-1',
    usuario_id: usuarioId,
    nombre: 'Ana',
    apellido: 'Pérez',
    fechaNacimientoTexto: '24/08/1995',
    nacionalidad: 'Argentina',
    genero: 'Femenino',
    tieneCuenta: Boolean(usuarioId),
    modo: 'cargar',
    pasajeroGuardadoId: null,
    guardarEnProximos: false,
    metodoPago: 'efectivo',
  };
}

describe('componentes del paso de pasajeros', () => {
  it('deshabilita un pasajero guardado que ya está asignado a otra plaza', () => {
    const pasajeros = [
      crearBorrador(null),
      { ...crearBorrador('usuario-2'), clave: 'pasajero-2' },
    ];
    const guardado = {
      id: 'guardado-2',
      usuario_id: 'usuario-2',
      nombre: 'Bruno',
      apellido: 'Díaz',
      nombre_completo: 'Bruno Díaz',
    } as PasajeroGuardadoDto;

    render(
      <FormularioDatosPasajeroReserva
        pasajero={pasajeros[0]}
        indice={0}
        pasajeros={pasajeros}
        pasajerosGuardados={[guardado]}
        identidadBorrador={p => p.usuario_id ? 'cuenta:' + p.usuario_id : null}
        identidadGuardada={p => p.usuario_id ? 'cuenta:' + p.usuario_id : null}
        seleccionarGuardado={jest.fn()}
        editarPasajero={jest.fn()}
        formatearFechaNacimiento={valor => valor}
        validarFechaNacimiento={() => null}
      />,
    );

    const sugerencia = screen.getByRole('button', { name: 'Autocompletar con Bruno Díaz' });
    expect(sugerencia.props.accessibilityState?.disabled).toBe(true);
  });

  it('filtra los pasajeros guardados por nombre para autocompletar', () => {
    const pasajerosGuardados = [
      {
        id: 'guardado-ana',
        nombre: 'Ana',
        apellido: 'Pérez',
        nombre_completo: 'Ana Pérez',
      },
      {
        id: 'guardado-bruno',
        nombre: 'Bruno',
        apellido: 'Díaz',
        nombre_completo: 'Bruno Díaz',
      },
    ] as PasajeroGuardadoDto[];
    const { getByLabelText, getByRole, queryByRole } = render(
      <FormularioDatosPasajeroReserva
        pasajero={crearBorrador()}
        indice={0}
        pasajeros={[crearBorrador()]}
        pasajerosGuardados={pasajerosGuardados}
        identidadBorrador={() => null}
        identidadGuardada={() => null}
        seleccionarGuardado={jest.fn()}
        editarPasajero={jest.fn()}
        formatearFechaNacimiento={valor => valor}
        validarFechaNacimiento={() => null}
      />,
    );

    fireEvent.changeText(getByLabelText('Buscar pasajeros guardados'), 'Bruno');

    expect(getByRole('button', { name: 'Autocompletar con Bruno Díaz' })).toBeTruthy();
    expect(queryByRole('button', { name: 'Autocompletar con Ana Pérez' })).toBeNull();
  });

  it('filtra la lista de amigos por nombre o correo', () => {
    const amigos: AmigoReservaDto[] = [
      { google_id: 'amigo-ana', nombre: 'Ana Pérez', email: 'ana@example.com' },
      { google_id: 'amigo-bruno', nombre: 'Bruno Díaz', email: 'bruno@example.com' },
    ];
    const { getByLabelText, getByRole, queryByRole } = render(
      <SelectorFuentePasajero
        pasajero={{ ...crearBorrador(), modo: 'amigos' }}
        indice={0}
        pasajeros={[{ ...crearBorrador(), modo: 'amigos' }]}
        usuario={{ googleId: 'usuario-actual', nombre: 'Usuario' } as never}
        amigos={amigos}
        cargandoAcompanantes={false}
        cambiarModoPasajero={jest.fn()}
        seleccionarYo={jest.fn()}
        seleccionarAmigo={jest.fn()}
        identidadBorrador={p => p.usuario_id ? 'cuenta:' + p.usuario_id : null}
      />,
    );

    fireEvent.changeText(getByLabelText('Buscar amigo por nombre o correo'), 'Bruno');

    expect(getByRole('radio', { name: 'Seleccionar amigo Bruno Díaz para pasajero 1' })).toBeTruthy();
    expect(queryByRole('radio', { name: 'Seleccionar amigo Ana Pérez para pasajero 1' })).toBeNull();
  });

  it('muestra el error de validación de fecha en el campo manual', () => {
    render(
      <FormularioDatosPasajeroReserva
        pasajero={crearBorrador()}
        indice={0}
        pasajeros={[crearBorrador()]}
        pasajerosGuardados={[]}
        identidadBorrador={() => null}
        identidadGuardada={() => null}
        seleccionarGuardado={jest.fn()}
        editarPasajero={jest.fn()}
        formatearFechaNacimiento={valor => valor}
        validarFechaNacimiento={() => 'La fecha no es válida.'}
      />,
    );

    expect(screen.getByRole('alert').props.children).toBe('La fecha no es válida.');
  });

  it('delega el cambio de método de pago con el índice y la política global', () => {
    const cambiarMetodoPago = jest.fn();
    render(
      <SelectorMetodoPagoPasajero
        pasajero={crearBorrador()}
        indice={2}
        metodosPagoDisponibles={['efectivo', 'transferencia']}
        etiquetaMetodoPago={metodo => metodo}
        enviando={false}
        mismoMetodoPagoParaTodos
        cambiarMetodoPago={cambiarMetodoPago}
      />,
    );

    fireEvent.press(screen.getByRole('radio', { name: 'Método de pago del pasajero 3: transferencia' }));

    expect(cambiarMetodoPago).toHaveBeenCalledWith(2, 'transferencia', true);
  });
});
