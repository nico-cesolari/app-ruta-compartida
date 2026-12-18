// Archivo: mobile/src/modules/viajes/application/ObtenerResumenConductor.ts
import type {
  ResumenConductor,
  ResumenConductorRepository,
  ViajeConductorResumen,
} from '../domain/ResumenConductor';

/** Compone el próximo viaje y las solicitudes pendientes del conductor. */
export class ObtenerResumenConductorUseCase {
  constructor(private readonly repositorio: ResumenConductorRepository) {}

  async ejecutar(referencia: Date = new Date()): Promise<ResumenConductor> {
    const viajes = await this.repositorio.listarViajes();
    // Completo significa que no quedan plazas, no que el recorrido ya haya terminado.
    const estadosCerrados = new Set(['cancelado', 'finalizado']);
    const activos = viajes
      .filter(viaje => !estadosCerrados.has(viaje.estado.trim().toLocaleLowerCase('es-AR')))
      .sort((a, b) => {
        const fechaA = Date.parse(a.fechaSalida);
        const fechaB = Date.parse(b.fechaSalida);
        const ordenA = Number.isFinite(fechaA) ? fechaA : Number.MAX_SAFE_INTEGER;
        const ordenB = Number.isFinite(fechaB) ? fechaB : Number.MAX_SAFE_INTEGER;
        return ordenA - ordenB;
      });

    const ahora = referencia.getTime();
    const viajesPasados = activos
      .filter(viaje => {
        const fecha = Date.parse(viaje.fechaSalida);
        return Number.isFinite(fecha) && fecha <= ahora;
      })
      .sort((a, b) => Date.parse(b.fechaSalida) - Date.parse(a.fechaSalida));
    const viajePasadoMasReciente: ViajeConductorResumen | null = viajesPasados[0] ?? null;
    const siguienteSalida: ViajeConductorResumen | null = activos.find(viaje => {
      const fecha = Date.parse(viaje.fechaSalida);
      return Number.isFinite(fecha) && fecha > ahora;
    }) ?? null;
    const proximoViaje: ViajeConductorResumen | null =
      siguienteSalida ?? viajePasadoMasReciente ?? activos[0] ?? null;

    let viajeEnCurso: ViajeConductorResumen | null = null;
    if (this.repositorio.obtenerEstadoSeguimiento) {
      const candidatos = [viajePasadoMasReciente, siguienteSalida].filter(
        (viaje): viaje is NonNullable<typeof viaje> => viaje !== null,
      );
      const candidatosSeguimiento = [...new Map(
        candidatos.map(viaje => [viaje.id, viaje] as const),
      ).values()];
      const estadosSeguimiento = await Promise.allSettled(
        candidatosSeguimiento.map(viaje => this.repositorio.obtenerEstadoSeguimiento!(viaje.id)),
      );
      const indiceEnCurso = estadosSeguimiento.findIndex(
        estado => estado.status === 'fulfilled' && estado.value === true,
      );
      if (indiceEnCurso >= 0) viajeEnCurso = candidatosSeguimiento[indiceEnCurso];
    }
    const viajeDestacado = viajeEnCurso ?? proximoViaje;

    // Conservamos el próximo viaje aunque falle una consulta individual, pero no
    // presentamos el total como completo si falta información de algún recorrido.
    const consultasSolicitudes = await Promise.allSettled(
      activos.map(viaje => this.repositorio.listarSolicitudes(viaje.id)),
    );
    const solicitudesPendientesCompleto = consultasSolicitudes.every(
      consulta => consulta.status === 'fulfilled',
    );
    const solicitudesPorViaje = consultasSolicitudes.flatMap(
      consulta => consulta.status === 'fulfilled' ? consulta.value : [],
    );

    return {
      proximoViaje: viajeDestacado ? {
        id: viajeDestacado.id,
        origen: viajeDestacado.origen,
        destino: viajeDestacado.destino,
        fechaSalida: viajeDestacado.fechaSalida,
        enCurso: Boolean(viajeEnCurso),
      } : null,
      solicitudesPendientes: solicitudesPorViaje
        .filter(solicitud => solicitud.estado === 'pendiente').length,
      solicitudesPendientesCompleto,
    };
  }
}
