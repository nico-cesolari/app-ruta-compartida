// Archivo: mobile/src/core/utils/__tests__/MensajeAlertaRutaWhatsapp.test.ts
import { buildWhatsAppMessage } from '../MensajeAlertaRutaWhatsapp';

describe('buildWhatsAppMessage', () => {
  const base = {
    origin: 'Córdoba, Córdoba',
    destination: 'Leones, Córdoba',
    date: '2026-12-16',
    link: 'https://ruta-compartida.onrender.com/v/FUZAPQFK',
    seats: 1,
  };

  it('genera el formato exacto sin evento ni hora y agrega ref=wa', () => {
    expect(buildWhatsAppMessage(base)).toBe([
      '*BUSCO VIAJE*',
      '🚗 Córdoba → Leones',
      '📅 Mié 16/12',
      '💺 1 lugar',
      'Publica tu viaje acá 👉 https://ruta-compartida.onrender.com/v/FUZAPQFK?ref=wa',
    ].join('\n'));
  });

  it('ubica el evento junto al destino', () => {
    const mensaje = buildWhatsAppMessage({ ...base, event: 'Festival de la Música' });
    expect(mensaje.split('\n')[1]).toBe('🚗 Córdoba → Leones 🎟️ Festival de la Música');
  });

  it('agrega la hora a la línea de fecha solo cuando está informada', () => {
    const mensaje = buildWhatsAppMessage({ ...base, time: '19:30' });
    expect(mensaje.split('\n')[2]).toBe('📅 Mié 16/12 · 19:30');
  });

  it('usa plural para varios lugares', () => {
    const mensaje = buildWhatsAppMessage({ ...base, seats: 3 });
    expect(mensaje).toContain('💺 3 lugares');
  });

  it('conserva las tildes de localidades y eventos', () => {
    const mensaje = buildWhatsAppMessage({
      ...base,
      origin: 'Villa María, Córdoba',
      destination: 'Río Tercero, Córdoba',
      event: 'Encuentro de música',
    });
    expect(mensaje).toContain('🚗 Villa María → Río Tercero 🎟️ Encuentro de música');
  });

  it('no duplica ref=wa si el enlace ya lo incluye', () => {
    const mensaje = buildWhatsAppMessage({ ...base, link: `${base.link}?ref=wa` });
    expect(mensaje).toContain(`${base.link}?ref=wa`);
    expect(mensaje).not.toContain('ref=wa?ref=wa');
  });

  it('usa el singular para un lugar y limita el valor al rango permitido', () => {
    expect(buildWhatsAppMessage({ ...base, seats: 1 })).toContain('💺 1 lugar');
    expect(buildWhatsAppMessage({ ...base, seats: 9 })).toContain('💺 4 lugares');
  });
});
