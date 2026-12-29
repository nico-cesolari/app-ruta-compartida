// Archivo: mobile/src/presentation/components/atajos/configuracionAtajos.test.ts
import {
  ATAJOS_POR_MODO,
  CATALOGO_ATAJOS,
  CATALOGO_EXTRA_POR_MODO,
  MAXIMO_ATAJOS,
  filtrarAtajosPorEstadoRol,
  migrarAtajosGuardados,
  normalizarAtajos,
} from './configuracionAtajos';

describe('catálogo de atajos', () => {
  it('muestra solo acciones propias del modo y no duplica pestañas principales', () => {
    expect(ATAJOS_POR_MODO.pasajero).toEqual([
      'alertas-ruta', 'metodos-pago', 'historial', 'habilitar-conductor',
    ]);
    expect(ATAJOS_POR_MODO.conductor).toEqual([
      'mis-vehiculos', 'mis-documentos', 'metodos-cobro', 'historial',
    ]);
    expect(new Set(ATAJOS_POR_MODO.pasajero).size).toBe(ATAJOS_POR_MODO.pasajero.length);
    expect(new Set(ATAJOS_POR_MODO.conductor).size).toBe(ATAJOS_POR_MODO.conductor.length);
  });

  it('deja las acciones principales fuera de los atajos del conductor', () => {
    for (const id of ['publicar-viaje', 'asientos', 'solicitudes'] as const) {
      expect(ATAJOS_POR_MODO.conductor).not.toContain(id);
      expect(CATALOGO_EXTRA_POR_MODO.conductor).not.toContain(id);
    }
  });

  it('elimina acciones principales de preferencias antiguas', () => {
    expect(normalizarAtajos([
      'publicar-viaje',
      'solicitudes',
      'asientos',
      'mis-vehiculos',
    ], 'conductor')).toEqual([
      'mis-vehiculos',
    ]);
  });

  it('muestra Alertas de viaje solo al pasajero', () => {
    expect(CATALOGO_ATAJOS['alertas-ruta'].etiqueta).toBe('Alertas de viaje');
    expect(CATALOGO_ATAJOS['alertas-ruta'].modosPermitidos).toEqual(['pasajero']);
    expect(ATAJOS_POR_MODO.pasajero).toContain('alertas-ruta');
    expect(ATAJOS_POR_MODO.conductor).not.toContain('alertas-ruta');
  });

  it('migra preferencias anteriores al nuevo orden definido para cada rol', () => {
    const migradosPasajero = migrarAtajosGuardados([
      'publicar-viaje', 'solicitudes', 'cobrar-qr', 'asientos',
      'seguimiento', 'mis-vehiculos', 'metodos-cobro', 'conductor',
      'historial', 'mis-calificaciones',
    ], 'pasajero');
    const migradosConductor = migrarAtajosGuardados(['alertas-ruta', 'conductor', 'historial'], 'conductor');

    expect(migradosPasajero).toEqual(ATAJOS_POR_MODO.pasajero);
    expect(migradosConductor).toEqual(ATAJOS_POR_MODO.conductor);
  });

  it('separa métodos de pago por rol y muestra Mi actividad en ambos modos', () => {
    expect(CATALOGO_ATAJOS['metodos-cobro'].modosPermitidos).toEqual(['conductor']);
    expect(CATALOGO_ATAJOS['metodos-pago'].modosPermitidos).toEqual(['pasajero']);
    expect(ATAJOS_POR_MODO.conductor).toContain('metodos-cobro');
    expect(ATAJOS_POR_MODO.conductor).not.toContain('metodos-pago');
    expect(ATAJOS_POR_MODO.pasajero).toContain('metodos-pago');
    expect(ATAJOS_POR_MODO.pasajero).not.toContain('metodos-cobro');
    expect(ATAJOS_POR_MODO.conductor).toContain('historial');
    expect(ATAJOS_POR_MODO.pasajero).toContain('historial');
    expect(CATALOGO_ATAJOS.historial.etiqueta).toBe('Mi actividad');
  });

  it('no recupera Seguimiento ni Cobrar con QR desde preferencias antiguas', () => {
    const normalizados = normalizarAtajos([
      'solicitudes',
      'alertas-ruta',
      'cobrar-qr',
      'seguimiento',
      'mis-vehiculos',
    ], 'conductor');

    expect(normalizados).toEqual(['mis-vehiculos']);

    expect(CATALOGO_EXTRA_POR_MODO.conductor).not.toContain('cobrar-qr');
    expect(CATALOGO_EXTRA_POR_MODO.conductor).not.toContain('seguimiento');
  });


  it('abre la habilitación de conductor en una pantalla independiente de Roles y permisos', () => {
    expect(CATALOGO_ATAJOS['mis-vehiculos'].destino).toBe('vehiculos');
    expect(CATALOGO_ATAJOS['habilitar-conductor'].destino).toBe('habilitacion-conductor');
    expect(CATALOGO_ATAJOS['mis-documentos'].destino).toBe('documentos');
  });

  it('oculta Habilitar conductor cuando la cuenta ya tiene ese rol', () => {
    expect(filtrarAtajosPorEstadoRol(ATAJOS_POR_MODO.pasajero, false)).toEqual([
      'alertas-ruta', 'metodos-pago', 'historial',
    ]);
    expect(filtrarAtajosPorEstadoRol(ATAJOS_POR_MODO.pasajero, true)).toEqual(ATAJOS_POR_MODO.pasajero);
  });

  it('conserva el orden elegido como una lista continua de accesos', () => {
    const ordenConductor = [...ATAJOS_POR_MODO.conductor].reverse();
    expect(normalizarAtajos(ordenConductor, 'conductor')).toEqual(ordenConductor);

    const ordenPasajero = [...ATAJOS_POR_MODO.pasajero].reverse();
    expect(normalizarAtajos(ordenPasajero, 'pasajero')).toEqual(ordenPasajero);
  });

  it('permite recuperar desde el editor solo atajos válidos del modo activo', () => {
    for (const modo of ['pasajero', 'conductor'] as const) {
      expect(CATALOGO_EXTRA_POR_MODO[modo]).toEqual(normalizarAtajos(ATAJOS_POR_MODO[modo], modo));
      expect(CATALOGO_EXTRA_POR_MODO[modo]).not.toContain('mis-viajes');
      expect(CATALOGO_EXTRA_POR_MODO[modo]).not.toContain('mensajes');
    }
  });

  it('solo incluye atajos permitidos para el modo correspondiente', () => {
    for (const modo of ['pasajero', 'conductor'] as const) {
      for (const id of ATAJOS_POR_MODO[modo]) {
        expect(CATALOGO_ATAJOS[id].modosPermitidos).toContain(modo);
      }
      for (const id of CATALOGO_EXTRA_POR_MODO[modo]) {
        expect(CATALOGO_ATAJOS[id].modosPermitidos).toContain(modo);
      }
    }
  });

  it('elimina destinos que ya tienen pestaña o sección principal', () => {
    expect(normalizarAtajos([
      'buscar-viaje', 'buscar-viaje', 'seguimiento', 'no-existe',
      'mis-reservas', 'mensajes', 'eventos', 'conductor', 'mis-paquetes',
    ], 'pasajero')).toEqual([]);
  });

  it('no duplica las pestañas principales según el modo activo', () => {
    expect(normalizarAtajos([
      'mis-reservas', 'mensajes', 'mis-viajes',
      'solicitudes', 'asientos', 'publicar-viaje',
    ], 'pasajero')).toEqual([]);

    expect(normalizarAtajos([
      'mis-viajes', 'mensajes', 'mis-reservas',
      'solicitudes', 'asientos', 'publicar-viaje',
    ], 'conductor')).toEqual([]);
  });

  it('nunca devuelve más de diez elementos y conserva los accesos útiles del conductor', () => {
    const normalizados = normalizarAtajos(
      [...ATAJOS_POR_MODO.conductor, 'repetir-ultimo-viaje', 'viajes-recurrentes'],
      'conductor',
    );

    expect(normalizados.length).toBeLessThanOrEqual(MAXIMO_ATAJOS);
    expect(normalizados).not.toContain('publicar-viaje');
    expect(normalizados).not.toContain('asientos');
    expect(normalizados).toContain('mis-vehiculos');
    expect(normalizados).toContain('metodos-cobro');
    expect(normalizados).toContain('mis-documentos');
    expect(normalizados).not.toContain('alertas-ruta');
    expect(normalizados).toContain('historial');
  });

  it('no recomienda cerrar sesión como acceso rápido', () => {
    expect(Object.keys(CATALOGO_ATAJOS)).not.toContain('cerrar-sesion');
  });
});