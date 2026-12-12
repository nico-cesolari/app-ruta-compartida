// Archivo: mobile/src/modules/soporte/application/ConstruirMensajeSoporte.test.ts
import { construirMensajeSoporte } from './ConstruirMensajeSoporte';
import { fechaLegible } from './CatalogoAyuda';

describe('construirMensajeSoporte', () => {
  it('incluye identidad, dispositivo y contexto del viaje', () => {
    const resultado = construirMensajeSoporte({
      motivo: 'Problema con un viaje',
      usuario: { nombre: 'Ana', email: 'ana@example.com', googleId: 'usuario-1' },
      versionApp: '1.0.0',
      sistemaOperativo: 'ios; versión: 18',
      modeloDispositivo: 'iPhone',
      viaje: {
        id: 'viaje-1',
        titulo: 'Bell Ville → Villa María',
        fecha: '2026-11-10',
        estado: 'publicado',
        rol: 'Pasajero',
      },
      detalle: '  No puedo ver mi reserva.  ',
    });

    expect(resultado.asunto).toBe('Ruta Compartida | Problema con un viaje');
    expect(resultado.cuerpo).toContain('Correo de la cuenta: ana@example.com');
    expect(resultado.cuerpo).toContain('Viaje ID: viaje-1');
    expect(resultado.cuerpo).toContain(`Fecha: ${fechaLegible('2026-11-10')}`);
    expect(resultado.cuerpo).toContain('Descripción:\nNo puedo ver mi reserva.');
  });

  it('usa valores seguros cuando no hay contexto adicional', () => {
    const resultado = construirMensajeSoporte({
      motivo: 'Pago',
      usuario: null,
      versionApp: '1.0.0',
      sistemaOperativo: 'ios',
      modeloDispositivo: 'iPhone',
      viaje: null,
      detalle: '',
    });

    expect(resultado.cuerpo).toContain('Usuario: No disponible');
    expect(resultado.cuerpo).toContain('No agregué detalles adicionales.');
  });
});
