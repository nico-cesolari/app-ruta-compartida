// Archivo: mobile/src/presentation/screens/PantallaSolicitarPaquete.tsx
// ¿Para qué sirve? Presenta el formulario para solicitar el envío de un paquete en un viaje.
// ¿Qué hace? Gestiona campos y validaciones inmediatas, y muestra las condiciones devueltas por el backend.
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSize, radius, spacing } from '../../core/theme/theme';
import { formatearPrecio } from '../../core/utils/formato';
import { localidadVisible } from '../../core/utils/localidad';
import { Ride } from '../../domain/entities/Ride';
import type { TamanoPaquete } from '../../modules/paquetes';
import {
  ErroresPaquete,
  parsearPeso,
  validarPaquete,
} from '../../domain/validation/paquete';
import { CampoSelector } from '../components/CampoSelector';
import { CampoTexto } from '../components/CampoTexto';
import { Encabezado } from '../components/Encabezado';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosSolicitarPaquete } from '../hooks/useServiciosSolicitarPaquete';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { Tarjeta } from '../components/Tarjeta';
import { mensajeDeError } from '../hooks/useErrorMensaje';
import { limitarCaracteresUnicode } from '../utils/TextoUnicode';

interface Props {
  viaje: Ride;
  onVolver: () => void;
  /** Se llama cuando la solicitud se registró correctamente. */
  onEnviado: () => void;
}

const TAMANOS = [
  { valor: 'chico' as TamanoPaquete, etiqueta: 'Chico', detalle: 'Sobre / caja' },
  { valor: 'mediano' as TamanoPaquete, etiqueta: 'Mediano', detalle: 'Mochila' },
  { valor: 'grande' as TamanoPaquete, etiqueta: 'Grande', detalle: 'Baúl' },
];

export function SolicitarPaqueteScreen({ viaje, onVolver, onEnviado }: Props) {
  const servicios = useServiciosSolicitarPaquete();
  const [descripcion, setDescripcion] = useState('');
  const [tamano, setTamano] = useState<TamanoPaquete>('chico');
  const [pesoKg, setPesoKg] = useState('');
  const [destinatario, setDestinatario] = useState('');
  const [telefono, setTelefono] = useState('');
  const [errores, setErrores] = useState<ErroresPaquete>({});
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const metodoPagoSena: 'mercadopago' = 'mercadopago';
  const [senaSeguridad, setSenaSeguridad] = useState<number | null>(null);
  const [monedaCodigo, setMonedaCodigo] = useState('ARS');
  const [monedaDecimales, setMonedaDecimales] = useState(2);
  const [pesoMaximoKg, setPesoMaximoKg] = useState<number | null>(null);
  const [cargandoConfiguracion, setCargandoConfiguracion] = useState(true);

  // Consulta al backend la seña y el peso máximo vigentes para los envíos.
  useEffect(() => {
    let vigente = true;
    servicios.obtenerConfiguracion()
      .then(configuracion => {
        if (!vigente) return;
        setSenaSeguridad(configuracion.sena_seguridad);
        setMonedaCodigo(configuracion.moneda || 'ARS');
        setMonedaDecimales(2);
        setPesoMaximoKg(configuracion.peso_maximo_kg);
        setCargandoConfiguracion(false);
      })
      .catch(() => {
        if (!vigente) return;
        setSenaSeguridad(null);
        setPesoMaximoKg(null);
        setCargandoConfiguracion(false);
      });
    return () => { vigente = false; };
  }, [servicios]);

  // Valida los campos para dar feedback inmediato y delega la validación definitiva al backend.
  const enviar = async () => {
    const e = validarPaquete(
      { descripcion, pesoKg, destinatario, telefono },
      pesoMaximoKg,
    );
    setErrores(e);
    if (Object.keys(e).length > 0) {
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await servicios.solicitar({
        viajeId: viaje.id,
        viajeResumen: `${viaje.origen} → ${viaje.destino} · ${viaje.salida}`,
        descripcion,
        tamano,
        pesoKg: parsearPeso(pesoKg),
        destinatario,
        telefonoDestinatario: telefono,
        metodoPagoSena,
      });
      onEnviado();
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo registrar la solicitud.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={styles.contenido}
        >
          <Encabezado titulo="Enviar un paquete" subtitulo="Coordiná el envío de tu paquete en un viaje disponible." onVolver={onVolver} />

          <Tarjeta style={styles.resumen}>
            <View style={styles.resumenIcono}>
              <Icono nombre="navigation" tamano={18} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.resumenEtiqueta}>VIAJE SELECCIONADO</Text>
              <Text style={styles.resumenRuta} numberOfLines={2}>
                {localidadVisible(viaje.origen)} → {localidadVisible(viaje.destino)}
              </Text>
              <Text style={styles.resumenDetalle}>
                {viaje.salida} · {viaje.conductor}{pesoMaximoKg !== null ? ` · hasta ${pesoMaximoKg} kg` : ''}
              </Text>
            </View>
          </Tarjeta>

          {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} /> : null}

          <Text style={styles.subtituloSeccion}>Datos del paquete</Text>
          <CampoTexto
            etiqueta="¿Qué vas a enviar?"
            placeholder="Ej: Caja con libros"
            value={descripcion}
            onChangeText={setDescripcion}
            error={errores.descripcion}
            autoCapitalize="sentences"
            maxLength={300}
          />
          <CampoSelector
            etiqueta="Tamaño"
            opciones={TAMANOS}
            valor={tamano}
            onCambiar={setTamano}
          />
          <CampoTexto
            etiqueta="Peso aproximado (kg)"
            placeholder="Ej: 2,5"
            value={pesoKg}
            onChangeText={valor => setPesoKg(limitarCaracteresUnicode(valor, 8))}
            maxLength={8}
            error={errores.pesoKg}
            keyboardType="decimal-pad"
          />
          {pesoMaximoKg !== null ? (
            <Text style={styles.ayudaPeso}>
              Peso máximo permitido para este viaje: {pesoMaximoKg} kg.
            </Text>
          ) : null}
          <Text style={styles.subtituloSeccion}>Datos de quien recibe</Text>
          <CampoTexto
            etiqueta="Nombre de quien recibe"
            placeholder="Nombre y apellido"
            value={destinatario}
            onChangeText={valor => setDestinatario(limitarCaracteresUnicode(valor, 80))}
            maxLength={80}
            error={errores.destinatario}
            autoCapitalize="words"
          />
          <CampoTexto
            etiqueta="Teléfono de quien recibe"
            placeholder="Ej: 381 555 1234"
            value={telefono}
            onChangeText={valor => setTelefono(limitarCaracteresUnicode(valor, 30))}
            maxLength={30}
            error={errores.telefono}
            keyboardType="phone-pad"
          />

          <Tarjeta style={styles.senaCard}>
            <View style={styles.senaCabecera}>
              <View style={styles.senaIcono}><Icono nombre="shield" tamano={20} color={colors.primary} /></View>
              <View style={styles.flex}>
                <Text style={styles.senaTitulo}>Seña de seguridad obligatoria</Text>
                <Text style={styles.senaMonto}>{senaSeguridad !== null ? formatearPrecio(senaSeguridad, monedaCodigo, monedaDecimales) : cargandoConfiguracion ? 'Consultando importe…' : 'Importe no disponible'}</Text>
              </View>
            </View>
            <Text style={styles.senaDetalle}>
              La seña se abona en el checkout seguro de Mercado Pago. El envío se mantiene pendiente hasta que el backend confirme el pago aprobado.
            </Text>
            <View style={styles.metodoPagoFijo}>
              <View style={styles.metodoPagoIcono}>
                <Icono nombre="smartphone" tamano={18} color={colors.primaryDark} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.metodoPagoTitulo}>Mercado Pago</Text>
                <Text style={styles.metodoPagoDetalle}>Pago seguro dentro de la app</Text>
              </View>
              <Icono nombre="check-circle" tamano={18} color={colors.success} />
            </View>
          </Tarjeta>

          <Text style={styles.nota}>
            El costo del envío lo acordás directamente con el conductor.
          </Text>

          <PrimaryButton
            titulo="Registrar envío y seña pendiente"
            onPress={enviar}
            cargando={enviando}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { paddingBottom: spacing.xl },
  resumen: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.lg, borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  resumenIcono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  resumenEtiqueta: { color: colors.primaryDark, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginBottom: 3 },
  resumenRuta: { fontSize: fontSize.md, lineHeight: 21, fontWeight: '800', color: colors.ink },
  resumenDetalle: { fontSize: fontSize.sm, lineHeight: 18, color: colors.textMuted, marginTop: spacing.xs },
  ayudaPeso: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 17, marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  subtituloSeccion: { color: colors.ink, fontSize: fontSize.md, fontWeight: '800', marginTop: spacing.xs, marginBottom: spacing.sm },
  senaCard: { padding: spacing.lg, marginBottom: spacing.md, borderColor: colors.primarySoftBorder, backgroundColor: colors.surface },
  senaCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  senaIcono: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder, alignItems: 'center', justifyContent: 'center' },
  senaTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '800' },
  senaMonto: { color: colors.primaryDark, fontSize: fontSize.xl, lineHeight: 28, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: spacing.xs },
  senaDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  metodoPagoFijo: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  metodoPagoIcono: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  metodoPagoTitulo: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  metodoPagoDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  nota: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    lineHeight: 20,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
});
