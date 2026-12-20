// Archivo: mobile/src/modules/reservas/presentation/components/BusquedaReservas.tsx
import React from 'react';
import { BusquedaConversacionesChat } from '../../../../presentation/components/chat/BusquedaConversacionesChat';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';
import { useTema } from '../../../../presentation/context/TemaContext';
import { obtenerColoresSolicitudes } from '../../../../core/theme/design-system';

interface Props {
  visible: boolean;
  value: string;
  placeholder: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  onChange: (texto: string) => void;
  onClear: () => void;
  paletaSolicitudes?: boolean;
}

/** Adapta el buscador compartido de Mensajes a la pantalla de reservas. */
export function BusquedaReservas({
  visible,
  value,
  placeholder,
  accessibilityLabel,
  accessibilityHint,
  onChange,
  onClear,
  paletaSolicitudes = false,
}: Props) {
  const { t } = useIdioma();
  const { oscuro } = useTema();
  const paleta = obtenerColoresSolicitudes(oscuro);

  if (!visible) return null;

  return (
    <BusquedaConversacionesChat
      valor={value}
      onCambiar={onChange}
      placeholder={placeholder}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityClearLabel={t('home.clearReservationSearch')}
      onLimpiar={onClear}
      coloresPersonalizados={paletaSolicitudes ? { surface: paleta.surface, searchBorder: paleta.searchBorder, textPrimary: paleta.textPrimary, textSecondary: paleta.textSecondary } : undefined}
    />
  );
}
