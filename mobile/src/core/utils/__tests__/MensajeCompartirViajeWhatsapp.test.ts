// Archivo: mobile/src/core/utils/__tests__/MensajeCompartirViajeWhatsapp.test.ts
import {
  construirMensajeWhatsappAlerta,
  construirMensajeWhatsappViaje,
  crearUrlInvitacionConductoresWhatsapp,
  crearUrlWhatsappViaje,
  combinarNombresEventosWhatsapp,
  fechaSalidaWhatsapp,
} from '../MensajeCompartirViajeWhatsapp';

describe('mensaje de WhatsApp de un viaje', () => {
  const viaje = {
    id: 'viaje-1',
    rol: 'pasajero' as const,
    origen: 'Leones',
    destino: 'Córdoba',
    fechaSalida: '2025-12-12T07:30:00-03:00',
    lugaresDisponibles: 3,
    precioPorLugar: 5000,
    monedaCodigo: 'ARS',
    monedaDecimales: 0,
  };

  it('usa día, fecha y hora del calendario de Córdoba', () => {
    expect(fechaSalidaWhatsapp(viaje.fechaSalida)).toBe('Vie 12/12 · 07:30');
  });

  it('presenta un viaje publicado como una invitación a mirarlo', () => {
    expect(construirMensajeWhatsappViaje(
      viaje, 'https://viajes.example.com/v/AB12CD34?ref=wa',
    )).toBe([
      '*Mirá este viaje*',
      '🚗 *Leones → Córdoba*',
      '📅 Vie 12/12 · 07:30',
      '💺 3 lugares · $5.000 c/u',
      'Conocé los detalles y reservá en Ruta Compartida:',
      'https://viajes.example.com/v/AB12CD34?ref=wa',
    ].join('\n'));
  });

  it('agrega el nombre del evento a un viaje compartido', () => {
    const mensaje = construirMensajeWhatsappViaje({
      ...viaje,
      eventoNombre: 'Festival de la Música',
    }, 'https://viajes.example.com/v/AB12CD34?ref=wa');
    expect(mensaje).toContain('🎟️ Evento: Festival de la Música');
  });

  it('reserva BUSCO VIAJE para la difusión de alertas e invita a publicar', () => {
    const url = 'https://viajes.example.com/#acceso-anticipado';
    const mensaje = construirMensajeWhatsappAlerta({
      origen: 'Leones',
      destino: 'Córdoba',
      fecha: '12/12/2026, 07:30',
    }, url);

    expect(mensaje).toBe([
      '*BUSCO VIAJE*',
      '🚗 Leones → Córdoba',
      '📅 12/12/2026, 07:30',
      '',
      '¿Vas para ese lado? Sumate como conductor y compartí tu recorrido.',
      `Publicá tu viaje en Ruta Compartida 👉 ${url}`,
    ].join('\n'));
    expect(mensaje).not.toContain('Reservá');
  });

  it('agrega el nombre del evento solo cuando la alerta está asociada', () => {
    const mensaje = construirMensajeWhatsappAlerta({
      origen: 'Leones',
      destino: 'Córdoba',
      fecha: '12/12/2026, 07:30',
      eventoNombre: 'Festival de la Música',
    }, 'https://viajes.example.com/#acceso-anticipado');
    expect(mensaje).toContain('🎟️ Evento: Festival de la Música');

    const sinEvento = construirMensajeWhatsappAlerta({
      origen: 'Leones',
      destino: 'Córdoba',
      fecha: '12/12/2026, 07:30',
    }, 'https://viajes.example.com/#acceso-anticipado');
    expect(sinEvento).not.toContain('🎟️');
  });

  it('combina los nombres de eventos únicos y omite valores vacíos', () => {
    expect(combinarNombresEventosWhatsapp(
      'Festival de la Música', ' Festival de la Música ', null, '', 'Expo Rural',
    )).toBe('Festival de la Música · Expo Rural');
    expect(combinarNombresEventosWhatsapp(null, '', undefined)).toBeNull();
  });

  it('genera el enlace a la sección de acceso anticipado', () => {
    expect(crearUrlInvitacionConductoresWhatsapp('https://viajes.example.com/'))
      .toBe('https://viajes.example.com/#acceso-anticipado');
    expect(crearUrlInvitacionConductoresWhatsapp('')).toBeNull();
  });

  it('usa VIAJO como título cuando comparte un conductor', () => {
    const mensaje = construirMensajeWhatsappViaje({
      ...viaje,
      rol: 'conductor',
    }, 'https://viajes.example.com/v/AB12CD34?ref=wa');
    expect(mensaje.split('\n')[0]).toBe('*VIAJO*');
  });

  it('usa singular para un solo lugar y tolera fechas no válidas', () => {
    expect(fechaSalidaWhatsapp('fecha-inválida')).toBe('Fecha a confirmar');
    expect(construirMensajeWhatsappViaje({
      ...viaje, lugaresDisponibles: 1,
    }, 'https://viajes.example.com/v/AB12CD34?ref=wa')).toContain('💺 1 lugar ·');
  });

  it('codifica el texto completo para abrir el compositor de WhatsApp', () => {
    const mensaje = '🚗 *Leones → Córdoba*\n📅 Vie 12/12 · 07:30';
    const url = crearUrlWhatsappViaje(mensaje);
    expect(url).toBe(`https://wa.me/?text=${encodeURIComponent(mensaje)}`);
    expect(new URL(url).searchParams.get('text')).toBe(mensaje);
  });
});
