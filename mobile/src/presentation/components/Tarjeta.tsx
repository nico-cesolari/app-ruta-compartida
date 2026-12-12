// Archivo: mobile/src/presentation/components/Tarjeta.tsx
/** API de tarjeta compatible que reutiliza la superficie común de la aplicación. */
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { PanelSuperficie } from './PanelSuperficie';

type VarianteTarjeta = 'normal' | 'elevada' | 'suave' | 'contorno';

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variante?: VarianteTarjeta;
  compacta?: boolean;
  sinBorde?: boolean;
}

/** Mantiene una API sencilla y delega estilos, densidad y variantes en PanelSuperficie. */
export function Tarjeta({
  children,
  style,
  variante = 'normal',
  compacta = false,
  sinBorde = false,
}: Props) {
  return (
    <PanelSuperficie
      variante={variante}
      densidad={compacta ? 'compacta' : 'normal'}
      sinBorde={sinBorde}
      style={style}
    >
      {children}
    </PanelSuperficie>
  );
}
