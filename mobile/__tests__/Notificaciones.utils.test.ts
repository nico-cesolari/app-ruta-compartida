// Archivo: mobile/__tests__/Notificaciones.utils.test.ts
import type { NotificacionDto } from '../src/modules/viajes';
import { agruparNotificacionesPorFecha, buscarNotificaciones, filtrarNotificacionesPorEstado, ordenarPorFecha } from '../src/presentation/utils/Notificaciones.utils';
import { presentarNotificacion } from '../src/presentation/utils/PresentarNotificacion';

function crearNotificacion(id: string, creado: string): NotificacionDto {
  return {
    id,
    tipo: 'mensaje',
    titulo: id,
    cuerpo: '',
    referencia_tipo: 'mensaje',
    referencia_id: 'conversacion-1',
    creado,
    leida: 0,
  };
}

describe('ordenarPorFecha', () => {
  it('ordena de más reciente a más antigua sin modificar la lista original', () => {
    const entrada = [
      crearNotificacion('antigua', '2026-11-05T10:00:00.000Z'),
      crearNotificacion('reciente', '2026-11-07T10:00:00.000Z'),
      crearNotificacion('media', '2026-11-06T10:00:00.000Z'),
    ];

    const resultado = ordenarPorFecha(entrada);

    expect(resultado.map(n => n.id)).toEqual(['reciente', 'media', 'antigua']);
    expect(entrada.map(n => n.id)).toEqual(['antigua', 'reciente', 'media']);
  });

  it('no falla ante fechas inválidas', () => {
    const entrada = [
      crearNotificacion('sin-fecha', 'fecha-invalida'),
      crearNotificacion('con-fecha', '2026-11-07T10:00:00.000Z'),
    ];

    expect(() => ordenarPorFecha(entrada)).not.toThrow();
    expect(ordenarPorFecha(entrada)).toHaveLength(2);
  });
});

describe('agruparNotificacionesPorFecha', () => {
  it('separa por día argentino y estado de lectura en orden reciente primero', () => {
    const entrada = [
      { ...crearNotificacion('leida-hoy', '2026-11-30T16:00:00.000Z'), leida: 1 },
      crearNotificacion('sin-leer-hoy', '2026-11-30T15:00:00.000Z'),
      crearNotificacion('ayer', '2026-11-29T15:00:00.000Z'),
      crearNotificacion('antigua', '2026-11-22T15:00:00.000Z'),
    ];

    const grupos = agruparNotificacionesPorFecha(
      entrada,
      new Date('2026-11-30T15:00:00.000Z'),
    );

    expect(grupos.map(grupo => grupo.etiqueta)).toEqual(['HOY', 'AYER', 'DOMINGO 22 DE NOVIEMBRE']);
    expect(grupos[0].sinLeer.map(n => n.id)).toEqual(['sin-leer-hoy']);
    expect(grupos[0].leidas.map(n => n.id)).toEqual(['leida-hoy']);
  });

  it('agrupa las fechas inválidas en un bloque seguro y mantiene todas las notificaciones', () => {
    const grupos = agruparNotificacionesPorFecha([
      crearNotificacion('invalida', 'fecha-invalida'),
    ], new Date('2026-11-30T15:00:00.000Z'));

    expect(grupos).toHaveLength(1);
    expect(grupos[0].etiqueta).toBe('FECHA NO DISPONIBLE');
    expect(grupos[0].sinLeer).toHaveLength(1);
  });
});

describe('presentarNotificacion', () => {
  it('prioriza el nombre real de quien solicita y pluraliza los asientos', () => {
    const notificacion = {
      id: 'nueva',
      tipo: 'nueva_solicitud',
      titulo: 'Nueva solicitud de reserva',
      cuerpo: 'Florencia solicita 2 asientos.',
      referencia_tipo: 'solicitud',
      referencia_id: 'viaje-1',
      creado: '2026-11-23T10:00:00.000Z',
      leida: 0,
      actor_nombre: 'Florencia',
      cantidad_asientos: 2,
    } as NotificacionDto;

    expect(presentarNotificacion(notificacion)).toEqual({
      titulo: 'Florencia',
      descripcion: 'Solicita 2 asientos',
      accion: 'Ver solicitud',
      nombreAvatar: 'Florencia',
    });
  });

  it('presenta un resumen compacto con conteo de mensajes no leídos', () => {
    const notificacion = {
      ...crearNotificacion('grupo-chat', '2026-11-23T10:00:00.000Z'),
      tipo: 'mensaje',
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-ultimo',
      actor_nombre: 'Nicolás',
      chat_tipo: 'viaje',
      chat_conversacion_id: 'chat-viaje',
      cantidad_agrupada: 4,
      cantidad_no_leidas: 2,
      vista_previa: 'Estoy llegando al punto de encuentro',
    } as NotificacionDto;

    expect(presentarNotificacion(notificacion)).toEqual({
      titulo: 'Nicolás',
      descripcion: '2 mensajes nuevos · Estoy llegando al punto de encuentro',
      accion: 'Abrir chat',
      nombreAvatar: 'Nicolás',
    });
  });

  it('pluraliza correctamente un único mensaje pendiente', () => {
    const notificacion = {
      ...crearNotificacion('grupo-chat', '2026-11-23T10:00:00.000Z'),
      tipo: 'mensaje',
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-ultimo',
      actor_nombre: 'Nicolás',
      chat_tipo: 'viaje',
      chat_conversacion_id: 'chat-viaje',
      cantidad_agrupada: 1,
      cantidad_no_leidas: 1,
      vista_previa: 'Hola',
    } as NotificacionDto;

    expect(presentarNotificacion(notificacion).descripcion).toBe('1 mensaje nuevo · Hola');
  });

  it('presenta la acción adecuada para abrir mensajes sin alterar el contenido', () => {
    const notificacion = {
      id: 'mensaje',
      tipo: 'mensaje',
      titulo: 'Nuevo mensaje',
      cuerpo: 'Te escribieron sobre el viaje.',
      referencia_tipo: 'amigo_mensaje',
      referencia_id: 'chat-1',
      creado: '2026-11-23T10:00:00.000Z',
      leida: 0,
    } as NotificacionDto;

    expect(presentarNotificacion(notificacion)).toEqual({
      titulo: 'Nuevo mensaje',
      descripcion: 'Te escribieron sobre el viaje.',
      accion: 'Abrir chat',
      nombreAvatar: 'Nuevo mensaje',
    });
  });

  it('usa un texto seguro cuando no hay autor ni título', () => {
    const notificacion = {
      id: 'mensaje-sin-autor',
      tipo: 'mensaje',
      titulo: '',
      cuerpo: 'Tenés una actualización.',
      referencia_tipo: 'viaje_seguimiento',
      referencia_id: 'viaje-1',
      creado: '2026-11-23T10:00:00.000Z',
      leida: 1,
    } as NotificacionDto;

    expect(presentarNotificacion(notificacion)).toEqual({
      titulo: 'Notificación',
      descripcion: 'Tenés una actualización.',
      accion: 'Ver seguimiento',
      nombreAvatar: 'Ruta Compartida',
    });
  });
});


describe('filtrarNotificacionesPorEstado', () => {
  it('devuelve todas las notificaciones sin modificar el arreglo original', () => {
    const entrada = [
      crearNotificacion('nueva', '2026-11-07T10:00:00.000Z'),
      { ...crearNotificacion('leida', '2026-11-06T10:00:00.000Z'), leida: 1 },
    ];

    expect(filtrarNotificacionesPorEstado(entrada, 'todas')).toBe(entrada);
    expect(entrada).toHaveLength(2);
  });

  it('separa notificaciones pendientes de las ya leídas', () => {
    const entrada = [
      crearNotificacion('nueva', '2026-11-07T10:00:00.000Z'),
      { ...crearNotificacion('leida', '2026-11-06T10:00:00.000Z'), leida: 1 },
    ];

    expect(filtrarNotificacionesPorEstado(entrada, 'sin-leer').map(n => n.id)).toEqual(['nueva']);
    expect(filtrarNotificacionesPorEstado(entrada, 'leidas').map(n => n.id)).toEqual(['leida']);
  });
});


describe('buscarNotificaciones', () => {
  it('encuentra por autor, título y cuerpo ignorando mayúsculas y acentos', () => {
    const entrada = [
      { ...crearNotificacion('reserva', '2026-11-07T10:00:00.000Z'), titulo: 'Solicitud de reserva', actor_nombre: 'José Álvarez' },
      { ...crearNotificacion('chat', '2026-11-06T10:00:00.000Z'), titulo: 'Nuevo mensaje', cuerpo: 'Hablemos del viaje' },
    ] as NotificacionDto[];
    expect(buscarNotificaciones(entrada, 'jose').map(n => n.id)).toEqual(['reserva']);
    expect(buscarNotificaciones(entrada, 'VIAJE').map(n => n.id)).toEqual(['chat']);
  });

  it('devuelve la misma lista cuando la búsqueda está vacía', () => {
    const entrada = [crearNotificacion('aviso', '2026-11-07T10:00:00.000Z')];
    expect(buscarNotificaciones(entrada, '  ')).toBe(entrada);
  });

  it('no encuentra coincidencias inexistentes', () => {
    const entrada = [crearNotificacion('aviso', '2026-11-07T10:00:00.000Z')];
    expect(buscarNotificaciones(entrada, 'aeropuerto')).toEqual([]);
  });
});
