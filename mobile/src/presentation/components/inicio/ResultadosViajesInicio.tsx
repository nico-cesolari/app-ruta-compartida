// Archivo: mobile/src/presentation/components/inicio/ResultadosViajesInicio.tsx
import React from 'react';
import ReanimatedAnimated, { FadeInUp } from 'react-native-reanimated';
import { usePreferenciaMovimientoReducido } from '../../hooks/usePreferenciaMovimientoReducido';
import { SelectorVistaResultadosInicio, type VistaResultadosInicio } from './SelectorVistaResultadosInicio';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import type { Ride, AlternativaViajesPasajeros } from '../../../modules/viajes';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { ErrorBanner } from '../errors/BannerError';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { EstadoVacio } from '../EstadoVacio';
import { MapaViajesPreview } from '../MapaViajesPreview';
import {
  OrdenamientoResultadosInicio,
  type CriterioOrdenamientoInicio,
  type DireccionesOrdenamientoInicio,
} from './OrdenamientoResultadosInicio';

interface Props {
  error: string | null;
  resultadosCorrespondenALaBusqueda?: boolean;
  onReintentar: () => void;
  hayBusquedaSinResultados: boolean;
  onCambiarFecha: () => void;
  onGenerarAlerta: () => void;
  generandoAlerta: boolean;
  puedeGenerarAlerta: boolean;
  cargando: boolean;
  vista: VistaResultadosInicio;
  onCambiarVista: (vista: VistaResultadosInicio) => void;
  criterioOrdenamiento: CriterioOrdenamientoInicio;
  direccionesOrdenamiento: DireccionesOrdenamientoInicio;
  onCambiarOrdenamiento: (criterio: CriterioOrdenamientoInicio) => void;
  viajes: Ride[];
  alternativaPasajeros?: AlternativaViajesPasajeros | null;
  onLayoutContenedor: (evento: LayoutChangeEvent) => void;
  onLayoutResultados: (evento: LayoutChangeEvent) => void;
  onReintentarMapa: () => void;
  onAbrirDetalle: (viaje: Ride) => void;
  onSolicitarReserva?: (viaje: Ride) => void;
}

/** Presenta resultados de búsqueda en lista o mapa, incluidos errores y estados vacíos. */
export function ResultadosViajesInicio({
  error,
  resultadosCorrespondenALaBusqueda = false,
  onReintentar,
  hayBusquedaSinResultados,
  onCambiarFecha,
  onGenerarAlerta,
  generandoAlerta,
  puedeGenerarAlerta,
  cargando,
  vista,
  onCambiarVista,
  criterioOrdenamiento,
  direccionesOrdenamiento,
  onCambiarOrdenamiento,
  viajes,
  alternativaPasajeros = null,
  onLayoutContenedor,
  onLayoutResultados,
  onReintentarMapa,
  onAbrirDetalle,
  onSolicitarReserva,
}: Props) {
  const hayViajes = viajes.length > 0;
  // El usuario puede elegir el mapa incluso si la búsqueda válida no devolvió viajes.
  const puedeMostrarVistas = resultadosCorrespondenALaBusqueda || Boolean(error) || hayViajes || cargando || hayBusquedaSinResultados;
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const cambiarVista = (siguiente: VistaResultadosInicio) => {
    // El cambio de presentación es directo: evita encadenar salida del mapa,
    // desplazamiento de la lista y una segunda animación de entrada.
    if (siguiente !== vista) onCambiarVista(siguiente);
  };

  return (
    <>
      {error ? (
        <ErrorBanner
          mensaje={error}
          accionTitulo="Reintentar"
          onAccion={onReintentar}
        />
      ) : null}
      <View onLayout={onLayoutContenedor}>
        {alternativaPasajeros ? (
          <ReanimatedAnimated.View
            entering={reducirMovimiento === false ? FadeInUp.duration(220) : undefined}
            style={stylesAlternativa.contenedor}
          >
            <View style={stylesAlternativa.tarjeta}>
              <View style={stylesAlternativa.cabecera}>
                <View style={stylesAlternativa.icono}>
                  <Icono nombre="car-front" tamano={21} color={colors.primaryAction} />
                </View>
                <View style={stylesAlternativa.encabezadoTexto}>
                  <Text style={stylesAlternativa.titulo}>¡Hay otra forma de que viajen todos!</Text>
                  <Text style={stylesAlternativa.descripcion}>
                    No encontramos un solo vehículo con {alternativaPasajeros.cantidadSolicitada} lugares, pero podés repartir el grupo entre {alternativaPasajeros.asignaciones.length} vehículos.
                  </Text>
                </View>
              </View>
              <View style={stylesAlternativa.lista}>
                {alternativaPasajeros.asignaciones.map((asignacion, indice) => (
                  <Pressable
                    key={asignacion.viaje.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver vehículo ${indice + 1}, ${asignacion.cantidadPasajeros} ${asignacion.cantidadPasajeros === 1 ? 'pasajero' : 'pasajeros'}`}
                    accessibilityHint="Abre el detalle del viaje para revisar los asientos y solicitar la reserva."
                    onPress={() => onAbrirDetalle(asignacion.viaje)}
                    style={({ pressed }) => [
                      stylesAlternativa.fila,
                      pressed && stylesAlternativa.filaPresionada,
                    ]}
                  >
                    <View style={stylesAlternativa.numero}>
                      <Text style={stylesAlternativa.numeroTexto}>{indice + 1}</Text>
                    </View>
                    <View style={stylesAlternativa.detalle}>
                      <Text style={stylesAlternativa.filaTitulo}>
                        Vehículo {indice + 1} · {asignacion.cantidadPasajeros} {asignacion.cantidadPasajeros === 1 ? 'pasajero' : 'pasajeros'}
                      </Text>
                      <Text style={stylesAlternativa.filaSubtitulo}>
                        {asignacion.viaje.conductor} · {asignacion.viaje.salida}
                      </Text>
                    </View>
                    <Icono nombre="chevron-right" tamano={17} color={colors.textMuted} />
                  </Pressable>
                ))}
              </View>
              <Text style={stylesAlternativa.pie}>
                Cada vehículo requiere una reserva por separado. Los lugares se confirman al aceptar cada solicitud y pueden dejar de estar disponibles.
              </Text>
            </View>
          </ReanimatedAnimated.View>
        ) : null}
        {hayBusquedaSinResultados ? (
          <View onLayout={onLayoutResultados}>
            <EstadoVacio
              icono="search"
              titulo="No encontramos viajes"
              accionTitulo="Ampliá la fecha"
              onAccion={onCambiarFecha}
              detalle="No hay viajes disponibles para esta ruta y fecha. Probá otra fecha o revisá los filtros de búsqueda."
            />
          </View>
        ) : null}

        {hayBusquedaSinResultados && puedeGenerarAlerta ? (
          <ReanimatedAnimated.View
            entering={reducirMovimiento === false ? FadeInUp.duration(240) : undefined}
            style={stylesAlerta.contenedor}
          >
            <View style={stylesAlerta.tarjeta}>
              <View style={stylesAlerta.cabecera}>
                <View style={stylesAlerta.icono}>
                  <Icono nombre="bell" tamano={21} color={colors.primaryAction} />
                </View>
                <View style={stylesAlerta.encabezadoTexto}>
                  <Text style={stylesAlerta.titulo}>Recibí avisos de esta ruta</Text>
                </View>
              </View>
              <Text style={stylesAlerta.descripcion}>
                Tu pedido se compartirá con conductores que tengan registrada la localidad del recorrido o la sede del evento seleccionado.
              </Text>
              <BotonAccion
                label={generandoAlerta ? 'Enviando alerta…' : 'Crear alerta'}
                onPress={onGenerarAlerta}
                variante="principal"
                anchoCompleto
                cargando={generandoAlerta}
                disabled={generandoAlerta}
                leadingIcon={<Icono nombre="bell" tamano={17} color="#FFFFFF" />}
              />
              <View style={stylesAlerta.pie}>
                <Icono nombre="shield" tamano={14} color={colors.textMuted} />
                <Text style={stylesAlerta.pieTexto}>Podés crear hasta 3 alertas por día. No se reserva ningún asiento.</Text>
              </View>
            </View>
          </ReanimatedAnimated.View>
        ) : null}

        {puedeMostrarVistas ? (
          <SelectorVistaResultadosInicio
            vista={vista}
            onCambiar={cambiarVista}
          />
        ) : null}

        {resultadosCorrespondenALaBusqueda && !cargando && !error && hayViajes ? (
          <View style={stylesResumenResultados.contenedor}>
            <Text accessibilityLiveRegion="polite" style={stylesResumenResultados.texto}>
              {alternativaPasajeros
                ? alternativaPasajeros.asignaciones.length + ' vehículos para ' + alternativaPasajeros.cantidadSolicitada + ' pasajeros'
                : viajes.length + (viajes.length === 1 ? ' viaje encontrado' : ' viajes encontrados')}
            </Text>
          </View>
        ) : null}

        {vista === 'lista' && hayViajes ? (
          <View onLayout={onLayoutResultados}>
            <OrdenamientoResultadosInicio
              criterio={criterioOrdenamiento}
              direcciones={direccionesOrdenamiento}
              onCambiar={onCambiarOrdenamiento}
            />
          </View>
        ) : null}

        {puedeMostrarVistas && vista === 'mapa' ? (
          <View>
            <View onLayout={onLayoutResultados}>
              <MapaViajesPreview
                viajes={viajes}
                cargando={cargando}
                errorCarga={Boolean(error)}
                onReintentar={onReintentarMapa}
                onAbrirDetalle={onAbrirDetalle}
                onSolicitarReserva={onSolicitarReserva}
                onCerrarMapa={() => cambiarVista('lista')}
              />
            </View>
          </View>
        ) : null}
      </View>
    </>
  );
}


const stylesAlternativa = StyleSheet.create({
  contenedor: { marginHorizontal: spacing.md, marginTop: spacing.sm, marginBottom: spacing.md },
  tarjeta: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primaryTint, backgroundColor: colors.surface, gap: spacing.sm },
  cabecera: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  icono: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  encabezadoTexto: { flex: 1, minWidth: 0, gap: 4 },
  titulo: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  descripcion: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  lista: { gap: 0, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  fila: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  filaPresionada: { opacity: 0.72 },
  numero: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  numeroTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  detalle: { flex: 1, minWidth: 0, gap: 2 },
  filaTitulo: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  filaSubtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  pie: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});

const stylesResumenResultados = StyleSheet.create({
  contenedor: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  texto: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});

const stylesAlerta = StyleSheet.create({
  contenedor: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  tarjeta: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryTint,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icono: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  encabezadoTexto: { flex: 1, minWidth: 0, gap: 3 },
  titulo: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  descripcion: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  pie: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingTop: 2 },
  pieTexto: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});
