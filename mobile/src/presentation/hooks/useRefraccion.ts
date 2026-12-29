/** Lente líquida: dobla lo que hay debajo del borde y separa los colores.
 *  Solo en navegadores Chromium; en el resto devuelve null. */
import { useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';

const BANDA = 18;   // px desde el filo donde el vidrio curva la imagen
const FUERZA = 46;  // cuánto la curva

/** Mapa de desplazamiento: rojo = eje X, verde = eje Y, 128 = sin cambio. */
function crearMapa(ancho: number, alto: number) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho; lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(ancho, alto);
  const r = alto / 2;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const dx = x + 0.5 - Math.max(r, Math.min(ancho - r, x + 0.5));
      const dy = y + 0.5 - r;
      const dist = Math.hypot(dx, dy);
      const s = Math.max(0, Math.min(1, 1 - (r - dist) / BANDA)) ** 2;
      const i = (y * ancho + x) * 4;
      img.data[i] = 128 - (dist ? dx / dist : 0) * s * 127;
      img.data[i + 1] = 128 - (dist ? dy / dist : 0) * s * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return lienzo.toDataURL();
}

export function useRefraccion(ancho: number, alto: number) {
  const id = `lente-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [filtro, setFiltro] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || ancho < 1 || !/Chrome\//.test(navigator.userAgent)) return;
    const mapa = crearMapa(ancho, alto);
    if (!mapa) return;
    // Cada color se desplaza un poco distinto: eso da el arcoíris del borde.
    const canal = (n: string, escala: number, matriz: string) =>
      `<feDisplacementMap in="SourceGraphic" in2="mapa" scale="${escala}" xChannelSelector="R" yChannelSelector="G"/>` +
      `<feColorMatrix type="matrix" values="${matriz}" result="${n}"/>`;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.innerHTML =
      `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feImage href="${mapa}" x="0" y="0" width="${ancho}" height="${alto}" preserveAspectRatio="none" result="mapa"/>` +
      canal('r', FUERZA * 1.18, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0') +
      canal('g', FUERZA, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0') +
      canal('b', FUERZA * 0.82, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0') +
      '<feBlend in="r" in2="g" mode="screen"/><feBlend in2="b" mode="screen"/></filter>';
    document.body.appendChild(svg);
    setFiltro(`url(#${id})`);
    return () => svg.remove();
  }, [ancho, alto, id]);

  return filtro;
}
