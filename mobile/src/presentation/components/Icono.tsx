// Archivo: mobile/src/presentation/components/Icono.tsx
/** Centraliza los iconos utilizados por los componentes de la aplicación. */
import React from 'react';
import Feather from '@expo/vector-icons/Feather';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { BusFront, Route, Ticket } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../core/theme/theme';

type NombreIconoFeather = React.ComponentProps<typeof Feather>['name'];
export type NombreIcono = NombreIconoFeather | 'car' | 'car-front' | 'bus-front' | 'route' | 'ticket' | 'conductor-cinturon' | 'mercado-pago' | 'crosshair';

interface Props {
  nombre: NombreIcono;
  tamano?: number;
  color?: React.ComponentProps<typeof Feather>['color'];
}

export function Icono({ nombre, tamano = 20, color = colors.text }: Props) {
  if (nombre === 'crosshair') {
    return (
      <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none">
        <Path d="M12 0.8v4.4M12 18.8v4.4M0.8 12h4.4M18.8 12h4.4" stroke={color} strokeWidth="2.5" strokeLinecap="butt" />
        <Circle cx="12" cy="12" r="6.7" stroke={color} strokeWidth="2.2" />
        <Circle cx="12" cy="12" r="3.1" fill={color} />
      </Svg>
    );
  }
  if (nombre === 'car' || nombre === 'car-front') {
    return <FontAwesome name="car" size={tamano} color={color} />;
  }
  if (nombre === 'bus-front') {
    return <BusFront size={tamano} color={color} strokeWidth={2.1} />;
  }
  if (nombre === 'route') {
    return <Route size={tamano} color={color} strokeWidth={2.1} />;
  }
  if (nombre === 'ticket') {
    return (
      <Ticket
        size={tamano}
        color={color}
        strokeWidth={2.1}
        accessibilityLabel="Ticket de reserva"
      />
    );
  }
  if (nombre === 'conductor-cinturon') {
    return (
      <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none">
        <Circle cx="8.8" cy="5.2" r="2.5" stroke={color} strokeWidth="1.7" />
        <Path d="M4.5 14.4c.7-3.1 2.1-4.8 4.5-4.8 1.8 0 3.1.8 4 2.4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        <Path d="M7.1 9.8 13 19.2" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
        <Path d="M4.3 20.2h8.4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        <Circle cx="17.1" cy="16.8" r="4.3" stroke={color} strokeWidth="1.7" />
        <Path d="M17.1 12.5v2.1m-3.7 2.2h7.4m-5.6 2.8 1.9-2.8" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </Svg>
    );
  }
  if (nombre === 'mercado-pago') {
    return (
      <Svg width={tamano} height={tamano} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="11" fill="#009EE3" />
        <Path d="m4.8 10 3.1-2.2 3.1 1.1 1.1-.8a2.1 2.1 0 0 1 2.3 0l1 .7 2.8-1.1 1.2 2.1-2.2 5.2-2.8-1.1-2.1 1.7-2.1-1.2-2.3.4-2.1-4.8Z" fill="none" stroke="#fff" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="m8.2 7.8 2.4 2.3m2.3-2.2-2.3 2.5m2.3.2 2.1 2.1m-4.2-1.1 2.2 2.2" fill="none" stroke="#fff" strokeWidth="1.25" strokeLinecap="round" />
      </Svg>
    );
  }
  return <Feather name={nombre as NombreIconoFeather} size={tamano} color={color} />;
}
