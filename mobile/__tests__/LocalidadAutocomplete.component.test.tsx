// Archivo: mobile/__tests__/LocalidadAutocomplete.component.test.tsx
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SelectorLocalidad } from '../src/presentation/components/LocalidadAutocomplete';

jest.mock('../src/presentation/context/IdiomaContext', () => ({
  useIdioma: () => ({
    t: (clave: string) => ({
      'locality.clearText': 'Borrar texto',
      'locality.minimumCharacters': 'Escribí al menos 2 caracteres para buscar una localidad.',
      'locality.searching': 'Buscando localidades…',
      'locality.suggestions': 'Sugerencias',
      'locality.searchResultsOne': '1 localidad encontrada',
      'locality.searchResults': '{count} localidades encontradas',
      'locality.selected': 'Localidad elegida: {name}',
      'locality.catalogError': 'No se pudo consultar el catálogo de localidades.',
      'locality.notFound': 'No encontramos «{query}».',
      'locality.retrySearch': 'Reintentar búsqueda',
      'locality.select': 'Seleccionar {name}, {province}',
      'locality.selectName': 'Seleccionar {name}',
    }[clave] ?? clave),
  }),
}));

jest.mock('../src/presentation/components/Icono', () => ({
  Icono: () => null,
}));

describe('SelectorLocalidad', () => {
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('orienta a la persona cuando todavía escribió menos de dos caracteres', () => {
    render(
      <SelectorLocalidad
        placeholder="Buscar ciudad o localidad"
        onSeleccionar={jest.fn()}
      />,
    );

    const campo = screen.getByPlaceholderText('Buscar ciudad o localidad');
    fireEvent(campo, 'focus');
    fireEvent.changeText(campo, 'V');

    expect(screen.getByText('Escribí al menos 2 caracteres para buscar una localidad.')).toBeTruthy();
    expect(screen.queryByText('No encontramos «V».')).toBeNull();
  });

  it('cancela la consulta anterior de GeoRef cuando cambia el texto buscado', () => {
    jest.useFakeTimers();
    const señales: AbortSignal[] = [];
    const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation((_url, opciones) => {
      if (opciones?.signal) señales.push(opciones.signal as AbortSignal);
      return new Promise<Response>(() => undefined);
    });

    render(
      <SelectorLocalidad
        placeholder="Buscar ciudad o localidad"
        onSeleccionar={jest.fn()}
      />,
    );

    const campo = screen.getByPlaceholderText('Buscar ciudad o localidad');
    fireEvent.changeText(campo, 'Villa');
    act(() => jest.advanceTimersByTime(351));
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.changeText(campo, 'Córdoba');
    expect(señales[0]?.aborted).toBe(true);
  });

  it('muestra el conteo y la provincia antes de permitir elegir una coincidencia', async () => {
    jest.useFakeTimers();
    let resolver: ((respuesta: Response) => void) | undefined;
    const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(
      () => new Promise<Response>(resolve => { resolver = resolve; }),
    );
    const onSeleccionar = jest.fn();

    render(
      <SelectorLocalidad
        placeholder="Buscar ciudad o localidad"
        target="destino"
        onSeleccionar={onSeleccionar}
      />,
    );

    fireEvent.changeText(screen.getByPlaceholderText('Buscar ciudad o localidad'), 'Villa');
    act(() => {
      jest.advanceTimersByTime(351);
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolver?.({
        ok: true,
        json: async () => ({
          localidades: [{
            id: 'villa-maria',
            nombre: 'Villa María',
            provincia: { nombre: 'Córdoba' },
            centroide: { lat: -32.40751, lon: -63.24016 },
          }],
        }),
      } as Response);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('1 localidad encontrada')).toBeTruthy();
    expect(screen.getByText('Villa María')).toBeTruthy();
    expect(screen.getByText('Córdoba')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Seleccionar Villa María, Córdoba' }));
    expect(onSeleccionar).toHaveBeenCalledWith(
      expect.objectContaining({ etiqueta: 'Villa María, Córdoba' }),
      'destino',
    );
  });

  it('busca sin exigir tildes y conserva los acentos del resultado elegido', async () => {
    jest.useFakeTimers();
    let resolver: ((respuesta: Response) => void) | undefined;
    jest.spyOn(global, 'fetch').mockImplementation(
      () => new Promise<Response>(resolve => { resolver = resolve; }),
    );
    const onSeleccionar = jest.fn();

    render(
      <SelectorLocalidad
        placeholder="Buscar ciudad o localidad"
        onSeleccionar={onSeleccionar}
      />,
    );

    fireEvent.changeText(screen.getByPlaceholderText('Buscar ciudad o localidad'), 'Cordoba');
    act(() => {
      jest.advanceTimersByTime(351);
    });

    await act(async () => {
      resolver?.({
        ok: true,
        json: async () => ({
          localidades: [{
            id: 'cordoba-capital',
            nombre: 'Córdoba',
            provincia: { nombre: 'Córdoba' },
            centroide: { lat: -31.4167, lon: -64.1833 },
          }],
        }),
      } as Response);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('Córdoba')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Seleccionar Córdoba, Córdoba' }));
    expect(onSeleccionar).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Córdoba', etiqueta: 'Córdoba, Córdoba' }),
      'origen',
    );
  });

  it('consulta GeoRef sin insertar indicadores que desplacen el campo de escritura', async () => {
    jest.useFakeTimers();
    jest.spyOn(global, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));

    render(
      <SelectorLocalidad
        placeholder="Buscar ciudad o localidad"
        onSeleccionar={jest.fn()}
      />,
    );

    const campo = screen.getByPlaceholderText('Buscar ciudad o localidad');
    fireEvent.changeText(campo, 'Córdoba');

    await act(async () => {
      jest.advanceTimersByTime(351);
    });

    expect(screen.queryByTestId('estado-buscando-localidades')).toBeNull();
    expect(screen.queryByText('Buscando localidades…')).toBeNull();
    expect(campo.props.accessibilityState?.busy).toBe(true);
  });
  it('elimina también la localidad del formulario padre al tocar la X del campo', () => {
    const onSeleccionar = jest.fn();
    const villaMaria = {
      id: 'villa-maria',
      nombre: 'Villa María',
      provincia: 'Córdoba',
      etiqueta: 'Villa María, Córdoba',
    };

    render(
      <SelectorLocalidad
        placeholder="Elegí destino"
        target="destino"
        value={villaMaria}
        onSeleccionar={onSeleccionar}
      />,
    );

    const campo = screen.getByPlaceholderText('Elegí destino');
    expect(campo.props.value).toBe('Villa María');

    fireEvent.press(screen.getByRole('button', { name: 'Borrar texto' }));

    expect(onSeleccionar).toHaveBeenCalledWith(null, 'destino');
    expect(screen.getByPlaceholderText('Elegí destino').props.value).toBe('');
  });


  it('mantiene estable el estado sin resultados cuando solo se actualiza la ubicación de referencia', async () => {
    jest.useFakeTimers();
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ localidades: [] }),
    } as Response);

    const { rerender } = render(
      <SelectorLocalidad
        placeholder="Elegí origen"
        onSeleccionar={jest.fn()}
        ubicacionReferencia={{ latitud: -31.4, longitud: -64.2 }}
      />,
    );

    const campo = screen.getByPlaceholderText('Elegí origen');
    fireEvent(campo, 'focus');
    fireEvent.changeText(campo, 'Calle sin coincidencias');
    await act(async () => {
      jest.advanceTimersByTime(351);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('No encontramos «Calle sin coincidencias».')).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    rerender(
      <SelectorLocalidad
        placeholder="Elegí origen"
        onSeleccionar={jest.fn()}
        ubicacionReferencia={{ latitud: -31.41, longitud: -64.21 }}
      />,
    );

    expect(screen.getByText('No encontramos «Calle sin coincidencias».')).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

});
