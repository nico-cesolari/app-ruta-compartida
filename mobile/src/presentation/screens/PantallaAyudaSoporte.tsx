// Archivo: mobile/src/presentation/screens/PantallaAyudaSoporte.tsx
/** Presenta el centro de ayuda y permite enviar consultas al equipo de soporte. */
import React, { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { EstadoVacio } from '../components/EstadoVacio';
import { SkeletonViajesSeleccion } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { Tarjeta } from '../components/Tarjeta';
import { TerminosModal } from '../components/auth/TerminosModal';
import { FilaAccionAyuda } from '../components/FilaAccionAyuda';
import { useAuth } from '../context/AuthContext';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useServiciosAyudaSoporte } from '../hooks/useServiciosAyudaSoporte';
import {
  MOTIVOS,
  PREGUNTAS,
  fechaLegible,
} from '../../modules/soporte';
import type {
  MotivoSoporte,
  VistaAyuda,
} from '../../modules/soporte';
import { useReporteAyudaSoporte } from '../../modules/soporte';
import { styles } from '../styles/PantallaAyudaSoporte.styles';

interface Props {
  onVolver: () => void;
}

export function AyudaSoporteScreen({ onVolver }: Props) {
  const servicios = useServiciosAyudaSoporte();
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const { usuario } = useAuth();
  const [vista, setVista] = useState<VistaAyuda>('inicio');
  const [preguntaAbierta, setPreguntaAbierta] = useState<string | null>(null);
  const [documentoLegal, setDocumentoLegal] = useState<'terminos' | 'privacidad' | null>(null);
  const reporte = useReporteAyudaSoporte({ usuario, vista, servicios });
  const {
    motivo,
    detalle,
    viajes,
    viajeSeleccionado,
    viajeActual,
    cargandoViajes,
    errorViajes,
    enviandoSolicitud,
    ticketEnviado,
    errorSolicitud,
    cargarViajes,
    contactar,
    prepararReporte,
    prepararContacto,
    seleccionarMotivo,
    cambiarDetalle,
    seleccionarViaje,
  } = reporte;

  const abrirReporte = () => {
    prepararReporte();
    setVista('reporte');
  };

  const abrirCorreo = (motivoInicial?: MotivoSoporte) => {
    prepararContacto(motivoInicial);
    setVista('contacto');
  };

  const abrirEmergencia = async () => {
    try {
      await Linking.openURL('tel:911');
    } catch {
      alertar('Llamada no disponible', 'Si estás en peligro inmediato, llamá al 911 desde el teléfono.');
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
        <Encabezado
          titulo={vista === 'inicio' ? 'Ayuda y soporte' : vista === 'contacto' ? 'Contactar a soporte' : vista === 'reporte' ? 'Reportar un viaje' : 'Términos, privacidad y seguridad'}
          subtitulo={vista === 'inicio'
            ? 'Estamos para ayudarte con tus viajes y tu cuenta.'
            : vista === 'contacto'
              ? 'Escribinos y contanos cómo podemos ayudarte.'
              : vista === 'reporte'
                ? 'Compartinos los detalles para revisar lo ocurrido.'
                : 'Consultá las condiciones de uso, privacidad y seguridad.'}
          onVolver={vista === 'inicio' ? onVolver : () => setVista('inicio')}
        />

        {vista === 'inicio' ? (
          <>
            <Tarjeta style={styles.tarjetaPrincipal}>
              <View style={styles.iconoPrincipal}>
                <Icono nombre="help-circle" tamano={24} color={colors.primaryDark} />
              </View>
              <Text style={styles.tituloTarjeta}>¿En qué te ayudamos?</Text>
              <Text style={[styles.textoSecundario, { marginHorizontal: 16 }]}>Elegí una opción para encontrar una respuesta o preparar un reporte con los datos del viaje.</Text>
              <FilaAccionAyuda icono="book-open" titulo="Centro de ayuda" descripcion="Preguntas frecuentes por tema" onPress={() => setPreguntaAbierta(preguntaAbierta ? null : 'lista')} />
              {preguntaAbierta === 'lista' ? (
                <View style={styles.listaPreguntas}>
                  {PREGUNTAS.map(pregunta => (
                    <View key={pregunta.id} style={styles.pregunta}>
                      <Text style={styles.temaPregunta}>{pregunta.tema.toUpperCase()}</Text>
                      <Pressable accessibilityRole="button" accessibilityLabel={pregunta.pregunta} accessibilityState={{ expanded: preguntaAbierta === pregunta.id }} onPress={() => setPreguntaAbierta(actual => actual === pregunta.id ? 'lista' : pregunta.id)} style={styles.preguntaTituloFila}>
                        <Text style={styles.preguntaTitulo}>{pregunta.pregunta}</Text>
                        <Icono nombre={preguntaAbierta === pregunta.id ? 'minus' : 'plus'} tamano={17} color={colors.textMuted} />
                      </Pressable>
                      {preguntaAbierta === pregunta.id ? <Text style={styles.preguntaRespuesta}>{pregunta.respuesta}</Text> : null}
                    </View>
                  ))}
                </View>
              ) : null}
              <FilaAccionAyuda icono="mail" titulo="Contactar a soporte" descripcion="Enviá una solicitud que queda registrada" onPress={() => abrirCorreo()} />
              <FilaAccionAyuda icono="flag" titulo="Reportar un problema con un viaje" descripcion="Elegí un recorrido de tus viajes recientes" urgente onPress={abrirReporte} />
              <FilaAccionAyuda icono="file-text" titulo="Términos, privacidad y seguridad" descripcion="Consultá la información legal" ultima onPress={() => setVista('legales')} />
            </Tarjeta>

            <View style={styles.emergencia}>
              <View style={styles.emergenciaIcono}>
                <Icono nombre="shield" tamano={20} color={colors.danger} />
              </View>
              <View style={styles.emergenciaTextos}>
                <Text style={styles.emergenciaTitulo}>¿Estás en peligro inmediato?</Text>
                <Text style={styles.emergenciaDetalle}>La asistencia de la app no reemplaza a los servicios de emergencia.</Text>
                <BotonAccion label="Llamar al 911" accessibilityLabel="Llamar al servicio de emergencias 911" onPress={abrirEmergencia} variante="peligro" trailingIcon={<Icono nombre="phone-call" tamano={16} color={colors.danger} />} style={styles.botonEmergencia} labelStyle={styles.botonEmergenciaTexto} />
              </View>
            </View>
          </>
        ) : null}

        {vista === 'contacto' ? (
          <>
            <Text style={styles.seccion}>¿Sobre qué necesitás ayuda?</Text>
            <View style={styles.motivos}>
              {MOTIVOS.map(item => (
                <Pressable
                  key={item.etiqueta}
                  accessibilityRole="radio"
                  accessibilityLabel={`Motivo de contacto: ${item.etiqueta}`}
                  accessibilityState={{ selected: motivo === item.etiqueta }}
                  onPress={() => {
                    seleccionarMotivo(item.etiqueta);
                  }}
                  style={[styles.chipMotivo, motivo === item.etiqueta && styles.chipMotivoActivo]}
                >
                  <Icono nombre={item.icono} tamano={15} color={motivo === item.etiqueta ? colors.onPrimary : colors.textMuted} />
                  <Text style={[styles.chipMotivoTexto, motivo === item.etiqueta && styles.chipMotivoTextoActivo]}>{item.etiqueta}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.seccion}>Detalles (opcional)</Text>
            <TextInput
              value={detalle}
              onChangeText={valor => { cambiarDetalle(valor); }}
              placeholder="Contanos brevemente qué pasó"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              maxLength={2000}
              style={styles.detalleInput}
            />
            <Tarjeta style={styles.notaContacto}>
              <Icono nombre="info" tamano={18} color={colors.primaryDark} />
              <View style={styles.notaContactoTexto}>
                <Text style={styles.notaContactoTitulo}>Datos incluidos</Text>
                <Text style={styles.textoSecundario}>Nombre, correo, ID, versión de la app, sistema operativo y modelo del dispositivo. No incluimos contraseñas ni códigos.</Text>
              </View>
            </Tarjeta>
            {errorSolicitud ? <View accessibilityRole="alert" style={[styles.resultadoTicket, styles.resultadoTicketError]}><Icono nombre="alert-circle" tamano={18} color={colors.danger} /><Text style={styles.resultadoTicketTexto}>{errorSolicitud}</Text></View> : null}
            {ticketEnviado ? <View accessibilityRole="status" style={[styles.resultadoTicket, styles.resultadoTicketExito]}><Icono nombre="check-circle" tamano={19} color={colors.success} /><View style={styles.resultadoTicketContenido}><Text style={styles.resultadoTicketTitulo}>Solicitud registrada</Text><Text style={styles.resultadoTicketTexto}>Tu referencia es {ticketEnviado}. El equipo ya puede verla en el dashboard de soporte.</Text></View></View> : null}
            <Text style={styles.avisoConfiguracion}>Tu solicitud queda guardada para que el equipo la revise. No necesitás abrir otra aplicación ni copiar el mensaje.</Text>
            <BotonPrincipal
              titulo="Enviar solicitud a soporte"
              onPress={() => { void contactar(); }}
              cargando={enviandoSolicitud}
              deshabilitado={enviandoSolicitud}
              leadingIcon={<Icono nombre="mail" tamano={18} color={colors.onPrimary} />}
              style={styles.botonPrincipal}
              labelStyle={styles.botonPrincipalTexto}
            />
          </>
        ) : null}

        {vista === 'reporte' ? (
          <>
            <Text style={styles.introduccion}>Seleccioná el viaje relacionado con el problema. Vamos a incluir su recorrido, fecha e identificador en el mensaje.</Text>
            {errorViajes ? <ErrorBanner mensaje={errorViajes} accionTitulo="Reintentar" onAccion={() => { void cargarViajes(); }} /> : null}
            {cargandoViajes ? <SkeletonViajesSeleccion cantidad={3} /> : null}
            {!cargandoViajes && !viajes.length && !errorViajes ? (
              <EstadoVacio
                icono="map"
                titulo="No encontramos viajes recientes"
                detalle="Podés contactar a soporte desde la opción anterior y describir el inconveniente."
                accionTitulo="Contactar a soporte"
                onAccion={() => setVista('contacto')}
              />
            ) : null}
            {viajes.map(item => (
              <Pressable
                key={item.rol + item.id}
                accessibilityRole="radio"
                accessibilityLabel={`Seleccionar viaje ${item.titulo}, ${item.rol}, ${fechaLegible(item.fecha)}`}
                accessibilityState={{ checked: viajeSeleccionado === item.rol + ':' + item.id }}
                onPress={() => {
                  seleccionarViaje(item.rol + ':' + item.id);
                }}
                style={[styles.viajeOpcion, viajeSeleccionado === item.rol + ':' + item.id && styles.viajeOpcionActivo]}
              >
                <View style={styles.viajeOpcionIcono}>
                  <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
                </View>
                <View style={styles.viajeOpcionTexto}>
                  <Text style={styles.viajeOpcionTitulo} numberOfLines={2}>{item.titulo}</Text>
                  <Text style={styles.viajeOpcionDetalle}>{fechaLegible(item.fecha)} · {item.rol} · {item.estado}</Text>
                </View>
                <Icono nombre={viajeSeleccionado === item.rol + ':' + item.id ? 'check-circle' : 'circle'} tamano={19} color={viajeSeleccionado === item.rol + ':' + item.id ? colors.primary : colors.border} />
              </Pressable>
            ))}
            <Text style={styles.seccion}>¿Qué pasó? (opcional)</Text>
            <View style={styles.motivos}>
              {MOTIVOS.filter(item => !['Cuenta', 'Sugerencia', 'Solicitud de mejora'].includes(item.etiqueta)).map(item => (
                <Pressable key={item.etiqueta} accessibilityRole="radio" accessibilityLabel={`Motivo del reclamo: ${item.etiqueta}`} accessibilityState={{ selected: motivo === item.etiqueta }} onPress={() => seleccionarMotivo(item.etiqueta)} style={[styles.chipMotivo, motivo === item.etiqueta && styles.chipMotivoActivo]}>
                  <Text style={[styles.chipMotivoTexto, motivo === item.etiqueta && styles.chipMotivoTextoActivo]}>{item.etiqueta}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={detalle}
              onChangeText={cambiarDetalle}
              placeholder="Agregá algún detalle que ayude a entender el problema"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              maxLength={2000}
              style={styles.detalleInput}
            />
            {errorSolicitud ? <View accessibilityRole="alert" style={[styles.resultadoTicket, styles.resultadoTicketError]}><Icono nombre="alert-circle" tamano={18} color={colors.danger} /><Text style={styles.resultadoTicketTexto}>{errorSolicitud}</Text></View> : null}
            {ticketEnviado ? <View accessibilityRole="status" style={[styles.resultadoTicket, styles.resultadoTicketExito]}><Icono nombre="check-circle" tamano={19} color={colors.success} /><View style={styles.resultadoTicketContenido}><Text style={styles.resultadoTicketTitulo}>Reclamo registrado</Text><Text style={styles.resultadoTicketTexto}>Referencia: {ticketEnviado}. El equipo ya puede revisarlo desde el dashboard.</Text></View></View> : null}
            {!viajeActual ? <Text style={styles.ayudaBoton}>Seleccioná un viaje para habilitar el envío del reclamo.</Text> : null}
            <BotonAccion
              label={enviandoSolicitud ? 'Enviando reclamo…' : 'Enviar reclamo del viaje'}
              accessibilityLabel="Enviar reclamo sobre el viaje seleccionado"
              variante="principal"
              disabled={!viajeActual || enviandoSolicitud}
              cargando={enviandoSolicitud}
              onPress={() => { void contactar(); }}
              leadingIcon={<Icono nombre="flag" tamano={18} color={colors.onPrimary} />}
              style={styles.botonPrincipal}
              labelStyle={styles.botonPrincipalTexto}
            />
          </>
        ) : null}

        {vista === 'legales' ? (
          <>
            <Tarjeta style={styles.tarjetaLegal}>
              <FilaAccionAyuda icono="file-text" titulo="Términos y condiciones" descripcion="Condiciones de uso del servicio" onPress={() => setDocumentoLegal('terminos')} />
              <FilaAccionAyuda icono="lock" titulo="Política de privacidad" descripcion="Datos y permisos de la aplicación" onPress={() => setDocumentoLegal('privacidad')} ultima />
            </Tarjeta>
            <Tarjeta style={styles.tarjetaLegal}>
              <View style={styles.filaSeguridad}>
                <View style={styles.iconoFila}>
                  <Icono nombre="shield" tamano={19} color={colors.primaryDark} />
                </View>
                <View style={styles.filaSeguridadTexto}>
                  <Text style={styles.filaTitulo}>Seguridad durante el viaje</Text>
                  <Text style={styles.textoSecundario}>Verificá la identidad de la otra persona, confirmá los detalles del recorrido y no compartas claves ni códigos de acceso.</Text>
                </View>
              </View>
              <BotonAccion label="En una emergencia, llamá al 911" accessibilityLabel="Llamar al servicio de emergencias 911" onPress={abrirEmergencia} variante="peligro" trailingIcon={<Icono nombre="phone-call" tamano={16} color={colors.danger} />} style={styles.enlaceEmergencia} labelStyle={styles.enlaceEmergenciaTexto} />
            </Tarjeta>
          </>
        ) : null}
      </ScrollView>
      <TerminosModal
        visible={documentoLegal !== null}
        modo={documentoLegal ?? 'terminos'}
        onCerrar={() => setDocumentoLegal(null)}
      />
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

