// Archivo: mobile/src/modules/reservas/application/ConstruirHtmlComprobanteReserva.ts
/**
 * Construye el HTML de un comprobante de reserva sin depender de React Native,
 * del transporte HTTP ni de los servicios de impresión/compartición.
 */
export interface PasajeroComprobanteReserva {
  nombre: string;
  importe: string;
}

export interface ExtraComprobanteReserva {
  etiqueta: string;
  valor: string;
}

export interface DatosComprobanteReserva {
  id: string;
  origen: string;
  destino: string;
  estado: string;
  fechaSalida: string;
  fechaSolicitud: string;
  conductor: string;
  asientos: number;
  vehiculo: string;
  puntoEncuentro: string;
  metodoPago: string;
  pasajeros: PasajeroComprobanteReserva[];
  extras: ExtraComprobanteReserva[];
}

function escaparHtml(valor: unknown): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Construye una página A4 independiente por persona, con código de comprobante propio.
 */
export function construirHtmlComprobanteReserva(datos: DatosComprobanteReserva): string {
  const pasajeros = datos.pasajeros.length
    ? datos.pasajeros
    : [{ nombre: 'Pasajero', importe: 'A coordinar' }];
  const extras = datos.extras
    .filter(extra => extra.valor.trim().length > 0)
    .map(extra => '<div class="extra"><strong>' + escaparHtml(extra.etiqueta)
      + ':</strong> ' + escaparHtml(extra.valor) + '</div>')
    .join('');
  const datosViaje = [
    ['Fecha y hora', datos.fechaSalida],
    ['Conductor', datos.conductor || 'A confirmar'],
    ['Asientos de la reserva', String(Math.max(0, Math.trunc(datos.asientos || 0)))],
    ['Vehículo', datos.vehiculo || 'A confirmar'],
    ['Punto de encuentro', datos.puntoEncuentro || 'A coordinar'],
    ['Medio de pago', datos.metodoPago || 'A coordinar'],
  ].map(([etiqueta, valor]) =>
    '<div class="dato"><span>' + escaparHtml(etiqueta)
    + '</span><strong>' + escaparHtml(valor) + '</strong></div>',
  ).join('');

  const paginas = pasajeros.map((pasajero, indice) => {
    const nombre = pasajero.nombre || 'Pasajero';
    const numero = String(indice + 1).padStart(2, '0');
    const total = String(pasajeros.length).padStart(2, '0');
    const codigo = datos.id.slice(0, 10).toUpperCase() + '-' + numero;
    return [
      '<main class="hoja"><div class="barra"></div>',
      '<header><strong>RUTA COMPARTIDA</strong><span>COMPROBANTE INDIVIDUAL</span></header>',
      '<section class="titulo"><div><small>Pasajero ' + numero + ' de ' + total + '</small><h1>Tu reserva</h1></div><div class="codigo">CÓDIGO DE COMPROBANTE<strong>' + escaparHtml(codigo) + '</strong></div></section>',
      '<section class="ruta"><small>TRAYECTO</small><div><strong>' + escaparHtml(datos.origen || 'Origen') + '</strong><b>→</b><strong>' + escaparHtml(datos.destino || 'Destino') + '</strong></div><footer><span>' + escaparHtml(datos.estado) + '</span><time>' + escaparHtml(datos.fechaSalida || 'A confirmar') + '</time></footer></section>',
      '<h2>TITULAR DE ESTE COMPROBANTE</h2><section class="pasajero"><div><small>Pasajero</small><strong>' + escaparHtml(nombre) + '</strong></div><div><small>Importe por persona</small><strong>' + escaparHtml(pasajero.importe || 'A coordinar') + '</strong></div></section>',
      '<h2>INFORMACIÓN DEL VIAJE</h2><section class="datos">' + datosViaje + '</section>',
      '<h2>DETALLES ADICIONALES</h2><section class="extras">' + (extras || 'Sin detalles adicionales declarados.') + '</section>',
      '<aside>Este documento corresponde únicamente a ' + escaparHtml(nombre) + '. Es una referencia de la reserva; no acredita el pago ni reemplaza la confirmación del conductor.</aside>',
      '<p class="emision">Emitido: ' + escaparHtml(datos.fechaSolicitud) + ' · Pasajero ' + numero + ' / ' + total + '</p>',
      '</main>',
    ].join('');
  });

  return [
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Comprobantes · Ruta Compartida</title><style>',
    '@page{size:595.28pt 841.89pt;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    'html,body{margin:0;padding:0;background:#fff;color:#17243b;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}',
    '.hoja{position:relative;width:210mm;height:296mm;padding:14mm 13mm 12mm;overflow:hidden;page-break-after:always;break-after:page;background:#fff}.hoja:last-child{page-break-after:auto;break-after:auto}.barra{position:absolute;left:0;top:0;width:100%;height:3mm;background:#ea580c}',
    'header{display:flex;justify-content:space-between;align-items:center;padding-bottom:6mm;border-bottom:1px solid #e8e4dd}header strong{font-size:15pt;font-weight:900;letter-spacing:.7pt}header span{font-size:7pt;color:#a64b1d;font-weight:800;letter-spacing:1pt}',
    '.titulo{display:flex;justify-content:space-between;align-items:flex-end;margin:9mm 0 6mm}.titulo small{font-size:8pt;color:#d85a16;font-weight:800}.titulo h1{font-size:25pt;line-height:1;margin:2mm 0 0}.codigo{text-align:right;font-size:6.5pt;color:#81899a}.codigo strong{display:block;margin-top:1mm;color:#17243b;font-size:10pt}',
    '.ruta{padding:8mm;border:1px solid #f1d5c1;border-radius:4mm;background:#fff6ef}.ruta>small{font-size:7pt;font-weight:800;letter-spacing:1pt;color:#a64b1d}.ruta>div{display:flex;align-items:center;gap:4mm;margin:5mm 0;font-size:18pt}.ruta>div strong{max-width:72mm;overflow-wrap:anywhere}.ruta b{color:#ea580c}.ruta footer{display:flex;justify-content:space-between;gap:4mm;padding-top:4mm;border-top:1px solid #efd9ca;font-size:8pt}.ruta footer span{font-weight:800;color:#984516}.ruta time{color:#566176}',
    'h2{margin:8mm 0 3mm;font-size:8pt;letter-spacing:.8pt;color:#17243b}.pasajero{display:flex;justify-content:space-between;gap:6mm;padding:6mm;border:1px solid #f1d5c1;border-radius:3mm;background:#fffaf6}.pasajero small{display:block;margin-bottom:2mm;font-size:7pt;color:#81899a}.pasajero strong{display:block;font-size:13pt;overflow-wrap:anywhere}.pasajero>div+div{text-align:right}',
    '.datos{display:grid;grid-template-columns:1fr 1fr;border:1px solid #e9e5df;border-radius:3mm;overflow:hidden}.dato{padding:4mm;border-bottom:1px solid #eeeae4}.dato:nth-child(odd){border-right:1px solid #eeeae4}.dato:nth-last-child(-n+2){border-bottom:0}.dato span{display:block;margin-bottom:1mm;font-size:7pt;color:#81899a}.dato strong{font-size:9pt;overflow-wrap:anywhere}',
    '.extras{padding:4mm;border:1px solid #e9e5df;border-radius:3mm;font-size:8pt;line-height:1.5;overflow-wrap:anywhere}.extra+.extra{margin-top:2mm}',
    'aside{position:absolute;left:13mm;right:13mm;bottom:22mm;padding-top:4mm;border-top:1px solid #e8e4dd;color:#81899a;font-size:7pt;line-height:1.5}.emision{position:absolute;left:13mm;right:13mm;bottom:12mm;color:#a0a6b1;font-size:7pt}',
    '</style></head><body>',
    paginas.join(''),
    '</body></html>',
  ].join('');
}
