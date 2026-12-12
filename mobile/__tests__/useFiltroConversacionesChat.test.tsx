// Archivo: mobile/__tests__/useFiltroConversacionesChat.test.tsx
import { renderHook } from '@testing-library/react-native';
import type {
  ConversacionAmigo,
  ConversacionViaje,
} from '../src/modules/mensajeria';
import { useFiltroConversacionesChat } from '../src/presentation/hooks/useFiltroConversacionesChat';

const viajes = [
  {
    id: 'viaje-1',
    nombreOtro: 'José Álvarez',
    origen: 'Villa María, Córdoba',
    destino: 'Rosario, Santa Fe',
    ultimoMensaje: 'Salimos temprano',
  },
  {
    id: 'viaje-2',
    nombreOtro: 'María López',
    origen: 'Córdoba',
    destino: 'Bell Ville',
    ultimoMensaje: 'Tengo lugar',
  },
] as unknown as ConversacionViaje[];

const amigos = [
  {
    id: 'amigo-1',
    nombreOtro: 'Josefina',
    emailOtro: 'josefina@example.com',
    ultimoMensaje: 'Hola, ¿cómo estás?',
  },
  {
    id: 'amigo-2',
    nombreOtro: 'Pedro',
    emailOtro: 'pedro@example.com',
    ultimoMensaje: 'Nos vemos',
  },
] as unknown as ConversacionAmigo[];

describe('useFiltroConversacionesChat', () => {
  it('normaliza mayúsculas y acentos en la búsqueda de viajes', () => {
    const { result } = renderHook(() => useFiltroConversacionesChat({
      viajes,
      amigos,
      busqueda: ' JOSE ',
    }));

    expect(result.current.consulta).toBe('jose');
    expect(result.current.viajesFiltrados.map(item => item.id)).toEqual(['viaje-1']);
    expect(result.current.amigosFiltrados.map(item => item.id)).toEqual(['amigo-1']);
  });

  it('devuelve las listas originales cuando no hay búsqueda', () => {
    const { result } = renderHook(() => useFiltroConversacionesChat({
      viajes,
      amigos,
      busqueda: '   ',
    }));

    expect(result.current.viajesFiltrados).toBe(viajes);
    expect(result.current.amigosFiltrados).toBe(amigos);
  });

  it('busca por localidad y por correo sin cruzar los tipos de conversación', () => {
    const porLocalidad = renderHook(() => useFiltroConversacionesChat({
      viajes,
      amigos,
      busqueda: 'villa maria',
    }));
    expect(porLocalidad.result.current.viajesFiltrados.map(item => item.id))
      .toEqual(['viaje-1']);
    expect(porLocalidad.result.current.amigosFiltrados).toHaveLength(0);

    const porCorreo = renderHook(() => useFiltroConversacionesChat({
      viajes,
      amigos,
      busqueda: 'PEDRO@EXAMPLE.COM',
    }));
    expect(porCorreo.result.current.viajesFiltrados).toHaveLength(0);
    expect(porCorreo.result.current.amigosFiltrados.map(item => item.id))
      .toEqual(['amigo-2']);
  });
});
