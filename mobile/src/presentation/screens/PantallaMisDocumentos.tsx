// Archivo: mobile/src/presentation/screens/PantallaMisDocumentos.tsx
/** Consulta y administra la documentación personal de la cuenta. */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import type { EstadoLicenciaDto } from '../../data/datasources/ViajesApi';
import { ScreenContainer } from '../components/ScreenContainer';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { ErrorBanner } from '../components/errors/BannerError';
import { EncabezadoDocumentos } from '../components/documentos/EncabezadoDocumentos';
import {
  CeldaDatoDocumento,
  TarjetaDocumento,
  ZonaCargaDocumento,
  type TonoDocumento,
} from '../components/documentos/TarjetaDocumento';
import { tokensDocumentos as tokens } from '../../core/theme/tokensDocumentos';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { licenciaVigente } from '../utils/ReglasAltaConductor';

interface Props {
  onVolver: () => void;
}

type EstadoVisualLicencia =
  | 'aprobada'
  | 'revision'
  | 'rechazada'
  | 'vencida'
  | 'falta';

interface PresentacionLicencia {
  estado: EstadoVisualLicencia;
  etiqueta: string;
  tono: TonoDocumento;
  subtitulo: string;
  descripcion: string;
  icono: 'check-circle' | 'clock' | 'alert-circle';
}

function presentarFecha(valor?: string | null): string | null {
  if (!valor) return null;

  const fecha = new Date(`${valor.slice(0, 10)}T12:00:00`);

  return Number.isNaN(fecha.getTime())
    ? null
    : fecha.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
}

function obtenerPresentacionLicencia(
  licencia: EstadoLicenciaDto | null,
): PresentacionLicencia {
  if (!licencia) {
    return {
      estado: 'falta',
      etiqueta: 'FALTA',
      tono: 'warning',
      subtitulo: 'Necesaria para ser conductor',
      descripcion: 'Subí una foto clara de tu licencia vigente. Tiene que verse completa y sin reflejos.',
      icono: 'alert-circle',
    };
  }

  if (licencia.estado === 'pendiente') {
    const vencimiento = presentarFecha(licencia.vencimiento);

    return {
      estado: 'revision',
      etiqueta: 'EN REVISIÓN',
      tono: 'warning',
      subtitulo: vencimiento ? `En revisión · Vence ${vencimiento}` : 'En revisión',
      descripcion: 'Recibimos tu licencia. Está pendiente de revisión humana. Te avisaremos cuando haya una decisión.',
      icono: 'clock',
    };
  }

  if (licencia.estado === 'rechazada') {
    return {
      estado: 'rechazada',
      etiqueta: 'RECHAZADA',
      tono: 'danger',
      subtitulo: 'Necesita corrección',
      descripcion: 'No pudimos aprobar la licencia. Revisá el motivo y volvé a subir una imagen correcta.',
      icono: 'alert-circle',
    };
  }

  if (licencia.estado === 'vencida' || !licenciaVigente(licencia)) {
    const vencimiento = presentarFecha(licencia.vencimiento);

    return {
      estado: 'vencida',
      etiqueta: 'VENCIDA',
      tono: 'warning',
      subtitulo: vencimiento ? `Venció ${vencimiento}` : 'Licencia vencida',
      descripcion: 'La licencia no está vigente. Cargá una versión renovada para continuar.',
      icono: 'alert-circle',
    };
  }

  const vencimiento = presentarFecha(licencia.vencimiento);

  return {
    estado: 'aprobada',
    etiqueta: 'APROBADA',
    tono: 'success',
    subtitulo: vencimiento ? `Vence ${vencimiento}` : 'Licencia vigente',
    descripcion: 'Documentación aprobada. La habilitación como conductor se gestiona aparte.',
    icono: 'check-circle',
  };
}

function presentarResultadoEnvio(licencia: EstadoLicenciaDto | null): {
  titulo: string;
  descripcion: string;
  tono: TonoDocumento;
  icono: 'check-circle' | 'clock' | 'alert-circle';
} {
  const estado = obtenerPresentacionLicencia(licencia);

  if (estado.estado === 'revision') {
    return {
      titulo: 'Documento enviado',
      descripcion: 'Tu licencia quedó pendiente de revisión humana. Te avisaremos cuando se complete.',
      tono: 'warning',
      icono: 'clock',
    };
  }

  if (estado.estado === 'aprobada') {
    return {
      titulo: 'Licencia aprobada',
      descripcion: 'La revisión aprobó tu licencia. Ya podés consultar la habilitación del rol Conductor por separado.',
      tono: 'success',
      icono: 'check-circle',
    };
  }

  return {
    titulo: estado.etiqueta === 'RECHAZADA'
      ? 'La licencia necesita corrección'
      : 'No se pudo aprobar la licencia',
    descripcion: licencia?.motivo || estado.descripcion,
    tono: estado.tono,
    icono: 'alert-circle',
  };
}

/** Centraliza los documentos personales en tarjetas expandibles. */
export function MisDocumentosScreen({ onVolver }: Props) {
  const servicios = useServiciosRoles();
  const { alertar, preguntar, renderDialogo, renderToast } = useDialogosAplicacion();
  const alta = useAltaConductor({ servicios, alertar });

  const {
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
    licencia,
    panelAlta,
    pasoAlta,
    errorAlta,
    imagenLicencia,
    consentimientoAnalisisIA,
    setConsentimientoAnalisisIA,
    validandoLicencia,
    preparar,
    elegirLicenciaConducir,
    continuarLicencia,
    cancelarAlta,
    validarLicenciaDeshabilitado,
  } = alta;

  const [licenciaAbierta, setLicenciaAbierta] = useState(false);
  const [dniAbierto, setDniAbierto] = useState(false);

  const presentacion = obtenerPresentacionLicencia(licencia);
  const mostrarCarga = panelAlta || (!licencia && !errorCarga);
  const mostrarResultado = pasoAlta === 2;
  const resultado = presentarResultadoEnvio(licencia);

  const reemplazarLicencia = async () => {
    const confirmado = await preguntar(
      'Reemplazar licencia de conducir',
      'Al enviar una nueva imagen se reinicia la revisión anterior. Si tu rol Conductor estaba habilitado, quedará suspendido hasta que la nueva licencia sea aprobada.',
      'Continuar',
    );

    if (confirmado) preparar();
  };

  const textoBotonReemplazo = presentacion.estado === 'rechazada'
    ? 'Volver a subir'
    : 'Reemplazar licencia';

  const cargarDocumento = () => {
    void elegirLicenciaConducir();
  };

  return (
    <ScreenContainer
      fondo={tokens.color.fondo}
      sinPadding
      edges={['top', 'right', 'bottom', 'left']}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.contenidoPagina}
      >
        <EncabezadoDocumentos
          titulo="Mis documentos"
          subtitulo="Consultá y actualizá los documentos de tu cuenta."
          onVolver={onVolver}
        />

        {errorCarga ? (
          <ErrorBanner
            mensaje={errorCarga}
            accionTitulo="Reintentar"
            onAccion={() => { void recargar(); }}
          />
        ) : null}

        {cargando && !cargaInicialFinalizada ? (
          <ActivityIndicator
            color={tokens.color.acento}
            size="small"
            style={styles.cargando}
          />
        ) : null}

        {cargaInicialFinalizada ? (
          <>
            <TarjetaDocumento
              titulo="Licencia de conducir"
              subtitulo={errorCarga && !licencia
                ? 'No pudimos consultar el documento'
                : presentacion.subtitulo}
              estado={errorCarga && !licencia ? 'SIN DATOS' : presentacion.etiqueta}
              tono={errorCarga && !licencia ? 'neutral' : presentacion.tono}
              icono="file-text"
              abierto={licenciaAbierta}
              onToggle={() => setLicenciaAbierta(actual => !actual)}
            >
              {errorCarga && !licencia ? (
                <Text style={styles.descripcion}>
                  No pudimos consultar el estado de tu licencia. Reintentá la consulta antes de presentar o reemplazar un documento.
                </Text>
              ) : mostrarResultado ? (
                <View style={styles.resultado}>
                  <View style={[
                    styles.resultadoIcono,
                    { backgroundColor: colorFondoTono(resultado.tono) },
                  ]}>
                    <Icono
                      nombre={resultado.icono}
                      tamano={21}
                      color={colorTextoTono(resultado.tono)}
                    />
                  </View>

                  <View style={styles.resultadoTextos}>
                    <Text style={styles.resultadoTitulo}>
                      {resultado.titulo}
                    </Text>
                    <Text style={styles.descripcion}>
                      {resultado.descripcion}
                    </Text>
                  </View>

                  <BotonAccion
                    label="Cerrar"
                    variante="secundario"
                    anchoCompleto
                    onPress={cancelarAlta}
                    style={styles.botonSecundario}
                    labelStyle={styles.botonSecundarioTexto}
                  />
                </View>
              ) : mostrarCarga ? (
                <View style={styles.formularioCarga}>
                  <Text style={styles.descripcion}>
                    Subí una foto clara de tu licencia vigente. Tiene que verse completa y sin reflejos.
                  </Text>

                  <View style={styles.zonasCarga}>
                    <ZonaCargaDocumento
                      etiqueta="Frente"
                      imagen={imagenLicencia}
                      onPress={cargarDocumento}
                      ayuda="Seleccionar imagen"
                    />

                    <ZonaCargaDocumento
                      etiqueta="Dorso"
                      deshabilitada
                      ayuda="No disponible"
                    />
                  </View>

                  <Text style={styles.notaDorso}>
                    Por ahora el servicio admite una sola imagen. El envío y almacenamiento del frente y dorso todavía requieren ampliar la integración.
                  </Text>

                  {imagenLicencia ? (
                    <View style={styles.imagenSeleccionada}>
                      <Icono
                        nombre="check-circle"
                        tamano={16}
                        color={tokens.color.exito}
                      />
                      <Text style={styles.imagenSeleccionadaTexto}>
                        Imagen lista para enviar
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.consentimiento}>
                    <View style={styles.consentimientoTextos}>
                      <Text style={styles.consentimientoTitulo}>
                        Análisis de la licencia
                      </Text>
                      <Text style={styles.consentimientoDescripcion}>
                        La imagen se envía a OpenAI para extraer los datos visibles y se conserva en almacenamiento privado. El análisis no certifica la autenticidad del documento.
                      </Text>
                      <Text style={styles.consentimientoAceptar}>
                        Acepto el envío de mi licencia a OpenAI para este análisis.
                      </Text>
                    </View>

                    <Switch
                      value={consentimientoAnalisisIA}
                      onValueChange={setConsentimientoAnalisisIA}
                      trackColor={{
                        false: '#C4C7D4',
                        true: tokens.color.acento,
                      }}
                      thumbColor="#FFFFFF"
                      accessibilityRole="switch"
                      accessibilityLabel="Acepto enviar mi licencia a OpenAI para analizar los datos visibles"
                      accessibilityState={{
                        checked: consentimientoAnalisisIA,
                      }}
                    />
                  </View>

                  {errorAlta ? (
                    <View style={styles.errorAlta} accessibilityRole="alert">
                      <Icono
                        nombre="alert-circle"
                        tamano={17}
                        color={tokens.color.peligro}
                      />
                      <Text style={styles.errorAltaTexto}>
                        {errorAlta}
                      </Text>
                    </View>
                  ) : null}

                  <BotonAccion
                    label={validandoLicencia ? 'Enviando…' : 'Enviar para revisión'}
                    variante="principal"
                    anchoCompleto
                    cargando={validandoLicencia}
                    disabled={validarLicenciaDeshabilitado}
                    onPress={continuarLicencia}
                    style={styles.botonPrincipal}
                    labelStyle={styles.botonPrincipalTexto}
                  />

                  <Text style={styles.ayudaRevision}>
                    Te avisamos cuando finalice la revisión.
                  </Text>

                  {panelAlta ? (
                    <BotonAccion
                      label="Cancelar"
                      variante="texto"
                      anchoCompleto
                      disabled={validandoLicencia}
                      onPress={cancelarAlta}
                      style={styles.botonCancelar}
                      labelStyle={styles.botonCancelarTexto}
                    />
                  ) : null}
                </View>
              ) : (
                <View style={styles.detalleLicencia}>
                  <Text style={styles.descripcion}>
                    {presentacion.descripcion}
                  </Text>

                  {licencia ? (
                    <>
                      <View style={styles.grillaDatos}>
                        <CeldaDatoDocumento
                          etiqueta="Titular"
                          valor={licencia.nombre_completo || 'No reconocido'}
                        />

                        <CeldaDatoDocumento
                          etiqueta="Vencimiento"
                          valor={presentarFecha(licencia.vencimiento) || 'No informado'}
                        />

                        {presentacion.estado === 'aprobada' ? (
                          <CeldaDatoDocumento
                            etiqueta="Última validación"
                            valor={presentarFecha(licencia.validada_en) || 'No informada'}
                            anchoCompleto
                          />
                        ) : null}
                      </View>

                      {presentacion.estado === 'rechazada' && licencia.motivo ? (
                        <View style={styles.motivo}>
                          <Text style={styles.motivoTitulo}>
                            Motivo de revisión
                          </Text>
                          <Text style={styles.motivoTexto}>
                            {licencia.motivo}
                          </Text>
                        </View>
                      ) : null}

                      {presentacion.estado === 'revision' ? (
                        <View style={styles.notaRevision}>
                          <Icono
                            nombre="clock"
                            tamano={16}
                            color={tokens.color.pendiente}
                          />
                          <Text style={styles.notaRevisionTexto}>
                            No necesitás volver a enviarla mientras esté en revisión.
                          </Text>
                        </View>
                      ) : null}
                    </>
                  ) : null}

                  {presentacion.estado === 'aprobada'
                    || presentacion.estado === 'rechazada'
                    || presentacion.estado === 'vencida' ? (
                      <BotonAccion
                        label={textoBotonReemplazo}
                        variante="secundario"
                        anchoCompleto
                        onPress={() => {
                          if (presentacion.estado === 'aprobada') {
                            void reemplazarLicencia();
                          } else {
                            preparar();
                          }
                        }}
                        style={styles.botonSecundario}
                        labelStyle={styles.botonSecundarioTexto}
                      />
                    ) : null}
                </View>
              )}
            </TarjetaDocumento>

            <TarjetaDocumento
              titulo="DNI"
              subtitulo="Obligatorio para habilitar Conductor"
              estado="PENDIENTE"
              tono="warning"
              icono="credit-card"
              abierto={dniAbierto}
              onToggle={() => setDniAbierto(actual => !actual)}
              >
              <Text style={styles.descripcion}>
                La presentación del DNI es obligatoria para completar la habilitación. La carga y validación de este documento se integrarán en el siguiente paso del proceso.
              </Text>
            </TarjetaDocumento>
          </>
        ) : null}
      </ScrollView>

      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

function colorFondoTono(tono: TonoDocumento): string {
  switch (tono) {
    case 'success': return tokens.color.exitoFondo;
    case 'warning': return tokens.color.pendienteFondo;
    case 'danger': return tokens.color.peligroFondo;
    default: return tokens.color.neutroFondo;
  }
}

function colorTextoTono(tono: TonoDocumento): string {
  switch (tono) {
    case 'success': return tokens.color.exito;
    case 'warning': return tokens.color.pendiente;
    case 'danger': return tokens.color.peligro;
    default: return tokens.color.neutro;
  }
}

const styles = StyleSheet.create({
  contenidoPagina: {
    flexGrow: 1,
    paddingHorizontal: tokens.espacio.pagina,
    paddingTop: tokens.espacio.pagina,
    paddingBottom: tokens.espacio.lg,
    gap: tokens.espacio.bloque,
  },
  cargando: {
    marginVertical: tokens.espacio.lg,
  },
  descripcion: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.cuerpo,
    lineHeight: 20,
  },
  detalleLicencia: {
    gap: tokens.espacio.bloque,
  },
  grillaDatos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.espacio.sm,
  },
  motivo: {
    padding: tokens.espacio.md,
    borderRadius: tokens.radio.celda,
    backgroundColor: tokens.color.peligroFondo,
    gap: tokens.espacio.xs,
  },
  motivoTitulo: {
    color: tokens.color.peligro,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 18,
    fontWeight: '800',
  },
  motivoTexto: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 19,
  },
  notaRevision: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.espacio.sm,
    padding: tokens.espacio.md,
    borderRadius: tokens.radio.celda,
    backgroundColor: tokens.color.pendienteFondo,
  },
  notaRevisionTexto: {
    flex: 1,
    color: tokens.color.pendiente,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
  },
  formularioCarga: {
    gap: tokens.espacio.bloque,
  },
  zonasCarga: {
    flexDirection: 'row',
    gap: tokens.espacio.sm,
  },
  notaDorso: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
  },
  imagenSeleccionada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.espacio.sm,
  },
  imagenSeleccionadaTexto: {
    color: tokens.color.exito,
    fontSize: tokens.fuente.secundaria,
    fontWeight: '700',
  },
  consentimiento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.espacio.md,
    padding: tokens.espacio.md,
    borderRadius: tokens.radio.celda,
    backgroundColor: tokens.color.fondo,
  },
  consentimientoTextos: {
    flex: 1,
    minWidth: 0,
    gap: tokens.espacio.xs,
  },
  consentimientoTitulo: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.fila,
    fontWeight: '800',
  },
  consentimientoDescripcion: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
  },
  consentimientoAceptar: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
    fontWeight: '700',
  },
  errorAlta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.espacio.sm,
    padding: tokens.espacio.md,
    backgroundColor: tokens.color.peligroFondo,
    borderRadius: tokens.radio.celda,
  },
  errorAltaTexto: {
    flex: 1,
    color: tokens.color.peligro,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
  },
  botonPrincipal: {
    minHeight: 52,
    height: 52,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.acento,
  },
  botonPrincipalTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  botonSecundario: {
    minHeight: 48,
    height: 48,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.botonSecundario,
  },
  botonSecundarioTexto: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.fila,
    lineHeight: 20,
    fontWeight: '700',
  },
  botonCancelar: {
    minHeight: 44,
    height: 44,
    backgroundColor: 'transparent',
  },
  botonCancelarTexto: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.fila,
    fontWeight: '700',
  },
  ayudaRevision: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
    textAlign: 'center',
  },
  resultado: {
    gap: tokens.espacio.md,
  },
  resultadoIcono: {
    width: 42,
    height: 42,
    borderRadius: tokens.radio.celda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultadoTextos: {
    gap: tokens.espacio.xs,
  },
  resultadoTitulo: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.tarjeta,
    lineHeight: 21,
    fontWeight: '800',
  },
});