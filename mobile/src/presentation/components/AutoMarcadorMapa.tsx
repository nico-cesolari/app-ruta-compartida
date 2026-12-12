// Archivo: mobile/src/presentation/components/AutoMarcadorMapa.tsx
/** Dibuja el marcador cenital del vehículo en el mapa de seguimiento. */

import type { TipoVehiculo } from '../../data/datasources/ViajesApi';

/** Normaliza los colores de vehículos registrados para que el marcador siempre sea legible. */
export function resolverColorAuto(color?: string | null): string {
  // Hermes no garantiza soporte completo de locales en todas las versiones del runtime.
  // El catálogo de colores solo necesita normalización Unicode estándar.
  const valor = typeof color === 'string' ? color.trim().toLowerCase() : '';
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(valor)) return valor;
  const opciones: [string, string][] = [
    ['blanco', '#F2F2EF'], ['perla', '#F2F2EF'], ['negro', '#272A30'],
    ['gris', '#7D828A'], ['plata', '#B8BEC4'], ['plateado', '#B8BEC4'],
    ['rojo', '#B92B32'], ['bordó', '#70283A'], ['azul', '#285A91'],
    ['verde', '#347252'], ['amarillo', '#D9AF35'], ['naranja', '#E87524'],
    ['marrón', '#76543B'], ['marron', '#76543B'],
  ];
  return opciones.find(([nombre]) => valor.includes(nombre))?.[1] ?? '#F2F2EF';
}

function tono(hex: string, factor: number): string {
  const valor = hex.replace('#', '');
  const completo = valor.length === 3 ? valor.split('').map(caracter => caracter + caracter).join('') : valor;
  const numero = parseInt(completo, 16);
  const ajustar = (canal: number) => Math.max(0, Math.min(255, Math.round(canal * factor)));
  return '#' + [(numero >> 16) & 255, (numero >> 8) & 255, numero & 255]
    .map(canal => ajustar(canal).toString(16).padStart(2, '0')).join('');
}

/**
 * Marcador cenital con silueta clara y pocos detalles:
 * la orientación del frente se entiende de un vistazo y el contorno blanco lo separa del mapa.
 * El SVG queda centrado en 96x96 para que Marker use el mismo punto de anclaje en iOS y Android.
 */
export function crearAutoMarcadorMapaSvg(color?: string | null, tipoVehiculo: TipoVehiculo = 'auto'): string {
  const base = resolverColorAuto(color);
  const techo = tono(base, 1.12);
  const bordeTecho = tono(base, 0.78);
  const cristal = '#263746';
  const sombra = '#14213D';

  if (tipoVehiculo === 'colectivo') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
      <path d="M29 6 Q21 8 21 20 V76 Q21 90 31 91 H65 Q75 90 75 76 V20 Q75 8 65 6Z" fill="${sombra}" opacity=".12" transform="translate(0 2)"/>
      <g fill="#303946" stroke="#FFFFFF" stroke-width="1.4">
        <rect x="13" y="23" width="13" height="18" rx="5"/><rect x="70" y="23" width="13" height="18" rx="5"/>
        <rect x="13" y="59" width="13" height="18" rx="5"/><rect x="70" y="59" width="13" height="18" rx="5"/>
      </g>
      <path d="M31 5 H65 Q74 7 74 19 V76 Q73 91 64 92 H32 Q23 91 22 76 V19 Q22 7 31 5Z" fill="${base}" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/>
      <path d="M30 13 Q48 9 66 13 L66 28 Q48 24 30 28Z" fill="${cristal}" stroke="#FFFFFF" stroke-width="1.4"/>
      <path d="M30 33 H66 V58 H30Z" fill="${techo}" stroke="${bordeTecho}" stroke-width="1.2"/>
      <path d="M32 35 H43 V43 H32Z M45 35 H55 V43 H45Z M57 35 H64 V43 H57Z M32 46 H43 V56 H32Z M45 46 H55 V56 H45Z M57 46 H64 V56 H57Z" fill="${cristal}" stroke="#FFFFFF" stroke-opacity=".55" stroke-width=".8"/>
      <path d="M30 63 Q48 66 66 63 V75 Q48 80 30 75Z" fill="${cristal}" stroke="#FFFFFF" stroke-width="1.3"/>
      <path d="M27 15 L34 13 L33 18 L27 20Z M69 15 L62 13 L63 18 L69 20Z" fill="#FFF2CF" stroke="#FFFFFF" stroke-width=".9"/>
      <path d="M27 79 L36 82 L34 86 L26 83Z M69 79 L60 82 L62 86 L70 83Z" fill="#C94B52" stroke="#FFFFFF" stroke-width=".9"/>
    </svg>`;
  }

  if (tipoVehiculo === 'trafic') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
      <path d="M33 5 Q24 5 22 17 L19 37 V72 L26 85 Q29 92 40 92 H56 Q67 92 70 85 L77 72 V37 L74 17 Q72 5 63 5Z" fill="${sombra}" opacity=".12" transform="translate(0 2)"/>
      <g fill="#303946" stroke="#FFFFFF" stroke-width="1.4">
        <rect x="12" y="24" width="15" height="20" rx="5.4"/><rect x="69" y="24" width="15" height="20" rx="5.4"/>
        <rect x="12" y="59" width="15" height="20" rx="5.4"/><rect x="69" y="59" width="15" height="20" rx="5.4"/>
      </g>
      <path d="M33 5 Q24 5 22 17 L19 37 V72 L26 85 Q29 92 40 92 H56 Q67 92 70 85 L77 72 V37 L74 17 Q72 5 63 5Z" fill="${base}" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/>
      <path d="M28 17 Q48 10 68 17 L70 32 Q48 28 26 32Z" fill="${cristal}" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M27 36 Q48 32 69 36 V59 Q48 63 27 59Z" fill="${techo}" stroke="${bordeTecho}" stroke-width="1.2"/>
      <path d="M29 38 L36 37 V58 L29 57Z M67 38 L60 37 V58 L67 57Z" fill="${cristal}" stroke="#FFFFFF" stroke-opacity=".6" stroke-width=".8"/>
      <path d="M29 65 Q48 69 67 65 L64 76 Q48 80 32 76Z" fill="${cristal}" stroke="#FFFFFF" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M27 13 L35 11 L34 17 L26 19Z M69 13 L61 11 L62 17 L70 19Z" fill="#FFF2CF" stroke="#FFFFFF" stroke-width=".9"/>
      <path d="M28 79 L36 82 L34 86 L26 83Z M68 79 L60 82 L62 86 L70 83Z" fill="#C94B52" stroke="#FFFFFF" stroke-width=".9"/>
    </svg>`;
  }

  const silueta = `M48 5
    C59 5 67 11 70 22
    L75 40 Q78 47 78 55 V65
    L72 81 C69 89 61 93 48 93
    C35 93 27 89 24 81 L18 65 V55
    Q18 47 21 40 L26 22 C29 11 37 5 48 5Z`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <!-- Sombra compacta: levanta el marcador del mapa sin producir un halo llamativo. -->
  <path d="${silueta}" fill="${sombra}" opacity=".12" transform="translate(0 2)"/>

  <!-- Ruedas: cuatro masas simples, sin dibujo de neumáticos que compita con el vehículo. -->
  <g fill="#303946" stroke="#FFFFFF" stroke-width="1.4">
    <rect x="13" y="27" width="13" height="20" rx="5.2"/>
    <rect x="70" y="27" width="13" height="20" rx="5.2"/>
    <rect x="13" y="59" width="13" height="20" rx="5.2"/>
    <rect x="70" y="59" width="13" height="20" rx="5.2"/>
  </g>

  <!-- Contorno blanco para mantener contraste sobre calles, parques y fondos oscuros. -->
  <path d="${silueta}" fill="${base}" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/>
  <path d="${silueta}" fill="none" stroke="${sombra}" stroke-opacity=".42" stroke-width="1.25" stroke-linejoin="round"/>

  <!-- Frente: parabrisas oscuro y dos faros discretos; no se usan gradientes ni reflejos. -->
  <path d="M29 24 Q48 15 67 24 L70 39 Q48 34 26 39Z"
    fill="${cristal}" stroke="#FFFFFF" stroke-opacity=".92" stroke-width="1.45" stroke-linejoin="round"/>
  <path d="M28 19 Q31 16 36 17 L34 22 Q30 23 27 25Z
           M68 19 Q65 16 60 17 L62 22 Q66 23 69 25Z"
    fill="#FFF2CF" stroke="#FFFFFF" stroke-width="1.1" stroke-linejoin="round"/>

  <!-- Techo y ventanas laterales: una superficie de color y cortes mínimos. -->
  <path d="M28 42 Q48 37 68 42 L66 59 Q48 63 30 59Z"
    fill="${techo}" stroke="${bordeTecho}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M29 43 L34 42 L32 58 L29 57Z
           M67 43 L62 42 L64 58 L67 57Z"
    fill="${cristal}" stroke="#FFFFFF" stroke-opacity=".55" stroke-width=".8" stroke-linejoin="round"/>

  <!-- Luneta trasera, más corta que el parabrisas para reforzar el sentido de marcha. -->
  <path d="M30 64 Q48 69 66 64 L63 74 Q48 79 33 74Z"
    fill="${cristal}" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.35" stroke-linejoin="round"/>

  <!-- Luces traseras: pequeñas y mates para no robar atención a la ruta. -->
  <path d="M28 78 L36 81 L34 85 L26 82Z M68 78 L60 81 L62 85 L70 82Z"
    fill="#C94B52" stroke="#FFFFFF" stroke-width=".9" stroke-linejoin="round"/>
</svg>`;
}
