/**
 * Archivo: mobile/src/core/utils/categoriasEvento.ts
 * Responsabilidad: Abstrae capacidad transversal («categorias evento»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/**
 * Filtros de categoría compartidos por Inicio y el catálogo de eventos.
 * La clasificación se hace sobre los datos disponibles del evento, sin depender de un proveedor externo.
 */
export const CATEGORIAS_EVENTO = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'musica', etiqueta: 'Música' },
  { id: 'cultura', etiqueta: 'Cultura' },
  { id: 'deportes', etiqueta: 'Deportes' },
  { id: 'ferias', etiqueta: 'Ferias' },
  { id: 'gastronomia', etiqueta: 'Gastronomía' },
  { id: 'tecnologia', etiqueta: 'Tecnología' },
] as const;

export type CategoriaEvento = (typeof CATEGORIAS_EVENTO)[number]['id'];

/** Quita tildes y normaliza el texto para que la detección no dependa de la escritura. */
function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const REGLAS_CATEGORIA: Record<Exclude<CategoriaEvento, 'todos'>, RegExp> = {
  musica: /musica|rock|festival|concierto|banda|recital|folclore|folklore|jazz|recital|cantante|teatro musical/,
  cultura: /cultura|teatro|cine|danza|ballet|museo|exposicion|literatura|libro|arte|artesania|poesia/,
  deportes: /deport|futbol|rugby|tenis|basquet|voley|maraton|carrera|ciclismo|automovil|moto|torneo|competencia/,
  ferias: /feria|mercado|emprendedor|artesano|expo|exposicion|encuentro|convencion/,
  gastronomia: /gastronom|comida|food|alfajor|asado|vino|cerveza|cocina|sabor|dulce|mate/,
  tecnologia: /tecnolog|innovacion|programacion|software|inteligencia artificial|startup|congreso|conferencia|universidad/,
};

export function coincideCategoriaEvento(texto: string, categoria: CategoriaEvento): boolean {
  if (categoria === 'todos') return true;
  return REGLAS_CATEGORIA[categoria].test(normalizarTexto(texto));
}
