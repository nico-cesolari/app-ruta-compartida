// Archivo: mobile/src/presentation/components/SkeletonContenido.tsx
/**
 * Estados de carga de presentación alineados con la estructura real de cada sección.
 * No muestran avatares, acciones ni tarjetas genéricas cuando el contenido es otro.
 */
import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../../core/theme/theme';
import { SkeletonFrame } from './SkeletonFrame';

interface CantidadProps {
  cantidad?: number;
}

interface BloqueProps {
  ancho?: ViewStyle['width'];
  alto?: number;
  radio?: number;
  style?: ViewStyle;
}

function cantidadSegura(valor: number | undefined, predeterminado: number): number {
  return Number.isFinite(valor) ? Math.max(1, Math.min(6, Math.floor(valor as number))) : predeterminado;
}

function Bloque({ ancho = '58%', alto = 11, radio = 6, style }: BloqueProps) {
  return <View style={[styles.bloque, { width: ancho, height: alto, borderRadius: radio }, style]} />;
}

function Carga({ etiqueta, children, style }: { etiqueta: string; children: React.ReactNode; style?: ViewStyle }) {
  return <SkeletonFrame etiqueta={etiqueta} style={style}>{children}</SkeletonFrame>;
}

/** Filas equivalentes a las conversaciones: avatar, nombre, última actividad y no leídos. */
export function SkeletonConversacionesChat({ cantidad = 4 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 4);
  return (
    <Carga etiqueta="Cargando conversaciones" style={styles.listaConversaciones}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.filaConversacion}>
          <View style={styles.avatarConversacion} />
          <View style={styles.datosConversacion}>
            <View style={styles.filaConversacionSuperior}>
              <Bloque ancho={indice % 2 === 0 ? '46%' : '58%'} alto={13} />
              <Bloque ancho={38} alto={8} />
            </View>
            <View style={styles.filaConversacionInferior}>
              <Bloque ancho={indice % 2 === 0 ? '78%' : '64%'} alto={10} />
              {indice % 3 === 0 ? <View style={styles.insigniaConversacion} /> : <Bloque ancho={24} alto={8} />}
            </View>
            <Bloque ancho="31%" alto={8} />
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Burbujas alineadas como el chat real, con alturas y anchos alternados. */
export function SkeletonMensajesChat({ cantidad = 4 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 4);
  return (
    <Carga etiqueta="Cargando mensajes" style={styles.listaMensajes}>
      {Array.from({ length: elementos }, (_, indice) => {
        const propio = indice % 2 === 1;
        return (
          <View key={indice} style={[styles.filaMensajeSkeleton, propio && styles.filaMensajePropioSkeleton]}>
            <View style={[styles.burbujaSkeleton, propio ? styles.burbujaPropiaSkeleton : styles.burbujaOtraSkeleton, indice % 3 === 0 && styles.burbujaAltaSkeleton]}>
              <Bloque ancho={indice % 2 === 0 ? '78%' : '88%'} alto={10} />
              {indice % 3 !== 1 ? <Bloque ancho={indice % 2 === 0 ? '52%' : '62%'} alto={10} /> : null}
              <Bloque ancho={30} alto={7} style={styles.horaMensajeSkeleton} />
            </View>
          </View>
        );
      })}
    </Carga>
  );
}

/** Línea de tiempo con marcador, conector y detalle de cada movimiento. */
export function SkeletonActividades({ cantidad = 4 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 4);
  return (
    <Carga etiqueta="Cargando actividad" style={styles.listaActividades}>
      <Bloque ancho="34%" alto={10} />
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.filaActividad}>
          <View style={styles.marcadorActividad}>
            <View style={styles.iconoActividad} />
            {indice < elementos - 1 ? <View style={styles.conectorActividad} /> : null}
          </View>
          <View style={styles.datosActividad}>
            <View style={styles.filaActividadTitulo}>
              <Bloque ancho={indice % 2 === 0 ? '48%' : '60%'} alto={13} />
              <Bloque ancho={52} alto={8} />
            </View>
            <Bloque ancho="91%" alto={10} />
            <Bloque ancho="36%" alto={8} />
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Notificaciones con avatar, título/fecha, descripción y posible acción. */
export function SkeletonNotificaciones({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando notificaciones" style={styles.listaNotificaciones}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.filaNotificacion}>
          <View style={styles.avatarNotificacion}>
            <View style={styles.marcaTipoNotificacion} />
          </View>
          <View style={styles.datosNotificacion}>
            <View style={styles.filaNotificacionTitulo}>
              <Bloque ancho={indice % 2 === 0 ? '58%' : '46%'} alto={13} />
              <Bloque ancho={44} alto={8} />
            </View>
            <Bloque ancho="94%" alto={10} />
            <Bloque ancho="72%" alto={10} />
            {indice !== 1 ? <Bloque ancho={94} alto={22} radio={8} style={styles.accionNotificacion} /> : null}
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Métodos guardados: icono del medio, titular, estado principal y acciones inferiores. */
export function SkeletonMetodosPago({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando métodos de pago" style={styles.listaTarjetas}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaMetodo}>
          <View style={styles.cabeceraMetodo}>
            <View style={styles.iconoMetodo} />
            <View style={styles.datosMetodo}>
              <Bloque ancho={indice % 2 === 0 ? '62%' : '48%'} alto={13} />
              <Bloque ancho="74%" alto={10} />
            </View>
            {indice === 0 ? <Bloque ancho={66} alto={22} radio={11} /> : null}
          </View>
          <View style={styles.separadorMetodo} />
          <View style={styles.accionesMetodo}>
            {indice !== 0 ? <Bloque ancho="58%" alto={34} radio={9} /> : <View />}
            <Bloque ancho={88} alto={34} radio={9} />
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Tarjetas con estado, descripción del envío, viaje, destinatario y seña. */
export function SkeletonPaquetes({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando tus paquetes" style={styles.listaTarjetas}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaPaquete}>
          <View style={styles.filaPaqueteCabecera}>
            <Bloque ancho={104} alto={22} radio={11} />
            <Bloque ancho={68} alto={8} />
          </View>
          <Bloque ancho="78%" alto={15} />
          <View style={styles.filaPaqueteDetalle}>
            <Bloque ancho={102} alto={9} />
            <Bloque ancho={72} alto={9} />
          </View>
          <View style={styles.bloquePaqueteDatos}>
            <View style={styles.filaPaqueteDato}>
              <View style={styles.iconoPaqueteDato} />
              <View style={styles.datosPaquete}>
                <Bloque ancho="29%" alto={8} />
                <Bloque ancho="84%" alto={11} />
              </View>
            </View>
            <View style={styles.separadorMetodo} />
            <View style={styles.filaPaqueteDato}>
              <View style={styles.iconoPaqueteDato} />
              <View style={styles.datosPaquete}>
                <Bloque ancho="36%" alto={8} />
                <Bloque ancho="68%" alto={11} />
              </View>
            </View>
          </View>
          <View style={styles.resumenSena}>
            <View style={styles.iconoSena} />
            <View style={styles.datosSena}>
              <Bloque ancho="62%" alto={10} />
              <Bloque ancho="45%" alto={13} />
            </View>
            <Bloque ancho={64} alto={8} />
          </View>
          <Bloque ancho="46%" alto={32} radio={9} />
        </View>
      ))}
    </Carga>
  );
}

/** Perfil público: identidad, métricas, vehículo y primeras reseñas. */
export function SkeletonPerfilPublico() {
  return (
    <Carga etiqueta="Cargando perfil público" style={styles.perfilPublico}>
      <View style={styles.tarjetaPerfil}>
        <View style={styles.avatarPerfil} />
        <Bloque ancho="48%" alto={17} />
        <Bloque ancho={94} alto={20} radio={10} />
        <Bloque ancho="42%" alto={10} />
        <Bloque ancho="82%" alto={10} />
        <View style={styles.estadisticasPerfil}>
          <View style={styles.estadisticaPerfil}><Bloque ancho={28} alto={15} /><Bloque ancho={42} alto={8} /></View>
          <View style={styles.divisorPerfil} />
          <View style={styles.estadisticaPerfil}><Bloque ancho={28} alto={15} /><Bloque ancho={48} alto={8} /></View>
          <View style={styles.divisorPerfil} />
          <View style={styles.estadisticaPerfil}><Bloque ancho={28} alto={15} /><Bloque ancho={38} alto={8} /></View>
        </View>
      </View>
      <View style={styles.tarjetaVehiculoPerfil}>
        <View style={styles.cabeceraVehiculoPerfil}>
          <View style={styles.imagenVehiculoPerfil} />
          <View style={styles.datosVehiculoPerfil}>
            <Bloque ancho="55%" alto={8} />
            <Bloque ancho="84%" alto={14} />
          </View>
        </View>
        <Bloque ancho="74%" alto={9} />
        <Bloque ancho="58%" alto={9} />
      </View>
      <View style={styles.tarjetaResenasPerfil}>
        <Bloque ancho="56%" alto={14} />
        <Bloque ancho="39%" alto={10} />
        <Bloque ancho="90%" alto={10} />
        <Bloque ancho="72%" alto={10} />
      </View>
    </Carga>
  );
}

/** Viajes del conductor: recorrido, fecha/estado, plazas y precio. */
export function SkeletonViajesConductor({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando tus viajes publicados" style={styles.listaTarjetas}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaViajeConductor}>
          <View style={styles.iconoRutaConductor} />
          <View style={styles.datosViajeConductor}>
            <Bloque ancho={indice % 2 === 0 ? '88%' : '72%'} alto={14} />
            <View style={styles.metaViajeConductor}>
              <Bloque ancho={88} alto={8} />
              <Bloque ancho={72} alto={18} radio={9} />
            </View>
            <View style={styles.resumenViajeConductor}>
              <Bloque ancho={88} alto={9} />
              <Bloque ancho="46%" alto={9} />
            </View>
          </View>
          <View style={styles.chevronViajeConductor} />
        </View>
      ))}
    </Carga>
  );
}

/** Tarjeta de rol: identidad, explicación, estado y switch. */
export function SkeletonRol({ titulo = 'rol' }: { titulo?: string }) {
  return (
    <Carga etiqueta={'Cargando rol de ' + titulo.toLocaleLowerCase('es-AR')} style={styles.tarjetaRol}>
      <View style={styles.cabeceraRol}>
        <View style={styles.iconoRol} />
        <View style={styles.datosRol}>
          <Bloque ancho="52%" alto={15} />
          <Bloque ancho="86%" alto={10} />
        </View>
        <Bloque ancho={76} alto={21} radio={11} />
        <View style={styles.switchRol}><View style={styles.switchRolPunto} /></View>
      </View>
      <Bloque ancho="96%" alto={10} />
      <Bloque ancho="82%" alto={10} />
      <View style={styles.pieRol}>
        <Bloque ancho="34%" alto={8} />
        <Bloque ancho="24%" alto={8} />
      </View>
    </Carga>
  );
}

/** Opciones de viaje en el formulario de reporte: ruta, fecha y selector. */
export function SkeletonViajesSeleccion({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando viajes recientes" style={styles.listaViajesSeleccion}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.filaViajeSeleccion}>
          <View style={styles.rutaPuntosSeleccion}>
            <View style={styles.puntoOrigenSeleccion} />
            <View style={styles.lineaRutaSeleccion} />
            <View style={styles.puntoDestinoSeleccion} />
          </View>
          <View style={styles.datosViajeSeleccion}>
            <Bloque ancho={indice % 2 === 0 ? '84%' : '68%'} alto={13} />
            <Bloque ancho="48%" alto={9} />
          </View>
          <View style={styles.radioViajeSeleccion} />
        </View>
      ))}
    </Carga>
  );
}


/** Documentos de identidad y licencia: estado, datos presentados y acción principal. */
export function SkeletonDocumentos() {
  return (
    <Carga etiqueta="Cargando tus documentos" style={styles.listaDocumentos}>
      {[0, 1].map(indice => (
        <View key={indice} style={styles.tarjetaDocumento}>
          <View style={styles.cabeceraDocumento}>
            <View style={styles.iconoDocumento} />
            <View style={styles.datosDocumento}>
              <Bloque ancho={indice === 0 ? '66%' : '48%'} alto={14} />
              <Bloque ancho="82%" alto={9} />
            </View>
            <Bloque ancho={68} alto={22} radio={11} />
          </View>
          <View style={styles.detalleDocumento}>
            <Bloque ancho="42%" alto={8} />
            <Bloque ancho="74%" alto={11} />
            <Bloque ancho="58%" alto={9} />
          </View>
          <Bloque ancho={132} alto={34} radio={9} />
        </View>
      ))}
    </Carga>
  );
}

/** Preferencias de la cuenta: opciones de selección, controles y acción de guardado. */
export function SkeletonPreferencias() {
  return (
    <Carga etiqueta="Cargando preferencias" style={styles.listaPreferencias}>
      <View style={styles.tarjetaPreferencias}>
        <Bloque ancho="48%" alto={14} />
        <Bloque ancho="86%" alto={9} />
        <View style={styles.opcionPreferencia}>
          <Bloque ancho="37%" alto={11} />
          <Bloque ancho={46} alto={25} radio={13} />
        </View>
        <View style={styles.opcionPreferencia}>
          <Bloque ancho="52%" alto={11} />
          <Bloque ancho={46} alto={25} radio={13} />
        </View>
      </View>
      <View style={styles.tarjetaPreferencias}>
        <Bloque ancho="58%" alto={14} />
        <Bloque ancho="91%" alto={9} />
        <View style={styles.controlRadioPreferencia}>
          <Bloque ancho="22%" alto={9} />
          <Bloque ancho="22%" alto={9} />
          <Bloque ancho="22%" alto={9} />
          <Bloque ancho="22%" alto={9} />
        </View>
        <Bloque ancho="100%" alto={12} />
      </View>
    </Carga>
  );
}

/** Recorridos demandados y alertas individuales conservan su jerarquía visual. */
export function SkeletonAlertasDemanda({
  cantidad = 3,
  modo = 'grupos',
}: CantidadProps & { modo?: 'grupos' | 'personales' }) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga
      etiqueta={modo === 'grupos' ? 'Cargando recorridos más solicitados' : 'Cargando tus alertas'}
      style={styles.listaAlertas}
    >
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaAlerta}>
          <View style={styles.cabeceraAlerta}>
            <View style={styles.puntosAlerta}>
              <View style={styles.puntoOrigenAlerta} />
              <View style={styles.conectorAlerta} />
              <View style={styles.puntoDestinoAlerta} />
            </View>
            <View style={styles.datosAlerta}>
              <Bloque ancho={indice % 2 === 0 ? '82%' : '68%'} alto={14} />
              <Bloque ancho="46%" alto={9} />
            </View>
            <Bloque ancho={58} alto={24} radio={12} />
          </View>
          <View style={styles.detalleAlerta}>
            {modo === 'grupos' ? (
              <>
                <Bloque ancho="34%" alto={8} />
                <Bloque ancho="72%" alto={10} />
                <Bloque ancho="58%" alto={9} />
              </>
            ) : (
              <>
                <Bloque ancho="46%" alto={9} />
                <Bloque ancho="68%" alto={9} />
              </>
            )}
          </View>
          <View style={styles.pieAlerta}>
            <Bloque ancho={indice % 2 === 0 ? 114 : 92} alto={9} />
            <Bloque ancho={22} alto={22} radio={11} />
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Tarjetas de eventos con portada, fecha, título y localidad. */
export function SkeletonEventos({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando eventos" style={styles.listaEventos}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaEvento}>
          <View style={styles.portadaEvento}>
            <View style={styles.fechaEvento}>
              <Bloque ancho={22} alto={7} />
              <Bloque ancho={24} alto={15} />
            </View>
          </View>
          <View style={styles.datosEvento}>
            <Bloque ancho={indice % 2 === 0 ? '72%' : '58%'} alto={15} />
            <Bloque ancho="88%" alto={10} />
            <View style={styles.metaEvento}>
              <Bloque ancho={94} alto={9} />
              <Bloque ancho={72} alto={9} />
            </View>
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Vehículos registrados: fotografía/silueta, identificación, plazas y acciones. */
export function SkeletonVehiculos({ cantidad = 2 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 2);
  return (
    <Carga etiqueta="Cargando tus vehículos" style={styles.listaVehiculos}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.tarjetaVehiculo}>
          <View style={styles.cabeceraVehiculo}>
            <View style={styles.imagenVehiculo} />
            <View style={styles.datosVehiculo}>
              <Bloque ancho={indice % 2 === 0 ? '54%' : '42%'} alto={14} />
              <Bloque ancho="80%" alto={10} />
              <Bloque ancho="48%" alto={9} />
            </View>
          </View>
          <View style={styles.datosVehiculoExtra}>
            <Bloque ancho={84} alto={9} />
            <Bloque ancho={68} alto={9} />
            <Bloque ancho={76} alto={9} />
          </View>
          <View style={styles.pieVehiculo}>
            <Bloque ancho={94} alto={30} radio={9} />
            <Bloque ancho={76} alto={30} radio={9} />
          </View>
        </View>
      ))}
    </Carga>
  );
}

/** Pantalla de seguimiento: mapa, recorrido y panel inferior, sin simular un mapa real. */
export function SkeletonSeguimientoViaje() {
  return (
    <Carga etiqueta="Cargando seguimiento del viaje" style={styles.seguimiento}>
      <View style={styles.mapaSeguimiento}>
        <View style={styles.lineaMapaPrincipal} />
        <View style={styles.lineaMapaSecundaria} />
        <View style={styles.marcadorMapaOrigen} />
        <View style={styles.marcadorMapaDestino} />
        <View style={styles.marcadorMapaVehiculo} />
      </View>
      <View style={styles.panelSeguimiento}>
        <View style={styles.cabeceraSeguimiento}>
          <Bloque ancho="64%" alto={15} />
          <Bloque ancho={68} alto={22} radio={11} />
        </View>
        <View style={styles.rutaSeguimiento}>
          <View style={styles.puntosRutaSeguimiento}>
            <View style={styles.puntoRutaInicio} />
            <View style={styles.lineaRutaSeguimiento} />
            <View style={styles.puntoRutaFin} />
          </View>
          <View style={styles.datosRutaSeguimiento}>
            <Bloque ancho="78%" alto={12} />
            <Bloque ancho="62%" alto={12} />
            <Bloque ancho="36%" alto={8} />
          </View>
        </View>
        <View style={styles.resumenSeguimiento}>
          <Bloque ancho="28%" alto={9} />
          <Bloque ancho="28%" alto={9} />
          <Bloque ancho="28%" alto={9} />
        </View>
      </View>
    </Carga>
  );
}

/** Destinos de Mochileros: filas con localidad, progreso y estado de acreditación. */
export function SkeletonDestinosMochileros({ cantidad = 3 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 3);
  return (
    <Carga etiqueta="Cargando destinos y medallas" style={styles.listaDestinosMochileros}>
      {Array.from({ length: elementos }, (_, indice) => (
        <View key={indice} style={styles.filaDestinoMochileros}>
          <View style={styles.medallaDestinoMochileros} />
          <View style={styles.datosDestinoMochileros}>
            <Bloque ancho={indice % 2 === 0 ? '58%' : '44%'} alto={12} />
            <Bloque ancho="78%" alto={9} />
          </View>
          <Bloque ancho={72} alto={22} radio={11} />
        </View>
      ))}
    </Carga>
  );
}

/** Solicitudes recibidas: pasajero, ruta, fecha y acciones de respuesta. */
export function SkeletonSolicitudesRecibidas({ cantidad = 2 }: CantidadProps) {
  const elementos = cantidadSegura(cantidad, 2);
  return (
    <Carga etiqueta="Cargando solicitudes recibidas" style={styles.listaSolicitudesRecibidas}>
      {Array.from({ length: elementos }, () => (
        <View style={styles.tarjetaSolicitudRecibida}>
          <View style={styles.cabeceraSolicitudRecibida}>
            <View style={styles.avatarSolicitudRecibida} />
            <View style={styles.datosSolicitudRecibida}>
              <Bloque ancho="56%" alto={13} />
              <Bloque ancho="76%" alto={9} />
            </View>
            <Bloque ancho={66} alto={22} radio={11} />
          </View>
          <View style={styles.rutaSolicitudRecibida}>
            <Bloque ancho="84%" alto={12} />
            <Bloque ancho="52%" alto={9} />
            <Bloque ancho="36%" alto={9} />
          </View>
          <View style={styles.accionesSolicitudRecibida}>
            <Bloque ancho="48%" alto={34} radio={9} />
            <Bloque ancho="48%" alto={34} radio={9} />
          </View>
        </View>
      ))}
    </Carga>
  );
}


const styles = StyleSheet.create({
  bloque: { backgroundColor: colors.border, opacity: 0.78 },
  listaConversaciones: { width: '100%', paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  filaConversacion: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  avatarConversacion: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.border },
  datosConversacion: { flex: 1, minWidth: 0, gap: spacing.sm },
  filaConversacionSuperior: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  filaConversacionInferior: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  insigniaConversacion: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primarySoft },
  listaMensajes: { flex: 1, minHeight: 220, paddingHorizontal: spacing.sm, paddingVertical: spacing.lg, justifyContent: 'flex-end', gap: spacing.md },
  filaMensajeSkeleton: { width: '100%', flexDirection: 'row', justifyContent: 'flex-start' },
  filaMensajePropioSkeleton: { justifyContent: 'flex-end' },
  burbujaSkeleton: { minWidth: '48%', maxWidth: '84%', paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs, borderRadius: radius.lg, gap: spacing.sm },
  burbujaOtraSkeleton: { backgroundColor: colors.surface, borderTopLeftRadius: 5, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  burbujaPropiaSkeleton: { backgroundColor: colors.primarySoft, borderTopRightRadius: 5 },
  burbujaAltaSkeleton: { minHeight: 62 },
  horaMensajeSkeleton: { alignSelf: 'flex-end' },
  listaActividades: { width: '100%', gap: spacing.md, paddingTop: spacing.md },
  filaActividad: { flexDirection: 'row', minHeight: 68, gap: spacing.sm },
  marcadorActividad: { width: 34, alignItems: 'center' },
  iconoActividad: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.primarySoft },
  conectorActividad: { width: 2, flex: 1, minHeight: 32, marginTop: 5, backgroundColor: colors.border },
  datosActividad: { flex: 1, minWidth: 0, paddingBottom: spacing.md, gap: spacing.sm },
  filaActividadTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  listaNotificaciones: { width: '100%', paddingTop: spacing.sm },
  filaNotificacion: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  avatarNotificacion: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.border, alignItems: 'flex-end', justifyContent: 'flex-end' },
  marcaTipoNotificacion: { width: 17, height: 17, borderRadius: 9, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.surface },
  datosNotificacion: { flex: 1, minWidth: 0, gap: spacing.sm },
  filaNotificacionTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  accionNotificacion: { marginTop: spacing.xs },
  listaTarjetas: { width: '100%', gap: spacing.md, paddingTop: spacing.sm },
  tarjetaMetodo: { width: '100%', padding: spacing.md, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraMetodo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoMetodo: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft },
  datosMetodo: { flex: 1, minWidth: 0, gap: 5 },
  separadorMetodo: { height: StyleSheet.hairlineWidth, width: '100%', backgroundColor: colors.border },
  accionesMetodo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  tarjetaPaquete: { width: '100%', padding: spacing.lg, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  filaPaqueteCabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  filaPaqueteDetalle: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  bloquePaqueteDatos: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: spacing.md },
  filaPaqueteDato: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoPaqueteDato: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.primarySoft },
  datosPaquete: { flex: 1, minWidth: 0, gap: 5 },
  resumenSena: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.primarySoftBorder },
  iconoSena: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.border },
  datosSena: { flex: 1, minWidth: 0, gap: 5 },
  perfilPublico: { width: '100%', gap: spacing.md, paddingTop: spacing.md },
  tarjetaPerfil: { alignItems: 'center', padding: spacing.lg, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  avatarPerfil: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.border },
  estadisticasPerfil: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  estadisticaPerfil: { alignItems: 'center', gap: 6 },
  divisorPerfil: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: colors.border },
  tarjetaVehiculoPerfil: { padding: spacing.md, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraVehiculoPerfil: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  imagenVehiculoPerfil: { width: 72, height: 58, borderRadius: 12, backgroundColor: colors.border },
  datosVehiculoPerfil: { flex: 1, minWidth: 0, gap: spacing.sm },
  tarjetaResenasPerfil: { padding: spacing.md, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  tarjetaViajeConductor: { width: '100%', minHeight: 104, padding: spacing.sm, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoRutaConductor: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.primarySoft },
  datosViajeConductor: { flex: 1, minWidth: 0, gap: spacing.sm },
  metaViajeConductor: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resumenViajeConductor: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  chevronViajeConductor: { width: 12, height: 12, borderTopWidth: 2, borderRightWidth: 2, borderColor: colors.border, transform: [{ rotate: '45deg' }] },
  tarjetaRol: { width: '100%', padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md, marginTop: spacing.md },
  cabeceraRol: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoRol: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft },
  datosRol: { flex: 1, minWidth: 0, gap: 5 },
  switchRol: { width: 44, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 3 },
  switchRolPunto: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primaryAction },
  pieRol: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listaViajesSeleccion: { width: '100%', gap: spacing.sm, paddingTop: spacing.sm },
  filaViajeSeleccion: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  rutaPuntosSeleccion: { width: 14, height: 38, alignItems: 'center', justifyContent: 'space-between' },
  puntoOrigenSeleccion: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  lineaRutaSeleccion: { flex: 1, width: 2, backgroundColor: colors.border },
  puntoDestinoSeleccion: { width: 8, height: 8, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: colors.primarySoft },
  datosViajeSeleccion: { flex: 1, minWidth: 0, gap: spacing.sm },
  radioViajeSeleccion: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border },

  listaDocumentos: { width: '100%', gap: spacing.md, paddingTop: spacing.md },
  tarjetaDocumento: { width: '100%', padding: spacing.md, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraDocumento: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoDocumento: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft },
  datosDocumento: { flex: 1, minWidth: 0, gap: 6 },
  detalleDocumento: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.background, gap: spacing.sm },
  listaPreferencias: { width: '100%', gap: spacing.md, paddingTop: spacing.md },
  tarjetaPreferencias: { width: '100%', padding: spacing.md, borderRadius: 16, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: spacing.md },
  opcionPreferencia: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
  controlRadioPreferencia: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md },
  listaAlertas: { width: '100%', gap: spacing.md, paddingTop: spacing.sm },
  tarjetaAlerta: { width: '100%', padding: spacing.md, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraAlerta: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  puntosAlerta: { width: 14, height: 34, alignItems: 'center', justifyContent: 'space-between' },
  puntoOrigenAlerta: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary },
  conectorAlerta: { flex: 1, width: 2, backgroundColor: colors.border },
  puntoDestinoAlerta: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.primarySoft, transform: [{ rotate: '45deg' }] },
  datosAlerta: { flex: 1, minWidth: 0, gap: spacing.sm },
  detalleAlerta: { paddingLeft: 22, gap: spacing.sm },
  pieAlerta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  listaEventos: { width: '100%', gap: spacing.md, paddingTop: spacing.sm },
  tarjetaEvento: { width: '100%', borderRadius: 17, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface },
  portadaEvento: { height: 148, width: '100%', backgroundColor: colors.border, justifyContent: 'flex-start', alignItems: 'flex-start', padding: spacing.md },
  fechaEvento: { width: 44, height: 48, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4 },
  datosEvento: { padding: spacing.md, gap: spacing.sm },
  metaEvento: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: 2 },
  listaVehiculos: { width: '100%', gap: spacing.md, paddingTop: spacing.sm },
  tarjetaVehiculo: { width: '100%', padding: spacing.md, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraVehiculo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  imagenVehiculo: { width: 100, height: 68, borderRadius: 12, backgroundColor: colors.border },
  datosVehiculo: { flex: 1, minWidth: 0, gap: spacing.sm },
  datosVehiculoExtra: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pieVehiculo: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  seguimiento: { width: '100%', flex: 1, gap: spacing.md, paddingTop: spacing.sm },
  mapaSeguimiento: { width: '100%', minHeight: 230, borderRadius: radius.lg, backgroundColor: colors.neutralSoftBg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  lineaMapaPrincipal: { position: 'absolute', width: '72%', height: 9, borderRadius: 8, backgroundColor: colors.border, transform: [{ rotate: '-22deg' }] },
  lineaMapaSecundaria: { position: 'absolute', width: '58%', height: 6, borderRadius: 6, backgroundColor: colors.border, transform: [{ rotate: '34deg' }] },
  marcadorMapaOrigen: { position: 'absolute', left: '18%', top: '30%', width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primarySoft, borderWidth: 3, borderColor: colors.primary },
  marcadorMapaDestino: { position: 'absolute', right: '16%', bottom: '24%', width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primarySoft, borderWidth: 3, borderColor: colors.primary },
  marcadorMapaVehiculo: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 5, borderColor: colors.primarySoft },
  panelSeguimiento: { width: '100%', padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: spacing.md },
  cabeceraSeguimiento: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  rutaSeguimiento: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.background },
  puntosRutaSeguimiento: { width: 12, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  puntoRutaInicio: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  lineaRutaSeguimiento: { width: 2, flex: 1, minHeight: 18, backgroundColor: colors.border },
  puntoRutaFin: { width: 8, height: 8, transform: [{ rotate: '45deg' }], backgroundColor: colors.primarySoft },
  datosRutaSeguimiento: { flex: 1, minWidth: 0, gap: spacing.sm },
  resumenSeguimiento: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  listaDestinosMochileros: { width: '100%', gap: spacing.sm, paddingTop: spacing.sm },
  filaDestinoMochileros: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface },
  medallaDestinoMochileros: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft },
  datosDestinoMochileros: { flex: 1, minWidth: 0, gap: spacing.sm },
  listaSolicitudesRecibidas: { width: '100%', gap: spacing.md, paddingTop: spacing.sm },
  tarjetaSolicitudRecibida: { width: '100%', padding: spacing.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md },
  cabeceraSolicitudRecibida: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatarSolicitudRecibida: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.border },
  datosSolicitudRecibida: { flex: 1, minWidth: 0, gap: 5 },
  rutaSolicitudRecibida: { padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background, gap: spacing.sm },
  accionesSolicitudRecibida: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
