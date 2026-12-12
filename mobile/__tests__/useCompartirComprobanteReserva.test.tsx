// Archivo: mobile/__tests__/useCompartirComprobanteReserva.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import type { SolicitudDto } from '../src/data/datasources/ViajesApi';
import { useCompartirComprobanteReserva } from '../src/modules/reservas';

const solicitud = (overrides: Partial<SolicitudDto> = {}) => ({
  id: 'reserva-1',
  estado: 'aceptada',
  origen: 'Villa María',
  destino: 'Córdoba',
  cantidad_asientos: 2,
  creado: '2026-10-31T12:00:00Z',
  pasajeros: [{ nombre_completo: 'Ana Pérez', nombre: 'Ana', apellido: 'Pérez' }],
  ...overrides,
}) as SolicitudDto;

function crearOpciones(overrides: Partial<Parameters<typeof useCompartirComprobanteReserva>[0]> = {}) {
  return {
    detallesViajes: {},
    imprimirArchivo: jest.fn().mockResolvedValue({ uri: 'file:///comprobante.pdf' }),
    compartirDisponible: jest.fn().mockResolvedValue(true),
    imprimir: jest.fn().mockResolvedValue(undefined),
    compartir: jest.fn().mockResolvedValue(undefined),
    mostrarFeedback: jest.fn(),
    ...overrides,
  };
}

describe('useCompartirComprobanteReserva', () => {
  it('genera el PDF y abre el diálogo para compartirlo', async () => {
    const opciones = crearOpciones();
    const { result } = renderHook(() => useCompartirComprobanteReserva(opciones));

    await act(async () => result.current.compartirSolicitudComoPdf(solicitud()));

    expect(opciones.imprimirArchivo).toHaveBeenCalledWith(expect.stringContaining('Villa María'));
    expect(opciones.compartir).toHaveBeenCalledWith('file:///comprobante.pdf', {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Compartir comprobante de reserva',
    });
    expect(opciones.imprimir).not.toHaveBeenCalled();
  });

  it('emite una página y un código de comprobante por cada pasajero de la solicitud', async () => {
    let htmlGenerado = '';
    const imprimirArchivo = jest.fn(async (html: string) => {
      htmlGenerado = html;
      return { uri: 'file:///comprobantes-individuales.pdf', numberOfPages: 2 };
    });
    const opciones = crearOpciones({ imprimirArchivo });
    const { result } = renderHook(() => useCompartirComprobanteReserva(opciones));

    await act(async () => result.current.compartirSolicitudComoPdf(solicitud({
      cantidad_asientos: 2,
      pasajeros: [
        { nombre_completo: 'Ana Pérez', nombre: 'Ana', apellido: 'Pérez' },
        { nombre_completo: 'Luis Gómez', nombre: 'Luis', apellido: 'Gómez' },
      ],
    })));

    expect(htmlGenerado.match(/<main class="hoja">/g)).toHaveLength(2);
    expect(htmlGenerado).toContain('Ana Pérez');
    expect(htmlGenerado).toContain('Luis Gómez');
    expect(htmlGenerado).toContain('RESERVA-1-01');
    expect(htmlGenerado).toContain('RESERVA-1-02');
    expect(opciones.compartir).toHaveBeenCalledWith('file:///comprobantes-individuales.pdf', expect.objectContaining({
      dialogTitle: 'Compartir comprobantes individuales',
    }));
  });

  it('imprime directamente cuando compartir no está disponible', async () => {
    const opciones = crearOpciones({
      compartirDisponible: jest.fn().mockResolvedValue(false),
    });
    const { result } = renderHook(() => useCompartirComprobanteReserva(opciones));

    await act(async () => result.current.compartirSolicitudComoPdf(solicitud()));

    expect(opciones.imprimir).toHaveBeenCalledWith(expect.stringContaining('Córdoba'));
    expect(opciones.compartir).not.toHaveBeenCalled();
  });

  it('informa errores de generación o compartición', async () => {
    const opciones = crearOpciones({
      imprimirArchivo: jest.fn().mockRejectedValue(new Error('No hay espacio')),
    });
    const { result } = renderHook(() => useCompartirComprobanteReserva(opciones));

    await act(async () => result.current.compartirSolicitudComoPdf(solicitud()));

    expect(opciones.mostrarFeedback).toHaveBeenCalledWith('No se pudo generar el PDF', 'No hay espacio');
  });
});
