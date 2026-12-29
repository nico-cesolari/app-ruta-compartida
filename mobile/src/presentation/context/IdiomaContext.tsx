/**
 * Archivo: mobile/src/presentation/context/IdiomaContext.tsx
 * para que sirve? Mantiene el idioma elegido por la persona en toda la aplicación.
 * que hace? Persiste la selección y entrega textos traducidos a las pantallas.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { traducciones, type ClaveIdioma, type IdiomaApp } from '../i18n';
export type { IdiomaApp } from '../i18n';

const CLAVE_PREFERENCIA = '@ruta-compartida/idioma';
const idiomaPredeterminado: IdiomaApp = 'es-AR';



interface IdiomaContexto {
  idioma: IdiomaApp;
  cambiarIdioma: (idioma: IdiomaApp) => Promise<void>;
  t: (clave: ClaveIdioma | string) => string;
}

const ContextoIdioma = createContext<IdiomaContexto | null>(null);

/** Recupera o persiste a preferência de idioma local do dispositivo. */
export function IdiomaProvider({ children }: { children: React.ReactNode }) {
  const [idioma, setIdioma] = useState<IdiomaApp>(idiomaPredeterminado);

  useEffect(() => {
    let vigente = true;
    AsyncStorage.getItem(CLAVE_PREFERENCIA).then(valor => {
      if (vigente && (valor === 'es-AR' || valor === 'en' || valor === 'pt-BR')) {
        setIdioma(valor);
      }
    }).catch(() => undefined);
    return () => { vigente = false; };
  }, []);

  /** Persiste el idioma seleccionado y actualiza todas las pantallas suscriptas. */
  const cambiarIdioma = useCallback(async (nuevoIdioma: IdiomaApp) => {
    await AsyncStorage.setItem(CLAVE_PREFERENCIA, nuevoIdioma);
    setIdioma(nuevoIdioma);
  }, []);

  /** Devuelve el texto del idioma activo con fallback seguro al español. */
  const t = useCallback((clave: ClaveIdioma | string) => {
    const idiomaActual = traducciones[idioma] as Record<string, string>;
    const espanol = traducciones['es-AR'] as Record<string, string>;
    return idiomaActual[clave] ?? espanol[clave] ?? clave;
  }, [idioma]);

  const valor = useMemo(() => ({ idioma, cambiarIdioma, t }), [idioma, cambiarIdioma, t]);
  return <ContextoIdioma.Provider value={valor}>{children}</ContextoIdioma.Provider>;
}

/** Expone el idioma y el catálogo de textos al resto de la interfaz. */
export function useIdioma(): IdiomaContexto {
  const contexto = useContext(ContextoIdioma);
  if (!contexto) throw new Error('useIdioma deve ser usado dentro de IdiomaProvider.');
  return contexto;
}
