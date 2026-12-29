// Archivo: mobile/__tests__/ConstruirSolicitudPublicarViaje.test.ts
import {
  construirSolicitudPublicarViaje,
  type DatosPublicacionViaje,
} from '../src/presentation/utils/ConstruirSolicitudPublicarViaje';

const origen = {
  id: 'bell-ville',
  nombre: 'Bell Ville',
  provincia: 'Córdoba',
  etiqueta: 'Bell Ville, Córdoba',
  latitud: -32.6259,
  longitud: -62.6887,
};

const destino = {
  id: 'villa-maria',
  nombre: 'Villa María',
  provincia: 'Córdoba',
  etiqueta: 'Villa María, Córdoba',
  latitud: -32.4075,
  longitud: -63.2402,
};

function datosBase(): DatosPublicacionViaje {
  return {
    fechaDia: '2026-11-14',
    horaSalida: '18:30',
    origenTipo: 'lugar',
    destinoTipo: 'lugar',
    origenLocalidad: origen,
    destinoLocalidad: destino,
    origenEvento: null,
    destinoEvento: null,
    tipoVehiculo: 'auto',
    asientos: '4',
    asientosNoDisponibles: ['driver', 'front_right', 'inexistente'],
    asientosOcupadosConductor: ['rear_left'],
    precio: '2500',
    monedaCodigo: 'ARS',
    descripcion: '  Salida desde la terminal.  ',
    aceptaPaquetes: true,
    aceptaEquipaje: false,
    aceptaMascotas: true,
    condicionesMascotas: '  Con transportadora.  ',
    aceptaBebes: false,
    condicionesBebes: 'No aplica',
    metodosPagoSeleccionados: ['efectivo', 'transferencia'],
    paradas: ['Oliva'],
  };
}

describe('construirSolicitudPublicarViaje', () => {
  it('mapea localidades, importes y condiciones al contrato del backend', () => {
    const solicitud = construirSolicitudPublicarViaje(datosBase());

    expect(solicitud).toMatchObject({
      fecha_salida: '2026-11-14T18:30:00-03:00',
      acepta_equipaje: false,
      tipo_vehiculo: 'auto',
      origen_tipo: 'lugar',
      origen: 'Bell Ville',
      destino_tipo: 'lugar',
      destino: 'Villa María',
      asientos_totales: 4,
      asientos_no_disponibles: ['front_right'],
      asientos_ocupados_conductor: ['rear_left'],
      precio_por_asiento: 2500,
      moneda_codigo: 'ARS',
      descripcion: 'Salida desde la terminal.',
      acepta_paquetes: true,
      acepta_mascotas: true,
      condiciones_mascotas: 'Con transportadora.',
      acepta_bebes: false,
      condiciones_bebes: '',
      metodos_pago: ['efectivo', 'transferencia'],
      paradas: ['Oliva'],
      origen_latitud: -32.6259,
      origen_longitud: -62.6887,
      destino_latitud: -32.4075,
      destino_longitud: -63.2402,
    });
  });

  it('guarda las calles, alturas y coordenadas precisas de los extremos', () => {
    const solicitud = construirSolicitudPublicarViaje({
      ...datosBase(),
      aceptaEquipaje: true,
      origenDireccion: 'San Martín 123',
      destinoDireccion: 'Buenos Aires 456',
      coordenadasRuta: {
        origenLatitud: -32.6251,
        origenLongitud: -62.6882,
        destinoLatitud: -32.4081,
        destinoLongitud: -63.2398,
      },
    });

    expect(solicitud.acepta_equipaje).toBe(true);
    expect(solicitud.origen).toBe('Bell Ville, Córdoba · San Martín 123');
    expect(solicitud.destino).toBe('Villa María, Córdoba · Buenos Aires 456');
    expect(solicitud.origen_latitud).toBe(-32.6251);
    expect(solicitud.origen_longitud).toBe(-62.6882);
    expect(solicitud.destino_latitud).toBe(-32.4081);
    expect(solicitud.destino_longitud).toBe(-63.2398);
  });

  it('incluye el trazado elegido y la confirmación automática en el contrato', () => {
    const solicitud = construirSolicitudPublicarViaje({
      ...datosBase(),
      reservaAutomatica: true,
      rutaPolyline: 'encoded-route',
    });

    expect(solicitud).toMatchObject({
      reserva_automatica: true,
      polyline_ruta: 'encoded-route',
    });
  });

  it('asocia la publicación al vehículo concreto que eligió el conductor', () => {
    const datos = datosBase();
    datos.vehiculoId = 'vehiculo-registrado-2';

    const solicitud = construirSolicitudPublicarViaje(datos);

    expect(solicitud.vehiculo_id).toBe('vehiculo-registrado-2');
  });

  it('no inventa un vehículo si el borrador todavía no tiene selección', () => {
    const solicitud = construirSolicitudPublicarViaje(datosBase());
    expect(solicitud.vehiculo_id).toBeUndefined();
  });

  it('envía identificadores de eventos sin inventar coordenadas de localidades', () => {
    const datos = datosBase();
    datos.origenTipo = 'evento';
    datos.destinoTipo = 'evento';
    datos.origenLocalidad = null;
    datos.destinoLocalidad = null;
    datos.origenEvento = {
      id: 'evento-origen',
      nombre: 'Festival de salida',
      ubicacion: 'Plaza central',
      descripcion: '',
    };
    datos.destinoEvento = {
      id: 'evento-destino',
      nombre: 'Festival de llegada',
      ubicacion: 'Predio municipal',
      descripcion: '',
    };

    const solicitud = construirSolicitudPublicarViaje(datos);

    expect(solicitud).toMatchObject({
      origen_tipo: 'evento',
      origen_evento_id: 'evento-origen',
      destino_tipo: 'evento',
      destino_evento_id: 'evento-destino',
    });
    expect(solicitud.origen).toBeUndefined();
    expect(solicitud.destino).toBeUndefined();
    expect(solicitud.origen_latitud).toBeUndefined();
    expect(solicitud.destino_latitud).toBeUndefined();
  });

  it('mantiene la categoría del vehículo registrado para adaptar los asientos', () => {
    const datos = datosBase();
    datos.tipoVehiculo = 'trafic';
    datos.vehiculoId = 'vehiculo-trafic';

    const solicitud = construirSolicitudPublicarViaje(datos);

    expect(solicitud).toMatchObject({
      tipo_vehiculo: 'trafic',
      vehiculo_id: 'vehiculo-trafic',
    });
  });

  it('no envía condiciones privadas de acompañantes si la opción está desactivada', () => {
    const datos = datosBase();
    datos.aceptaMascotas = false;
    datos.aceptaBebes = false;

    const solicitud = construirSolicitudPublicarViaje(datos);

    expect(solicitud.condiciones_mascotas).toBe('');
    expect(solicitud.condiciones_bebes).toBe('');
  });
});
