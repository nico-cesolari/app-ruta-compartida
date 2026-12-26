// Archivo: mobile/src/presentation/utils/CatalogoVehiculos.ts
/**
 * Sugerencias de marcas y modelos para facilitar la carga de la flota.
 * No es un catálogo cerrado: el conductor siempre puede escribir otra opción.
 */
import type { TipoVehiculo } from '../../data/datasources/ViajesApi';

const CATALOGO: Record<TipoVehiculo, Record<string, string[]>> = {
  auto: {
    Toyota: ['Etios', 'Yaris', 'Corolla', 'Corolla Cross', 'Hilux', 'SW4', 'RAV4'],
    Volkswagen: ['Gol', 'Polo', 'Virtus', 'Nivus', 'T-Cross', 'Taos', 'Amarok', 'Vento'],
    Fiat: ['Uno', 'Palio', 'Argo', 'Cronos', 'Pulse', 'Strada', 'Toro'],
    Ford: ['Ka', 'Fiesta', 'Focus', 'Ranger', 'EcoSport', 'Territory', 'Bronco'],
    Chevrolet: ['Corsa', 'Onix', 'Cruze', 'Tracker', 'Spin', 'S10', 'Montana'],
    Renault: ['Clio', 'Sandero', 'Logan', 'Kwid', 'Stepway', 'Duster', 'Kangoo', 'Oroch'],
    Peugeot: ['208', '2008', '308', '408', 'Partner', '3008'],
    'Citroën': ['C3', 'C3 Aircross', 'C4 Cactus', 'C4 Lounge', 'Berlingo'],
    Honda: ['Fit', 'City', 'Civic', 'HR-V', 'CR-V'],
    Nissan: ['March', 'Versa', 'Sentra', 'Kicks', 'Frontier'],
    Hyundai: ['HB20', 'i10', 'i20', 'Accent', 'Tucson', 'Santa Fe'],
    Kia: ['Picanto', 'Rio', 'Cerato', 'Seltos', 'Sportage'],
    Jeep: ['Renegade', 'Compass', 'Commander', 'Wrangler'],
    'Mercedes-Benz': ['Clase A', 'Clase C', 'GLA', 'GLC', 'Sprinter'],
    BMW: ['Serie 1', 'Serie 3', 'X1', 'X3', 'X5'],
    Audi: ['A1', 'A3', 'A4', 'Q2', 'Q3', 'Q5'],
    Chery: ['QQ', 'Tiggo 2', 'Tiggo 4', 'Tiggo 7'],
    Suzuki: ['Fun', 'Swift', 'Vitara', 'Jimny'],
    Mitsubishi: ['Lancer', 'ASX', 'Outlander', 'L200'],
    BYD: ['Dolphin', 'Yuan Pro', 'Song Pro', 'Atto 3'],
  },
  trafic: {
    Renault: ['Trafic', 'Master', 'Kangoo Express'],
    Ford: ['Transit', 'Transit Custom', 'Transit Connect'],
    'Mercedes-Benz': ['Sprinter', 'Vito'],
    Fiat: ['Ducato', 'Scudo', 'Fiorino'],
    Iveco: ['Daily', 'Daily Minibus'],
    Peugeot: ['Boxer', 'Expert', 'Partner'],
    'Citroën': ['Jumper', 'Jumpy', 'Berlingo'],
    Volkswagen: ['Crafter', 'Transporter', 'Kombi'],
    Toyota: ['Hiace'],
    Hyundai: ['H-1', 'Staria'],
  },
  colectivo: {
    'Mercedes-Benz': ['LO 915', 'OF 1418', 'OH 1621', 'O 500'],
    Scania: ['K 250', 'K 310', 'K 360', 'F 310'],
    Volvo: ['B 270F', 'B 290R', 'B 340M'],
    Iveco: ['170S28', '170E'],
    Agrale: ['MT 12', 'MT 15', 'MA 8.5'],
    Marcopolo: ['Torino', 'Paradiso', 'Viaggio'],
    Metalpar: ['Iguazú', 'Tronador'],
  },
  camion: {
    'Mercedes-Benz': ['Accelo', 'Atego', 'Actros', 'Axor'],
    Iveco: ['Tector', 'Hi-Road', 'S-Way', 'Stralis'],
    Volkswagen: ['Delivery', 'Constellation', 'Meteor'],
    Ford: ['Cargo', 'F-4000'],
    Scania: ['P-series', 'G-series', 'R-series'],
    Volvo: ['VM', 'FM', 'FH'],
    Agrale: ['A8700', 'A10000'],
  },
};

function clave(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function filtrar(opciones: string[], consulta: string, limite: number): string[] {
  const termino = clave(consulta);
  return opciones
    .filter(opcion => !termino || clave(opcion).includes(termino))
    .slice(0, limite);
}

export function obtenerSugerenciasMarcas(
  tipo: TipoVehiculo,
  consulta = '',
  limite = 7,
): string[] {
  return filtrar(Object.keys(CATALOGO[tipo]), consulta, limite);
}

export function obtenerSugerenciasModelos(
  tipo: TipoVehiculo,
  marca: string,
  consulta = '',
  limite = 7,
): string[] {
  const claveMarca = clave(marca);
  const marcaCatalogada = Object.keys(CATALOGO[tipo]).find(
    nombre => clave(nombre) === claveMarca,
  );
  if (!marcaCatalogada) return [];
  return filtrar(CATALOGO[tipo][marcaCatalogada], consulta, limite);
}

/** Separa una ficha antigua solo cuando reconoce la marca al comienzo del texto. */
export function separarMarcaModelo(
  tipo: TipoVehiculo,
  marcaGuardada?: string | null,
  modeloGuardado?: string | null,
  marcaModeloAnterior?: string | null,
): { marca: string; modelo: string; identificacionLegada: string | null } {
  if (marcaGuardada?.trim() && modeloGuardado?.trim()) {
    return {
      marca: marcaGuardada.trim(),
      modelo: modeloGuardado.trim(),
      identificacionLegada: null,
    };
  }

  const texto = (marcaModeloAnterior || '').trim();
  const marcas = Object.keys(CATALOGO[tipo]).sort((a, b) => b.length - a.length);
  const coincidencia = marcas.find(marca => {
    const inicio = texto.slice(0, marca.length);
    return clave(inicio) === clave(marca)
      && (texto.length === marca.length || /\s/.test(texto[marca.length] ?? ''));
  });

  if (coincidencia) {
    return {
      marca: coincidencia,
      modelo: texto.slice(coincidencia.length).trim(),
      identificacionLegada: null,
    };
  }

  return { marca: '', modelo: '', identificacionLegada: texto || null };
}
