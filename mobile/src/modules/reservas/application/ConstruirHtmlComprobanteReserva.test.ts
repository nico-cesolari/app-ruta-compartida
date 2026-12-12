// Archivo: mobile/src/modules/reservas/application/ConstruirHtmlComprobanteReserva.test.ts
import { construirHtmlComprobanteReserva } from './ConstruirHtmlComprobanteReserva';
import type { DatosComprobanteReserva } from './ConstruirHtmlComprobanteReserva';

const datosBase: DatosComprobanteReserva = {
  id: 'reserva-123456789',
  origen: 'Villa María',
  destino: 'Córdoba',
  estado: 'Pendiente',
  fechaSalida: 'sábado 31 de octubre · 09:30',
  fechaSolicitud: 'viernes 30 de octubre · 18:20',
  conductor: 'Conductor de prueba',
  asientos: 1,
  vehiculo: 'Sedán · Gris',
  puntoEncuentro: 'Terminal de ómnibus',
  metodoPago: 'Transferencia',
  pasajeros: [{ nombre: 'Pasajero Uno', importe: '$ 12.000' }],
  extras: [],
};

describe('construirHtmlComprobanteReserva', () => {
  it('genera una página independiente para un pasajero', () => {
    const html = construirHtmlComprobanteReserva(datosBase);
    expect(html).toContain('@page{size:595.28pt 841.89pt;margin:0}');
    expect(html.match(/<main class="hoja">/g)).toHaveLength(1);
    expect(html).toContain('Pasajero Uno');
    expect(html).toContain('CÓDIGO DE COMPROBANTE');
    expect(html).toContain('page-break-after:always');
  });

  it('incluye un código diferente por pasajero y una página por persona', () => {
    const pasajeros = Array.from({ length: 60 }, (_, indice) => ({
      nombre: 'Pasajero ' + String(indice + 1).padStart(2, '0'),
      importe: '$ 12.000',
    }));
    const html = construirHtmlComprobanteReserva({ ...datosBase, pasajeros });
    expect(html.match(/<main class="hoja">/g)).toHaveLength(60);
    expect(html).toContain('Pasajero 01 de 60');
    expect(html).toContain('Pasajero 60 de 60');
    expect(html).toContain('RESERVA-12-60');
    expect(html.match(/CÓDIGO DE COMPROBANTE/g)).toHaveLength(60);
  });

  it('escapa los datos externos para evitar inyección de HTML', () => {
    const html = construirHtmlComprobanteReserva({
      ...datosBase,
      origen: '<script>alert(1)</script>',
      pasajeros: [{ nombre: 'Ana <img src=x onerror=alert(1)>', importe: '$ 12.000 & extras' }],
      extras: [{ etiqueta: 'Patente', valor: 'ABC<123>' }],
    });
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Ana &lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('ABC&lt;123&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
  });

  it('genera un titular de respaldo si la lista está vacía', () => {
    const html = construirHtmlComprobanteReserva({ ...datosBase, pasajeros: [] });
    expect(html).toContain('>Pasajero</strong>');
    expect(html).toContain('A coordinar');
    expect(html.match(/<main class="hoja">/g)).toHaveLength(1);
  });
});
