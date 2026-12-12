// Archivo: mobile/__tests__/PrepararSolicitudesRecibidas.test.ts
import { prepararSolicitudesRecibidas } from '../src/modules/reservas';

type Solicitud = {
  id: string;
  viaje_id?: string;
  estado: string;
  pasajero_nombre?: string | null;
  viajeResumen?: string | null;
  conductor_nombre?: string | null;
  punto_encuentro?: string | null;
  pasajeros?: { nombre_completo?: string | null; nombre?: string | null; apellido?: string | null; metodo_pago?: string | null }[] | null;
  metodo_pago?: string | null;
  viaja_con_mascota?: boolean | null;
  detalle_mascotas?: string | null;
  viaja_con_bebe?: boolean | null;
  detalle_bebes?: string | null;
};

const solicitudes: Solicitud[] = [
  { id: '1', estado: 'pendiente', pasajero_nombre: 'María', viajeResumen: 'Villa María → Córdoba' },
  { id: '2', estado: 'aceptada', pasajero_nombre: 'Juan', viajeResumen: 'Rosario → Santa Fe' },
  { id: '3', estado: 'rechazada', pasajero_nombre: 'Ana', punto_encuentro: 'Terminal' },
  { id: '4', estado: 'cancelada', pasajero_nombre: 'Pedro' },
];

describe('prepararSolicitudesRecibidas', () => {
  it('busca por pasajero, ruta y punto de encuentro ignorando acentos', () => {
    expect(prepararSolicitudesRecibidas(solicitudes, 'maria', 'pendientes').filtradas.map(s => s.id)).toEqual(['1']);
    expect(prepararSolicitudesRecibidas(solicitudes, 'terminal', 'cerradas').filtradas.map(s => s.id)).toEqual(['3']);
  });

  it('combina varias palabras en cualquier orden aunque pertenezcan a campos distintos', () => {
    const resultado = prepararSolicitudesRecibidas(solicitudes, 'Córdoba MARIA', 'pendientes');
    expect(resultado.filtradas.map(s => s.id)).toEqual(['1']);
  });

  it('busca dentro de pasajeros declarados, medios de pago y condiciones especiales', () => {
    const solicitud: Solicitud = {
      id: '5',
      estado: 'aceptada',
      pasajero_nombre: 'Rocío',
      viajeResumen: 'Villa María → Córdoba',
      punto_encuentro: 'Terminal de ómnibus',
      pasajeros: [
        { nombre: 'Ana', apellido: 'Pérez', metodo_pago: 'mercadopago' },
      ],
      viaja_con_mascota: true,
      detalle_mascotas: 'Transportadora azul',
      viaja_con_bebe: true,
      detalle_bebes: 'Sillita infantil',
      metodo_pago: 'efectivo',
    };

    expect(prepararSolicitudesRecibidas([solicitud], 'ana terminal', 'confirmadas').filtradas)
      .toHaveLength(1);
    expect(prepararSolicitudesRecibidas([solicitud], 'mercado pago', 'confirmadas').filtradas)
      .toHaveLength(1);
    expect(prepararSolicitudesRecibidas([solicitud], 'mascota transportadora', 'confirmadas').filtradas)
      .toHaveLength(1);
    expect(prepararSolicitudesRecibidas([solicitud], 'bebe sillita', 'confirmadas').filtradas)
      .toHaveLength(1);
  });

  it('aplica cada categoría sin alterar los contadores globales', () => {
    const resultado = prepararSolicitudesRecibidas(solicitudes, '', 'confirmadas');
    expect(resultado.filtradas.map(s => s.id)).toEqual(['2']);
    expect(resultado.conteos).toEqual({ pendientes: 1, confirmadas: 1, cerradas: 2 });
    expect(resultado.coincidentes).toHaveLength(4);
  });

  it('limita búsqueda, filtros y contadores al viaje solicitado', () => {
    const porViaje: Solicitud[] = [
      { id: 'a', viaje_id: 'viaje-a', estado: 'pendiente', pasajero_nombre: 'Ana' },
      { id: 'b', viaje_id: 'viaje-a', estado: 'aceptada', pasajero_nombre: 'Bruno' },
      { id: 'c', viaje_id: 'viaje-b', estado: 'pendiente', pasajero_nombre: 'Carla' },
      { id: 'd', viaje_id: 'viaje-b', estado: 'rechazada', pasajero_nombre: 'Diego' },
    ];

    const resultado = prepararSolicitudesRecibidas(porViaje, '', 'pendientes', 'viaje-a');
    expect(resultado.filtradas.map(solicitud => solicitud.id)).toEqual(['a']);
    expect(resultado.coincidentes.map(solicitud => solicitud.id)).toEqual(['a', 'b']);
    expect(resultado.conteos).toEqual({ pendientes: 1, confirmadas: 1, cerradas: 0 });
  });

  it('no aplica un filtro contextual si no se proporciona el identificador', () => {
    const resultado = prepararSolicitudesRecibidas(solicitudes, '', 'pendientes');
    expect(resultado.conteos).toEqual({ pendientes: 1, confirmadas: 1, cerradas: 2 });
  });

  it('descarta filas nulas al calcular resultados y contadores', () => {
    const resultado = prepararSolicitudesRecibidas(
      [null, ...solicitudes],
      '',
      'pendientes',
    );

    expect(resultado.filtradas.map(s => s.id)).toEqual(['1']);
    expect(resultado.conteos).toEqual({ pendientes: 1, confirmadas: 1, cerradas: 2 });
  });

  it('no muta la colección de entrada y no confunde estados desconocidos con cerrados', () => {
    const entrada = [...solicitudes, { id: '5', estado: 'en_revision' }];
    const copia = [...entrada];
    expect(prepararSolicitudesRecibidas(entrada, '', 'cerradas').filtradas.map(s => s.id)).toEqual(['3', '4']);
    expect(entrada).toEqual(copia);
  });
});
