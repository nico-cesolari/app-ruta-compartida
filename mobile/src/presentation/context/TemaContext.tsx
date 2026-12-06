/**
 * Archivo: mobile/src/presentation/context/TemaContext.tsx
 * Responsabilidad: Comparte estado («tema context»).
 * Diseño de sistemas: Provider / Context (Observer).
 * Principio SOLID: SRP: contexto acotado.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import { PALETA_CLARA as TOKENS_CLAROS, PALETA_OSCURO as TOKENS_OSCUROS } from '../../core/theme/paletas';
import { guardarPreferenciasInicio, obtenerPreferenciasInicio } from '../../core/utils/preferenciasInicio';

export type ModoColor = 'claro' | 'oscuro';

export interface PaletaApp {
  primary: string;
  /** Naranja fuerte compartido por logotipo y acciones principales. */
  primaryAction: string;
  onPrimary: string;
  primaryDark: string;
  primaryTint: string;
  primarySoft: string;
  ink: string;
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  border: string;
  danger: string;
  dangerBg: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  sheetBackground: string;
  mapChrome: string;
  mapChromeText: string;
  mapTextMuted: string;
  seatOccupied: string;
  seatOccupiedBorder: string;
  seatOccupiedText: string;
}

/** El contexto consume los mismos tokens que los estilos y Android DayNight. */
const PALETA_CLARA: PaletaApp = TOKENS_CLAROS;
const PALETA_OSCURO: PaletaApp = TOKENS_OSCUROS;

interface TemaContextValue {
  modoColor: ModoColor;
  oscuro: boolean;
  palette: PaletaApp;
  cambiarModoColor: (modo: ModoColor) => Promise<void>;
  /** Aplica el tema en memoria sin persistirlo; Configuración lo llama solo después de guardar. */
  aplicarModoColor: (modo: ModoColor) => void;
}

const TemaContext = createContext<TemaContextValue | undefined>(undefined);

/** Comparte y persiste el tema para que todas las pantallas reaccionen al cambio. */
export function TemaProvider({ children }: { children: React.ReactNode }) {
  const [modoColor, setModoColor] = useState<ModoColor>('claro');

  useEffect(() => {
    let vigente = true;
    obtenerPreferenciasInicio()
      .then(preferencias => {
        if (!vigente) return;
        setModoColor(preferencias.modoColor);
        Appearance.setColorScheme(preferencias.modoColor === 'oscuro' ? 'dark' : 'light');
      })
      .catch(() => undefined);
    return () => { vigente = false; };
  }, []);

  const aplicarModoColor = useCallback((modo: ModoColor) => {
    setModoColor(modo);
    Appearance.setColorScheme(modo === 'oscuro' ? 'dark' : 'light');
  }, []);

  const cambiarModoColor = useCallback(async (modo: ModoColor) => {
    aplicarModoColor(modo);
    const actuales = await obtenerPreferenciasInicio();
    await guardarPreferenciasInicio({ ...actuales, modoColor: modo });
  }, [aplicarModoColor]);

  const value = useMemo(() => ({
    modoColor,
    oscuro: modoColor === 'oscuro',
    palette: modoColor === 'oscuro' ? PALETA_OSCURO : PALETA_CLARA,
    cambiarModoColor,
    aplicarModoColor,
  }), [modoColor, cambiarModoColor, aplicarModoColor]);

  return <TemaContext.Provider value={value}>{children}</TemaContext.Provider>;
}

export function useTema(): TemaContextValue {
  const contexto = useContext(TemaContext);
  if (!contexto) throw new Error('useTema debe usarse dentro de TemaProvider.');
  return contexto;
}
