// Archivo: mobile/src/modules/soporte/application/ConstruirMensajeSoporte.ts
import type {
  MotivoSoporte,
  UsuarioSoporteContexto,
  ViajeReportable,
} from '../domain/AyudaSoporte';
import { fechaLegible } from './CatalogoAyuda';

interface DatosMensajeSoporte {
  motivo: MotivoSoporte;
  usuario: UsuarioSoporteContexto | null;
  versionApp: string;
  sistemaOperativo: string;
  modeloDispositivo: string;
  viaje: ViajeReportable | null;
  detalle: string;
  asuntoPersonalizado?: string;
}

/** Construye el contexto de soporte sin depender de React Native ni de la pantalla. */
export function construirMensajeSoporte(datos: DatosMensajeSoporte) {
  const asunto = datos.asuntoPersonalizado || `Ruta Compartida | ${datos.motivo}`;
  const cuerpo = [
    'Hola, equipo de Ruta Compartida:',
    '',
    `Motivo: ${datos.motivo}`,
    `Usuario: ${datos.usuario?.nombre || 'No disponible'}`,
    `Correo de la cuenta: ${datos.usuario?.email || 'No disponible'}`,
    `ID de usuario: ${datos.usuario?.googleId || 'No disponible'}`,
    `Versión de la app: ${datos.versionApp}`,
    `Sistema operativo: ${datos.sistemaOperativo}`,
    `Modelo del dispositivo: ${datos.modeloDispositivo}`,
    ...(datos.viaje ? [
      '',
      `Viaje ID: ${datos.viaje.id}`,
      `Recorrido: ${datos.viaje.titulo}`,
      `Fecha: ${fechaLegible(datos.viaje.fecha)}`,
      `Rol en el viaje: ${datos.viaje.rol}`,
      `Estado informado: ${datos.viaje.estado}`,
    ] : []),
    '',
    'Descripción:',
    datos.detalle.trim() || 'No agregué detalles adicionales.',
    '',
    'Gracias.',
  ].join('\n');
  return { asunto, cuerpo };
}
