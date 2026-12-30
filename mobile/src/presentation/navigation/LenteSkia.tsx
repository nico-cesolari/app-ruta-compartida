/** Burbuja líquida en iOS y Android: redibuja la barra en Skia y la curva con un shader. */
import React from 'react';
import { PixelRatio, Platform, View } from 'react-native';
import { Canvas, Circle, ColorMatrix, Fill, Group, Image as SkiaImage, Paint, Path, RuntimeShader, Skia, Text, matchFont, useImage } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

const BANDA = 15;   // px desde el filo donde curva
const FUERZA = 7;   // cuánto curva
const MARGEN = 12;  // lo que la burbuja puede sobresalir
const PD = PixelRatio.get();

function matrizTintado(color: string): number[] {
  const hex = color.replace('#', '');
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  return [
    0, 0, 0, r, 0,
    0, 0, 0, g, 0,
    0, 0, 0, b, 0,
    0, 0, 0, 1, 0,
  ];
}

const GROSOR_AUTO = [
  { x: -0.65, y: 0 },
  { x: 0.65, y: 0 },
  { x: 0, y: -0.65 },
  { x: 0, y: 0.65 },
] as const;

const fuente = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float2 c;
uniform float2 medio;
uniform float banda;
uniform float fuerza;
half4 main(float2 p) {
  float r = medio.y;
  float2 d = p - c;
  float2 q = float2(d.x - clamp(d.x, r - medio.x, medio.x - r), d.y);
  float dist = length(q);
  if (dist >= r) return image.eval(p);
  float s = clamp(1.0 - (r - dist) / banda, 0.0, 1.0);
  vec2 o = -(q / max(dist, 0.001)) * s * s * fuerza;
  half4 rojo = image.eval(p + o * 1.25);
  half4 verde = image.eval(p + o);
  half4 azul = image.eval(p + o * 0.75);
  return half4(rojo.r, verde.g, azul.b, max(max(rojo.a, verde.a), azul.a));
}`)!;

export interface ItemLente {
  id: string; etiqueta: string; cuenta: number;
  forma: string; detalle?: string; huecoLleno?: boolean; imagenAuto?: boolean;
}

interface Props {
  items: ItemLente[]; marcada: number;
  centro: SharedValue<number>; cola: SharedValue<number>; inflar: SharedValue<number>;
  anchoBarra: number; altoBarra: number; anchoColumna: number; relleno: number;
  anchoLente: number; altoLente: number; colorActivo: string; colorInactivo: string;
}

const familia = Platform.OS === 'ios' ? 'Helvetica' : 'sans-serif';
const normal = matchFont({ fontFamily: familia, fontSize: 11, fontWeight: '500' });
const negrita = matchFont({ fontFamily: familia, fontSize: 11, fontWeight: '700' });
const chica = matchFont({ fontFamily: familia, fontSize: 9, fontWeight: '700' });

function Item({ item, x, activo, autoIcono, ...p }: { item: ItemLente; x: number; activo: boolean; autoIcono: ReturnType<typeof useImage> } & Props) {
  const y = p.altoBarra / 2;
  const escala = useDerivedValue(() => {
    const cerca = Math.max(0, 1 - Math.abs(p.centro.value - x) / p.anchoColumna);
    return [{ scale: 1 + 0.14 * cerca * Math.max(0, Math.min(1, p.inflar.value)) }];
  });
  const color = activo ? p.colorActivo : p.colorInactivo;
  const letra = activo ? negrita : normal;
  const cuenta = item.cuenta > 99 ? '99+' : String(item.cuenta);

  return (
    <Group origin={{ x, y }} transform={escala}>
      {item.imagenAuto && autoIcono ? (
        <Group>
          {GROSOR_AUTO.map((desplazamiento, indice) => (
            <SkiaImage
              key={indice}
              image={autoIcono}
              x={x - 14 + desplazamiento.x}
              y={y - 21.5 + desplazamiento.y}
              width={28}
              height={28}
              fit="contain"
            >
              <ColorMatrix matrix={matrizTintado(activo ? p.colorActivo : p.colorInactivo)} />
            </SkiaImage>
          ))}
          <SkiaImage image={autoIcono} x={x - 14} y={y - 21.5} width={28} height={28} fit="contain">
            <ColorMatrix matrix={matrizTintado(activo ? p.colorActivo : p.colorInactivo)} />
          </SkiaImage>
        </Group>
      ) : (
        <Group transform={[{ translateX: x - 11.5 }, { translateY: y - 18.5 }, { scale: 23 / 24 }]}>
          {activo ? <Path path={item.forma.replace('v2M', 'v2ZM')} color={color} /> : null}
          <Path path={item.forma} color={color} style="stroke" strokeWidth={2} strokeCap="round" strokeJoin="round" />
          {item.detalle ? (
            <Path path={item.detalle} color={activo ? '#F7EBE1' : color}
              style={activo && item.huecoLleno ? 'fill' : 'stroke'} strokeWidth={2} strokeCap="round" />
          ) : null}
        </Group>
      )}
      <Text x={x - letra.measureText(item.etiqueta).width / 2} y={y + 17}
        text={item.etiqueta} font={letra} color={color} />
      {item.cuenta > 0 ? (
        <Group>
          <Circle cx={x + 13} cy={y - 17} r={8} color="#1F2437" />
          <Circle cx={x + 13} cy={y - 17} r={6.5} color={p.colorActivo} />
          <Text x={x + 13 - chica.measureText(cuenta).width / 2} y={y - 14}
            text={cuenta} font={chica} color="#FFFFFF" />
        </Group>
      ) : null}
    </Group>
  );
}

export const LenteSkia = React.memo(function LenteSkia(p: Props) {
  const autoIcono = useImage(require('../../assets/auto-icono.png'));
  const ancho = p.anchoBarra + MARGEN * 2;
  const alto = p.altoBarra + MARGEN * 2;
  const visible = useDerivedValue(() => (p.inflar.value > 0.02 ? 1 : 0));
  const uniforms = useDerivedValue(() => {
    const k = Math.max(0, Math.min(1, p.inflar.value));
    return {
      c: [((p.centro.value + p.cola.value) / 2 + MARGEN) * PD, alto / 2 * PD],
      medio: [p.anchoLente / 2 * PD, p.altoLente / 2 * PD],
      banda: BANDA * PD,
      fuerza: FUERZA * k * PD,
    };
  });

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -MARGEN, top: -MARGEN, width: ancho, height: alto }}>
      <Canvas style={{ flex: 1 }}>
        <Group opacity={visible}>
          {/* Se dibuja a la densidad real de la pantalla para que no se pixele. */}
          <Group transform={[{ scale: 1 / PD }]}>
            <Group layer={<Paint><RuntimeShader source={fuente} uniforms={uniforms} /></Paint>}>
              <Fill color="transparent" />
              <Group transform={[{ scale: PD }, { translateX: MARGEN }, { translateY: MARGEN }]}>
                {p.items.map((item, i) => (
                  <Item key={item.id} {...p} item={item} activo={p.marcada === i} autoIcono={autoIcono}
                    x={p.relleno + p.anchoColumna * (i + 0.5)} />
                ))}
              </Group>
            </Group>
          </Group>
        </Group>
      </Canvas>
    </View>
  );
});