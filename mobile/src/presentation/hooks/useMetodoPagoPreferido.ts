// Archivo: mobile/src/presentation/hooks/useMetodoPagoPreferido.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type MetodoPagoPreferido = 'efectivo' | 'transferencia' | 'mercadopago';

const CLAVE_METODO_PAGO = '@ruta-compartida/metodo-pago-preferido';
const esMetodoPagoPreferido = (valor: string | null): valor is MetodoPagoPreferido =>
  valor === 'efectivo' || valor === 'transferencia' || valor === 'mercadopago';

/** Lee y persiste el medio de pago preferido sin pisar una elección hecha durante la hidratación. */
export function useMetodoPagoPreferido() {
  const [metodoPagoPreferido, setMetodoPagoPreferidoEstado] = useState<MetodoPagoPreferido>('efectivo');
  const cambioLocalRef = useRef(false);

  useEffect(() => {
    let vigente = true;
    void AsyncStorage.getItem(CLAVE_METODO_PAGO).then(valor => {
      if (vigente && !cambioLocalRef.current && esMetodoPagoPreferido(valor)) {
        setMetodoPagoPreferidoEstado(valor);
      }
    }).catch(() => undefined);
    return () => { vigente = false; };
  }, []);

  const setMetodoPagoPreferido = useCallback((metodo: MetodoPagoPreferido) => {
    cambioLocalRef.current = true;
    setMetodoPagoPreferidoEstado(metodo);
    void AsyncStorage.setItem(CLAVE_METODO_PAGO, metodo).catch(() => undefined);
  }, []);

  return { metodoPagoPreferido, setMetodoPagoPreferido };
}
