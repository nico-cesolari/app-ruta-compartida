/** Permite consultar y administrar los métodos de pago de la cuenta. */
// Archivo: mobile/src/presentation/screens/PantallaMetodosPago.tsx
// Métodos configurables; el efectivo se considera el método por defecto y no se administra acá.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { formatearPrecio } from '../../core/utils/formato';
import * as WebBrowser from 'expo-web-browser';
import type { ComprobantePagoDto, CuentaMercadoPagoDto, EstadoOperacionQr, MovimientoPagoDto } from '../../modules/viajes';
import type { NuevoMetodoPago, PaymentMethod, TipoPago } from '../../modules/pagos';
import { analizarTarjeta, formatearNumeroTarjeta } from '../../modules/pagos';
import { DialogoAplicacion } from '../components/DialogoAplicacion';
import { CampoSelector } from '../components/CampoSelector';
import { CampoTexto } from '../components/CampoTexto';
import { BotonAccion } from '../components/BotonAccion';
import { Encabezado } from '../components/Encabezado';
import { ErrorBanner } from '../components/errors/BannerError';
import { EstadoVacio } from '../components/EstadoVacio';
import { SkeletonMetodosPago } from '../components/SkeletonContenido';
import { Etiqueta } from '../components/Etiqueta';
import { Icono, NombreIcono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { Tarjeta } from '../components/Tarjeta';
import { useMetodosPago } from '../../modules/pagos';
import { useServiciosMetodosPago } from '../hooks/useServiciosMetodosPago';

WebBrowser.maybeCompleteAuthSession();

interface Props {
  onVolver: () => void;
  finalidad?: 'pago' | 'cobro';
}

const ICONOS: Record<TipoPago, NombreIcono> = {
  tarjeta: 'credit-card',
  mercadopago: 'mercado-pago',
  efectivo: 'dollar-sign',
  transferencia: 'dollar-sign',
};

const TIPOS_PAGO = [
  { valor: 'tarjeta' as TipoPago, etiqueta: 'Tarjeta' },
  { valor: 'mercadopago' as TipoPago, etiqueta: 'Mercado Pago' },
];

function presentarEstadoMovimiento(estado: string): { texto: string; tono: 'ok' | 'aviso' | 'error' | 'neutro' } {
  if (estado === 'pagado') return { texto: 'Pagado', tono: 'ok' };
  if (estado === 'reintegrado') return { texto: 'Reintegrado', tono: 'neutro' };
  if (estado === 'pendiente' || estado === 'creando') return { texto: 'Pendiente', tono: 'aviso' };
  if (estado === 'vencido') return { texto: 'Vencido', tono: 'neutro' };
  if (estado === 'cancelado') return { texto: 'Cancelado', tono: 'neutro' };
  return { texto: 'En revisión', tono: 'error' };
}

function presentarFechaMovimiento(fecha: string | null): string {
  if (!fecha) return 'Fecha no disponible';
  const instante = new Date(fecha);
  if (!Number.isFinite(instante.getTime())) return fecha;
  return instante.toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',
  });
}

const TIPOS_COBRO = [
  { valor: 'mercadopago' as TipoPago, etiqueta: 'Mercado Pago' },
  { valor: 'transferencia' as TipoPago, etiqueta: 'Transferencia bancaria' },
];

function titulo(m: PaymentMethod): string {
  if (m.tipo === 'tarjeta') {
    return `${m.marca ?? 'Tarjeta'} •••• ${m.ultimos4}`;
  }
  if (m.tipo === 'mercadopago') return 'Mercado Pago';
  if (m.tipo === 'transferencia') return 'Transferencia bancaria';
  return 'Efectivo';
}

export function MetodosPagoScreen({ onVolver, finalidad = 'pago' }: Props) {
  const serviciosMetodosPago = useServiciosMetodosPago();
  const { metodos, cargando, mutando, error, limpiarError, recargar, agregar, marcarPrincipal, eliminar } =
    useMetodosPago(serviciosMetodosPago, finalidad);
  const [agregando, setAgregando] = useState(false);
  const [metodoPendienteEliminar, setMetodoPendienteEliminar] = useState<PaymentMethod | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const guardandoRef = useRef(false);
  const eliminandoRef = useRef(false);
  const [conexionMercadoPago, setConexionMercadoPago] = useState<CuentaMercadoPagoDto | null>(null);
  const [cargandoConexion, setCargandoConexion] = useState(finalidad === 'cobro');
  const [conectandoMercadoPago, setConectandoMercadoPago] = useState(false);
  const [desconectandoMercadoPago, setDesconectandoMercadoPago] = useState(false);
  const [confirmarDesconexionVisible, setConfirmarDesconexionVisible] = useState(false);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoPagoDto[]>([]);
  const [cargandoMovimientos, setCargandoMovimientos] = useState(finalidad === 'pago');
  const [errorMovimientos, setErrorMovimientos] = useState<string | null>(null);
  const [comprobante, setComprobante] = useState<ComprobantePagoDto | null>(null);
  const [cargandoComprobanteId, setCargandoComprobanteId] = useState<string | null>(null);
  const [verificandoPago, setVerificandoPago] = useState(false);
  const [resultadoVerificacionPago, setResultadoVerificacionPago] = useState<EstadoOperacionQr | null>(null);
  const [errorVerificacionPago, setErrorVerificacionPago] = useState<string | null>(null);

  const cargarConexionMercadoPago = useCallback(async () => {
    if (finalidad !== 'cobro') return;
    setCargandoConexion(true);
    setErrorConexion(null);
    try {
      const estado = await serviciosMetodosPago.estadoConexionMercadoPago();
      setConexionMercadoPago(estado);
    } catch (error) {
      setErrorConexion(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo consultar la conexión con Mercado Pago.',
      );
    } finally {
      setCargandoConexion(false);
    }
  }, [finalidad, serviciosMetodosPago]);

  useEffect(() => {
    void cargarConexionMercadoPago();
  }, [cargarConexionMercadoPago]);

  const cargarMovimientos = useCallback(async () => {
    if (finalidad !== 'pago') return;
    setCargandoMovimientos(true);
    setErrorMovimientos(null);
    try {
      const respuesta = await serviciosMetodosPago.listarMovimientosPago();
      setMovimientos(Array.isArray(respuesta.movimientos) ? respuesta.movimientos : []);
    } catch (error) {
      setErrorMovimientos(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo consultar tu historial de pagos.',
      );
    } finally {
      setCargandoMovimientos(false);
    }
  }, [finalidad, serviciosMetodosPago]);

  useEffect(() => {
    void cargarMovimientos();
  }, [cargarMovimientos]);

  const abrirComprobante = async (comprobanteId: string) => {
    if (cargandoComprobanteId) return;
    setCargandoComprobanteId(comprobanteId);
    setErrorMovimientos(null);
    setResultadoVerificacionPago(null);
    setErrorVerificacionPago(null);
    try {
      const resultado = await serviciosMetodosPago.obtenerComprobantePago(comprobanteId);
      setComprobante(resultado);
    } catch (error) {
      setErrorMovimientos(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo verificar el comprobante en el servidor.',
      );
    } finally {
      setCargandoComprobanteId(null);
    }
  };

  const verificarPagoEnServidor = async () => {
    const comprobanteActual = comprobante;
    if (!comprobanteActual?.pago_id || verificandoPago) return;
    setVerificandoPago(true);
    setErrorVerificacionPago(null);
    setResultadoVerificacionPago(null);
    try {
      const estado = await serviciosMetodosPago.obtenerEstadoPagoQr(comprobanteActual.pago_id);
      setResultadoVerificacionPago(estado.estado);
      if (estado.comprobante_id) {
        const actualizado = await serviciosMetodosPago.obtenerComprobantePago(estado.comprobante_id);
        setComprobante(actualizado);
      }
    } catch (error) {
      setErrorVerificacionPago(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo consultar el estado de la orden en el servidor.',
      );
    } finally {
      setVerificandoPago(false);
    }
  };

  const conectarMercadoPago = async () => {
    if (conectandoMercadoPago || cargandoConexion) return;
    setConectandoMercadoPago(true);
    setErrorConexion(null);
    try {
      const inicio = await serviciosMetodosPago.iniciarConexionMercadoPago();
      const resultado = await WebBrowser.openAuthSessionAsync(
        inicio.authorization_url,
        inicio.app_return_url,
      );
      if (resultado.type === 'success') {
        const estado = new URL(resultado.url).searchParams.get('estado');
        if (estado !== 'conectado') {
          throw new Error('Mercado Pago no completó la conexión. Volvé a intentarlo.');
        }
        await cargarConexionMercadoPago();
      }
    } catch (error) {
      setErrorConexion(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo conectar Mercado Pago.',
      );
    } finally {
      setConectandoMercadoPago(false);
    }
  };

  const desconectarMercadoPago = async () => {
    if (desconectandoMercadoPago || !conexionMercadoPago?.connected) return;
    setDesconectandoMercadoPago(true);
    setErrorConexion(null);
    try {
      await serviciosMetodosPago.desconectarMercadoPago();
      setConexionMercadoPago({ connected: false, provider: 'mercadopago' });
    } catch (error) {
      setErrorConexion(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'No se pudo desconectar Mercado Pago.',
      );
    } finally {
      setDesconectandoMercadoPago(false);
    }
  };

  const [tipo, setTipo] = useState<TipoPago>(finalidad === 'cobro' ? 'mercadopago' : 'tarjeta');
  const [numero, setNumero] = useState('');
  const [titular, setTitular] = useState('');
  const [errores, setErrores] = useState<{ numero?: string; titular?: string }>({});
  const [guardando, setGuardando] = useState(false);
  // Métodos de efectivo guardados anteriormente se ocultan: ya no necesitan configuración.
  const metodosVisibles = metodos.filter(m => m.tipo !== 'efectivo');

  const cambiarTipoPago = (nuevoTipo: TipoPago) => {
    if (guardando || mutando || eliminando) return;
    setTipo(nuevoTipo);
    setNumero('');
    setTitular('');
    setErrores({});
  };

  const reiniciar = () => {
    setAgregando(false);
    setTipo(finalidad === 'cobro' ? 'mercadopago' : 'tarjeta');
    setNumero('');
    setTitular('');
    setErrores({});
  };

  const guardar = async () => {
    if (guardandoRef.current) return;
    const e: typeof errores = {};
    const t = analizarTarjeta(numero);
    if (tipo !== 'efectivo' && titular.trim().length < 2) {
      e.titular = tipo === 'tarjeta'
        ? 'Ingresá el nombre del titular.'
        : tipo === 'transferencia'
          ? 'Ingresá el alias, CBU o CVU.'
          : finalidad === 'cobro'
            ? 'Ingresá el link de cobro de Mercado Pago.'
            : 'Ingresá tu alias o correo de Mercado Pago.';
    }
    if (finalidad === 'cobro' && tipo === 'mercadopago' && titular.trim().length >= 2) {
      try {
        const link = new URL(titular.trim());
        const dominiosPermitidos = ['link.mercadopago.com.ar', 'www.mercadopago.com.ar', 'mpago.la'];
        if (link.protocol !== 'https:' || !dominiosPermitidos.includes(link.hostname.toLowerCase())) {
          e.titular = 'Usá un link HTTPS de Mercado Pago, por ejemplo https://link.mercadopago.com.ar/tu-alias.';
        }
      } catch {
        e.titular = 'Ingresá el link HTTPS de cobro de Mercado Pago.';
      }
    }
    if (finalidad === 'cobro' && tipo === 'transferencia' && titular.trim()) {
      const identificador = titular.trim();
      const aliasValido = /^[A-Za-z0-9.-]{6,20}$/.test(identificador);
      const claveValida = /^\d{22}$/.test(identificador.replace(/\s/g, ''));
      if (!aliasValido && !claveValida) {
        e.titular = 'Ingresá un alias de 6 a 20 caracteres o un CBU/CVU de 22 dígitos.';
      }
    }
    if (tipo === 'tarjeta' && !t.valida) {
      e.numero = 'El número de tarjeta no es válido.';
    }
    setErrores(e);
    if (Object.keys(e).length > 0) {
      return;
    }
    guardandoRef.current = true;
    setGuardando(true);
    try {
      // El número completo NO se envía ni se guarda: solo marca y últimos 4.
      const esLinkCobroMercadoPago = finalidad === 'cobro' && tipo === 'mercadopago';
      const ok = await agregar({
        tipo,
        titular: esLinkCobroMercadoPago
          ? 'Mercado Pago'
          : tipo === 'efectivo' ? 'Pago en efectivo' : titular.trim(),
        referencia: esLinkCobroMercadoPago ? titular.trim() : undefined,
        ultimos4: tipo === 'tarjeta' ? t.ultimos4 : undefined,
        marca: tipo === 'tarjeta' ? t.marca : undefined,
      });
      if (ok) reiniciar();
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const confirmarEliminar = (m: PaymentMethod) => setMetodoPendienteEliminar(m);

  const ejecutarEliminar = async () => {
    const metodo = metodoPendienteEliminar;
    if (!metodo || eliminando || eliminandoRef.current) return;
    eliminandoRef.current = true;
    setEliminando(true);
    try {
      // El diálogo se cierra solo cuando el servidor confirma la eliminación.
      const ok = await eliminar(metodo.id);
      if (ok) setMetodoPendienteEliminar(null);
    } finally {
      eliminandoRef.current = false;
      setEliminando(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.contenido}
        >
          <Encabezado
            titulo={finalidad === 'cobro' ? 'Métodos de cobro' : 'Métodos de pago'}
            subtitulo={finalidad === 'cobro' ? 'Administrá cómo recibís los cobros de tus viajes.' : 'Administrá los medios para pagar tus reservas.'}
            onVolver={onVolver}
          />
          {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void recargar(); }} onCerrar={limpiarError} /> : null}
          {errorConexion ? <ErrorBanner mensaje={errorConexion} accionTitulo="Reintentar" onAccion={() => { void cargarConexionMercadoPago(); }} onCerrar={() => setErrorConexion(null)} /> : null}

          {finalidad === 'pago' ? (
            <Tarjeta style={styles.historialCard}>
              <View style={styles.historialCabecera}>
                <View style={styles.metodoDatos}>
                  <Text accessibilityRole="header" style={styles.seccionTitulo}>Mis movimientos</Text>
                  <Text style={styles.metodoDetalle}>Pagos de tus reservas, sin saldo almacenado en Ruta</Text>
                </View>
                <BotonAccion
                  label="Actualizar"
                  variante="texto"
                  compacto
                  disabled={cargandoMovimientos}
                  cargando={cargandoMovimientos}
                  leadingIcon={<Icono nombre="refresh-cw" tamano={14} color={colors.primaryDark} />}
                  onPress={() => { void cargarMovimientos(); }}
                />
              </View>
              {errorMovimientos ? (
                <Text accessibilityRole="alert" style={styles.historialError}>{errorMovimientos}</Text>
              ) : null}
              {cargandoMovimientos && movimientos.length === 0 ? (
                <ActivityIndicator color={colors.primary} />
              ) : movimientos.length === 0 ? (
                <Text style={styles.historialVacio}>Todavía no tenés pagos registrados. Cuando abones una reserva, vas a ver el movimiento acá.</Text>
              ) : movimientos.slice(0, 12).map((movimiento, indice) => {
                const estado = presentarEstadoMovimiento(movimiento.estado);
                return (
                  <View key={movimiento.id} style={[styles.movimientoFila, indice === 0 && styles.movimientoPrimero]}>
                    <View style={styles.movimientoDatos}>
                      <Text style={styles.metodoTitulo} numberOfLines={1}>
                        {movimiento.origen || 'Origen'} → {movimiento.destino || 'Destino'}
                      </Text>
                      <Text style={styles.metodoDetalle}>
                        Asiento {movimiento.asiento_numero} · {movimiento.metodo}
                      </Text>
                      <Text style={styles.movimientoFecha}>{presentarFechaMovimiento(movimiento.fecha)}</Text>
                      {movimiento.pago_id ? (
                        <Text selectable style={styles.comprobanteId}>ID de pago: {movimiento.pago_id}</Text>
                      ) : null}
                      {movimiento.estado === 'pagado' ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Ver comprobante de pago ${movimiento.comprobante_id ?? movimiento.id}`}
                          disabled={Boolean(cargandoComprobanteId)}
                          onPress={() => { void abrirComprobante(movimiento.comprobante_id ?? movimiento.id); }}
                          style={styles.verComprobante}
                        >
                          {cargandoComprobanteId === (movimiento.comprobante_id ?? movimiento.id) ? (
                            <ActivityIndicator size="small" color={colors.primaryDark} />
                          ) : (
                            <Icono nombre="file-text" tamano={14} color={colors.primaryDark} />
                          )}
                          <Text style={styles.verComprobanteTexto}>Ver comprobante</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={styles.movimientoImporte}>
                      <Text style={styles.movimientoMonto}>
                        {formatearPrecio(movimiento.importe, movimiento.moneda_codigo, movimiento.moneda_decimales)}
                      </Text>
                      <Etiqueta texto={estado.texto} tono={estado.tono} />
                    </View>
                  </View>
                );
              })}
            </Tarjeta>
          ) : null}

          {finalidad === 'cobro' ? (
            <Tarjeta style={styles.conexionCard}>
              <View style={styles.conexionCabecera}>
                <View style={styles.icono}>
                  <Icono nombre="mercado-pago" tamano={22} color={colors.primary} />
                </View>
                <View style={styles.metodoDatos}>
                  <Text style={styles.metodoTitulo}>Cobros automáticos con Mercado Pago</Text>
                  <Text style={styles.metodoDetalle}>
                    Conectá la cuenta que recibirá los pagos. Ruta verifica cada operación y no guarda un saldo de usuario.
                  </Text>
                </View>
                {cargandoConexion
                  ? <ActivityIndicator color={colors.primary} />
                  : <Etiqueta
                      texto={conexionMercadoPago?.connected ? 'Conectada' : 'Sin vincular'}
                      tono={conexionMercadoPago?.connected ? 'ok' : 'neutro'}
                      icono={conexionMercadoPago?.connected ? 'check-circle' : 'link'}
                    />}
              </View>
              {conexionMercadoPago?.connected ? (
                <>
                  <Text style={styles.conexionDetalle}>
                    Cuenta receptora vinculada. Podés administrar esta conexión desde acá.
                  </Text>
                  <BotonAccion
                    label="Desconectar cuenta"
                    variante="peligro"
                    disabled={desconectandoMercadoPago || cargandoConexion}
                    cargando={desconectandoMercadoPago}
                    leadingIcon={<Icono nombre="link" tamano={15} color={colors.danger} />}
                    onPress={() => setConfirmarDesconexionVisible(true)}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.conexionDetalle}>
                    Los pasajeros podrán pagar el QR individual desde Mercado Pago u otra billetera compatible.
                  </Text>
                  <PrimaryButton
                    titulo="Conectar Mercado Pago"
                    onPress={() => { void conectarMercadoPago(); }}
                    cargando={conectandoMercadoPago}
                    deshabilitado={cargandoConexion || conectandoMercadoPago}
                  />
                </>
              )}
            </Tarjeta>
          ) : null}

          {cargando ? (
            <SkeletonMetodosPago cantidad={3} />
          ) : metodosVisibles.length === 0 && !agregando && !error
            && !(finalidad === 'cobro' && conexionMercadoPago?.connected) ? (
            <EstadoVacio
              icono="credit-card"
              titulo={finalidad === 'cobro' ? 'Todavía no configuraste cobros' : 'No tenés métodos de pago'}
              accionTitulo={finalidad === 'cobro' ? 'Agregar método de cobro' : 'Agregar método de pago'}
              onAccion={() => setAgregando(true)}
            />
          ) : (
            <>
            {metodosVisibles.length > 0 ? (
              <View style={styles.seccionEncabezado}>
                <Text accessibilityRole="header" style={styles.seccionTitulo}>Métodos guardados</Text>
              </View>
            ) : null}
            {metodosVisibles.map(m => (
              <Tarjeta key={m.id} style={styles.metodo}>
                <View style={styles.metodoFila}>
                  <View style={styles.icono}>
                    <Icono nombre={ICONOS[m.tipo]} tamano={20} color={colors.primary} />
                  </View>
                  <View style={styles.metodoDatos}>
                    <Text style={styles.metodoTitulo} numberOfLines={1} ellipsizeMode="tail">{titulo(m)}</Text>
                    <Text style={styles.metodoDetalle} numberOfLines={2} ellipsizeMode="tail">{m.titular}</Text>
                  </View>
                  {m.principal ? <Etiqueta texto="Principal" tono="ok" icono="check-circle" /> : null}
                </View>
                <View style={styles.separadorMetodo} />
                <View style={[styles.acciones, m.principal && styles.accionesSoloEliminar]}>
                  {!m.principal ? (
                    <BotonAccion
                      label="Usar como principal"
                      accessibilityLabel={`Usar ${titulo(m)} como método principal`}
                      accessibilityHint="Define este método como opción predeterminada."
                      variante="contorno"
                      leadingIcon={<Icono nombre="check-circle" tamano={15} color={colors.primary} />}
                      onPress={() => { void marcarPrincipal(m.id); }}
                      disabled={mutando || guardando || eliminando}
                      style={[styles.accionTocable, styles.accionPrincipal]}
                      labelStyle={styles.accion}
                    />
                  ) : null}
                  <BotonAccion
                    label="Eliminar"
                    accessibilityLabel={`Eliminar ${titulo(m)}`}
                    variante="peligro"
                    leadingIcon={<Icono nombre="trash-2" tamano={15} color={colors.danger} />}
                    onPress={() => confirmarEliminar(m)}
                    disabled={mutando || guardando || eliminando}
                    style={[styles.accionTocable, styles.accionEliminar]}
                    labelStyle={styles.eliminar}
                  />
                </View>
              </Tarjeta>
            ))}
            </>
          )}

          {!agregando && metodosVisibles.length > 0 ? (
            <Text accessibilityRole="header" style={styles.seccionAgregar}>Agregar otro método</Text>
          ) : null}

          {agregando ? (
            <Tarjeta style={styles.formulario}>
              <Text style={styles.formTitulo}>{finalidad === 'cobro' ? 'Nuevo método de cobro' : 'Nuevo método de pago'}</Text>
              <CampoSelector etiqueta="Tipo" opciones={finalidad === 'cobro' ? TIPOS_COBRO : TIPOS_PAGO} valor={tipo} onCambiar={cambiarTipoPago} />
              {tipo === 'tarjeta' ? (
                <CampoTexto
                  etiqueta="Número de tarjeta"
                  placeholder="0000 0000 0000 0000"
                  value={numero}
                  onChangeText={v => setNumero(formatearNumeroTarjeta(v))}
                  error={errores.numero}
                  keyboardType="number-pad"
                />
              ) : null}
              {tipo !== 'efectivo' ? (
                <CampoTexto
                  etiqueta={tipo === 'tarjeta' ? 'Titular' : tipo === 'transferencia' ? 'Alias, CBU o CVU' : finalidad === 'cobro' ? 'Link de cobro de Mercado Pago' : 'Alias o correo de Mercado Pago'}
                  placeholder={tipo === 'tarjeta' ? 'Como figura en la tarjeta' : tipo === 'transferencia' ? 'nombre.apellido o CBU/CVU' : finalidad === 'cobro' ? 'https://link.mercadopago.com.ar/tu-alias' : 'tu.alias.mp'}
                  value={titular}
                  onChangeText={setTitular}
                  error={errores.titular}
                  autoCapitalize={tipo === 'tarjeta' ? 'characters' : 'none'}
                />
              ) : null}
              {tipo === 'transferencia' && finalidad === 'cobro' ? (
                <Text style={styles.seguridad}>
                  Usá un alias de 6 a 20 caracteres o una CBU/CVU de 22 dígitos.
                  Este dato se mostrará a los pasajeros que no puedan escanear el QR.
                </Text>
              ) : tipo === 'tarjeta' ? (
                <Text style={styles.seguridad}>
                  🔒 Solo guardamos la marca y los últimos 4 dígitos. Nunca el
                  número completo ni el código de seguridad.
                </Text>
              ) : null}
              <PrimaryButton titulo="Guardar" onPress={guardar} cargando={guardando || mutando} deshabilitado={guardando || mutando || eliminando} />
              <BotonAccion label="Cancelar" onPress={reiniciar} disabled={guardando || mutando} variante="texto" style={styles.cancelar} labelStyle={styles.cancelarTexto} />
            </Tarjeta>
          ) : null}

          {!agregando && !cargando && (metodosVisibles.length > 0 || Boolean(error)) ? (
            <PrimaryButton
              titulo={finalidad === 'cobro' ? 'Agregar método de cobro' : 'Agregar método de pago'}
              onPress={() => setAgregando(true)}
              deshabilitado={mutando || eliminando}
              secundario
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        visible={comprobante !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setComprobante(null)}
      >
        <View style={styles.comprobanteOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar comprobante"
            style={StyleSheet.absoluteFill}
            onPress={() => setComprobante(null)}
          />
          {comprobante ? (
            <View style={styles.comprobantePanel}>
              <View style={styles.comprobanteCabecera}>
                <View style={styles.comprobanteMarca}>
                  <Icono nombre={comprobante.confirmado_por_proveedor ? 'mercado-pago' : 'file-text'} tamano={24} color={colors.primaryDark} />
                </View>
                <View style={styles.comprobanteTitulos}>
                  <Text style={styles.comprobanteSobrelinea}>RUTA COMPARTIDA</Text>
                  <Text style={styles.comprobanteTitulo}>Comprobante de pago</Text>
                  <Text style={styles.comprobanteEstado}>
                    {comprobante.estado === 'reintegrado' ? 'Pago reintegrado' : comprobante.estado === 'pagado' ? 'Pago confirmado' : 'Pago pendiente'}
                  </Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={() => setComprobante(null)} style={styles.comprobanteCerrar}>
                  <Icono nombre="x" tamano={19} color={colors.textMuted} />
                </Pressable>
              </View>

              <View style={styles.comprobanteImporteBloque}>
                <Text style={styles.comprobanteEtiqueta}>IMPORTE</Text>
                <Text style={styles.comprobanteImporte}>
                  {formatearPrecio(comprobante.importe, comprobante.moneda_codigo, comprobante.moneda_decimales)}
                </Text>
              </View>

              <View style={styles.comprobanteDatos}>
                <View style={styles.comprobanteDato}>
                  <Text style={styles.comprobanteDatoEtiqueta}>RECORRIDO</Text>
                  <Text style={styles.comprobanteDatoValor}>{comprobante.origen} → {comprobante.destino}</Text>
                </View>
                <View style={styles.comprobanteDato}>
                  <Text style={styles.comprobanteDatoEtiqueta}>ASIENTO</Text>
                  <Text style={styles.comprobanteDatoValor}>{comprobante.asiento_numero}</Text>
                </View>
                <View style={styles.comprobanteDato}>
                  <Text style={styles.comprobanteDatoEtiqueta}>MEDIO DE PAGO</Text>
                  <Text style={styles.comprobanteDatoValor}>{comprobante.metodo}</Text>
                </View>
                <View style={styles.comprobanteDato}>
                  <Text style={styles.comprobanteDatoEtiqueta}>FECHA DE CONFIRMACIÓN</Text>
                  <Text style={styles.comprobanteDatoValor}>{presentarFechaMovimiento(comprobante.fecha_confirmacion)}</Text>
                </View>
              </View>

              <View style={styles.comprobanteIdBloque}>
                <Text style={styles.comprobanteDatoEtiqueta}>ID ÚNICO DE PAGO (ORDEN QR)</Text>
                <Text selectable style={styles.comprobanteIdGrande}>{comprobante.pago_id ?? 'No aplica · confirmación manual'}</Text>
                <Text style={styles.comprobanteIdAyuda}>
                  {comprobante.pago_id
                    ? 'Identifica la orden individual guardada en Ruta Compartida y permite consultar su acreditación.'
                    : 'Este cobro se registró manualmente y no tiene una orden QR de Mercado Pago asociada.'}
                </Text>
              </View>

              <View style={styles.comprobanteIdBloque}>
                <Text style={styles.comprobanteDatoEtiqueta}>ID ÚNICO DE COMPROBANTE</Text>
                <Text selectable style={styles.comprobanteIdGrande}>{comprobante.comprobante_id}</Text>
                <Text style={styles.comprobanteIdAyuda}>Este ID identifica un registro persistido en el backend de Ruta Compartida.</Text>
              </View>

              <View style={[styles.comprobanteVerificacion, comprobante.confirmado_por_proveedor ? styles.comprobanteVerificado : styles.comprobanteManual]}>
                <Icono nombre={comprobante.confirmado_por_proveedor ? 'check-circle' : 'info'} tamano={17} color={comprobante.confirmado_por_proveedor ? colors.success : colors.primaryDark} />
                <View style={styles.comprobanteVerificacionTexto}>
                  <Text style={styles.comprobanteVerificacionTitulo}>
                    {comprobante.confirmado_por_proveedor ? 'Acreditación verificada por Mercado Pago' : 'Confirmación manual'}
                  </Text>
                  <Text style={styles.comprobanteVerificacionDetalle}>
                    {comprobante.confirmado_por_proveedor
                      ? 'El backend contrastó la orden con el estado informado por Mercado Pago.'
                      : 'Este registro refleja la confirmación de cobro realizada por el conductor; no acredita por sí solo un movimiento bancario.'}
                  </Text>
                </View>
              </View>

              {comprobante.pago_id ? (
                <>
                  <BotonAccion
                    label={verificandoPago ? 'Consultando orden…' : 'Verificar pago en el servidor'}
                    variante="secundario"
                    cargando={verificandoPago}
                    disabled={verificandoPago}
                    leadingIcon={<Icono nombre="check-circle" tamano={16} color={colors.primaryDark} />}
                    onPress={() => { void verificarPagoEnServidor(); }}
                    style={styles.comprobanteBotonCerrar}
                  />
                  {resultadoVerificacionPago ? (
                    <Text style={styles.comprobanteIdAyuda} accessibilityLiveRegion="polite">
                      Estado devuelto por el backend: {presentarEstadoMovimiento(resultadoVerificacionPago).texto}.
                    </Text>
                  ) : null}
                  {errorVerificacionPago ? (
                    <Text style={styles.historialError} accessibilityRole="alert">{errorVerificacionPago}</Text>
                  ) : null}
                </>
              ) : null}

              <BotonAccion
                label="Cerrar comprobante"
                variante="secundario"
                onPress={() => setComprobante(null)}
                style={styles.comprobanteBotonCerrar}
              />
            </View>
          ) : null}
        </View>
      </Modal>
      <DialogoAplicacion
        visible={confirmarDesconexionVisible}
        titulo="¿Desconectar Mercado Pago?"
        mensaje="Los próximos cobros automáticos dejarán de usar esta cuenta. Podés volver a vincularla cuando lo necesites."
        tipo="advertencia"
        textoConfirmar="Desconectar"
        textoCancelar="Conservar conexión"
        cargando={desconectandoMercadoPago}
        onConfirmar={() => {
          setConfirmarDesconexionVisible(false);
          void desconectarMercadoPago();
        }}
        onCancelar={() => {
          if (!desconectandoMercadoPago) setConfirmarDesconexionVisible(false);
        }}
      />
      <DialogoAplicacion
        visible={metodoPendienteEliminar !== null}
        titulo="¿Eliminar este método?"
        mensaje={metodoPendienteEliminar ? `Se va a eliminar ${titulo(metodoPendienteEliminar)} de tus métodos guardados. Esta acción no se puede deshacer.` : ''}
        tipo="peligro"
        textoConfirmar="Eliminar método"
        textoCancelar="Conservar"
        cargando={eliminando}
        onConfirmar={() => { void ejecutarEliminar(); }}
        onCancelar={() => { if (!eliminando) setMetodoPendienteEliminar(null); }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { paddingBottom: spacing.xl },
  seccionEncabezado: { marginTop: spacing.sm, marginBottom: spacing.md, gap: 2 },
  seccionTitulo: { color: colors.ink, fontSize: fontSize.md, lineHeight: 21, fontWeight: '800' },
  seccionDetalle: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 17 },
  seccionAgregar: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '800', marginTop: spacing.xs, marginBottom: spacing.sm },
  metodo: { marginBottom: spacing.md, padding: spacing.md },
  conexionCard: { marginBottom: spacing.md, padding: spacing.md, gap: spacing.sm },
  conexionCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  conexionDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  historialCard: { marginBottom: spacing.md, padding: spacing.md, gap: spacing.sm },
  historialCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historialVacio: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  historialError: { color: colors.danger, fontSize: fontSize.xs, lineHeight: 18 },
  movimientoFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  movimientoPrimero: { borderTopWidth: 0, paddingTop: 0 },
  movimientoDatos: { flex: 1, minWidth: 0, gap: 3 },
  movimientoFecha: { color: colors.textMuted, fontSize: fontSize.xs },
  comprobanteId: { color: colors.primaryDark, fontSize: 11, lineHeight: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  verComprobante: { minHeight: 30, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.primarySoft },
  verComprobanteTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  comprobanteOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 20, backgroundColor: 'rgba(15,27,61,0.48)' },
  comprobantePanel: { width: '100%', maxWidth: 500, padding: 19, borderRadius: 22, backgroundColor: colors.sheetBackground, gap: 13 },
  comprobanteCabecera: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  comprobanteMarca: { width: 48, height: 48, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  comprobanteTitulos: { flex: 1, minWidth: 0, gap: 2 },
  comprobanteSobrelinea: { color: colors.textMuted, fontSize: 11, letterSpacing: 1.4, fontWeight: '900' },
  comprobanteTitulo: { color: colors.ink, fontSize: 18, lineHeight: 23, fontWeight: '900' },
  comprobanteEstado: { color: colors.success, fontSize: 11, fontWeight: '800' },
  comprobanteCerrar: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  comprobanteImporteBloque: { paddingVertical: 16, alignItems: 'center', borderRadius: 16, backgroundColor: colors.primarySoft },
  comprobanteEtiqueta: { color: colors.primaryDark, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  comprobanteImporte: { color: colors.ink, fontSize: 30, lineHeight: 38, fontWeight: '900', marginTop: 3 },
  comprobanteDatos: { gap: 10 },
  comprobanteDato: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  comprobanteDatoEtiqueta: { color: colors.textMuted, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },
  comprobanteDatoValor: { flex: 1, color: colors.ink, fontSize: 12, lineHeight: 17, fontWeight: '700', textAlign: 'right' },
  comprobanteIdBloque: { gap: 6, padding: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primarySoftBorder, borderRadius: 13, backgroundColor: colors.background },
  comprobanteIdGrande: { color: colors.primaryDark, fontSize: 12, lineHeight: 18, fontWeight: '900', letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  comprobanteIdAyuda: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  comprobanteVerificacion: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 11, borderRadius: 12 },
  comprobanteVerificado: { backgroundColor: colors.successBg },
  comprobanteManual: { backgroundColor: colors.primarySoft },
  comprobanteVerificacionTexto: { flex: 1, gap: 3 },
  comprobanteVerificacionTitulo: { color: colors.ink, fontSize: 11, fontWeight: '900' },
  comprobanteVerificacionDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  comprobanteBotonCerrar: { minHeight: 44 },
  movimientoImporte: { alignItems: 'flex-end', gap: 5 },
  movimientoMonto: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '800' },
  metodoFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 0 },
  metodoDatos: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 2 },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  metodoTitulo: { fontSize: fontSize.sm, lineHeight: 19, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  metodoDetalle: { fontSize: 12, lineHeight: 17, color: colors.textMuted, flexShrink: 1 },
  separadorMetodo: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginTop: spacing.md, marginBottom: spacing.sm },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  accionesSoloEliminar: { justifyContent: 'flex-end' },
  accionTocable: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: 10 },
  accionPrincipal: { flex: 1, minWidth: 0 },
  accionEliminar: { minWidth: 104, flexShrink: 0 },
  accion: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  eliminar: { color: colors.danger, fontWeight: '700', fontSize: 12 },
  formulario: { marginBottom: spacing.md },
  formTitulo: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginBottom: spacing.md },
  seguridad: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20, marginBottom: spacing.md },
  cancelar: { alignSelf: 'center', marginTop: spacing.md },
  cancelarTexto: { color: colors.textMuted, fontWeight: '600' },
});
