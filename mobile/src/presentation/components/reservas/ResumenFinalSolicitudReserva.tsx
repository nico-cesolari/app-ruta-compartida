// Archivo: mobile/src/presentation/components/reservas/ResumenFinalSolicitudReserva.tsx
/**
 * Resumen compacto de ruta, pasajeros, asientos y coste antes de enviar la solicitud.
 */
import type { ComponentProps } from 'react';
import { Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { formatearPrecio } from '../../../core/utils/formato';
import { localidadVisible } from '../../../core/utils/localidad';
import type { Ride } from '../../../modules/viajes';
import { Icono } from '../Icono';
import { PasoPasajerosReserva } from './PasoPasajerosReserva';
import { DriverRow } from '../reserva/DriverRow';
import { VehicleRow } from '../reserva/VehicleRow';
import type { MotivoViajeReserva } from '../../../modules/reservas';

function etiquetaMotivoViaje(motivo: MotivoViajeReserva | null): string {
  const etiquetas: Record<MotivoViajeReserva, string> = {
    trabajo: 'Trabajo', deporte: 'Deporte', conciertos: 'Concierto',
    estudiantes: 'Estudiante', visitas: 'Visita', vacaciones: 'Vacaciones', medico: 'Médico', otro: 'Otro',
  };
  return motivo ? etiquetas[motivo] : 'Sin seleccionar';
}

interface Props {
  viaje: Ride | null;
  pasajeros: ComponentProps<typeof PasoPasajerosReserva>['pasajeros'];
  motivoViaje: MotivoViajeReserva | null;
  detalleMotivoViaje: string;
  cantidadSeleccionada: number;
  asientosSeleccionados: string[];
  numerosAsientos: Map<string, number>;
  precioPorAsiento: number;
  viajaConMascota: boolean;
  viajaConBebe: boolean;
  etiquetaMetodoPago: (metodo: string) => string;
}

export function ResumenFinalSolicitudReserva({
  viaje,
  pasajeros,
  motivoViaje,
  detalleMotivoViaje,
  cantidadSeleccionada,
  asientosSeleccionados,
  numerosAsientos,
  precioPorAsiento,
  viajaConMascota,
  viajaConBebe,
  etiquetaMetodoPago,
}: Props) {
  const total = precioPorAsiento * cantidadSeleccionada;
  const precioPorAsientoVisible = precioPorAsiento === 0
    ? 'GRATIS'
    : formatearPrecio(precioPorAsiento, viaje?.monedaCodigo, viaje?.monedaDecimales);
  const totalVisible = total === 0
    ? 'GRATIS'
    : formatearPrecio(total, viaje?.monedaCodigo, viaje?.monedaDecimales);
  const estadoMascotas = viaje?.aceptaMascotas === true
    ? 'Admite mascotas'
    : viaje?.aceptaMascotas === false ? 'No admite mascotas' : null;
  const estadoBebes = viaje?.aceptaBebes === true
    ? 'Admite bebés'
    : viaje?.aceptaBebes === false ? 'No admite bebés' : null;

  return (
    <View style={{ gap: spacing.md, paddingVertical: spacing.sm }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>
          Revisá tu solicitud
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18 }}>
          Confirmá que los datos estén bien antes de enviarla al conductor.
        </Text>
      </View>

      <View style={{
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: spacing.md,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{
            width: 34, height: 34, borderRadius: 11,
            backgroundColor: colors.primarySoft,
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Icono nombre="map" tamano={17} color={colors.primaryDark} />
          </View>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800' }}>
            Tu viaje
          </Text>
        </View>

        <View
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Recorrido desde ${localidadVisible(viaje?.origen ?? 'Origen')} hasta ${localidadVisible(viaje?.destino ?? 'Destino')}.`}
          style={{ flexDirection: 'row', gap: spacing.md }}
        >
          <View style={{ width: 18, alignItems: 'center', paddingTop: 3 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.primaryAction }} />
            <View style={{ width: 2, flex: 1, minHeight: 20, backgroundColor: colors.border, marginVertical: 3 }} />
            <View style={{ width: 10, height: 10, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: colors.primaryAction }} />
          </View>
          <View style={{ flex: 1, gap: spacing.sm }}>
            <View style={{ gap: 2 }}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>
                ORIGEN
              </Text>
              <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' }}>
                {localidadVisible(viaje?.origen ?? 'Origen')}
              </Text>
            </View>
            <View style={{ gap: 2 }}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>
                DESTINO
              </Text>
              <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' }}>
                {localidadVisible(viaje?.destino ?? 'Destino')}
              </Text>
            </View>
          </View>
        </View>

        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingTop: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}>
          <Icono nombre="calendar" tamano={16} color={colors.textMuted} />
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600', flex: 1 }}>
            {viaje?.salida || 'Fecha y hora a confirmar'}
          </Text>
        </View>
      </View>

      <View style={{ padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.xs }}>
        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800' }}>Motivo del viaje</Text>
        <Text style={{ color: colors.text, fontSize: 13 }}>
          {etiquetaMotivoViaje(motivoViaje)}{motivoViaje === "otro" && detalleMotivoViaje.trim() ? ` · ${detalleMotivoViaje.trim()}` : ""}
        </Text>
      </View>

      <View style={{
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: spacing.sm,
      }}>
        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800' }}>Conductor y vehículo</Text>
        <DriverRow
          nombre={viaje?.conductor || 'Conductor'}
          foto={viaje?.conductorFoto}
          viajes={viaje?.conductorViajes}
          valoracion={viaje?.valoracion}
          subtitulo={viaje?.conductorViajes === 0 ? 'Conductor nuevo' : undefined}
          verificado={Boolean(viaje?.conductorVerificado)}
        />
        <VehicleRow
          modelo={viaje?.vehiculoMarcaModelo ?? viaje?.tipoVehiculo}
          color={viaje?.vehiculoColor}
          anio={viaje?.vehiculoAnio}
          patente={viaje?.vehiculoPatente}
        />
      </View>

      {(estadoMascotas || estadoBebes) ? (
        <View style={{
          padding: spacing.md,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          gap: spacing.sm,
        }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800' }}>Condiciones del viaje</Text>
          {estadoMascotas ? <Text style={{ color: colors.text, fontSize: 12 }}>{estadoMascotas}{viaje?.condicionesMascotas ? ` · ${viaje.condicionesMascotas}` : ''}</Text> : null}
          {estadoBebes ? <Text style={{ color: colors.text, fontSize: 12 }}>{estadoBebes}{viaje?.condicionesBebes ? ` · ${viaje.condicionesBebes}` : ''}</Text> : null}
        </View>
      ) : null}

      <View style={{
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: spacing.sm,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800' }}>
            Pasajeros y pagos
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
            {cantidadSeleccionada} {cantidadSeleccionada === 1 ? 'asiento' : 'asientos'}
          </Text>
        </View>

        {pasajeros.slice(0, cantidadSeleccionada).map((pasajero, indice) => (
          <View
            key={pasajero.clave}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.xs,
              borderTopWidth: indice === 0 ? 0 : 1,
              borderTopColor: colors.border,
            }}
          >
            <View style={{
              minWidth: 34,
              height: 34,
              paddingHorizontal: 5,
              borderRadius: 11,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.primarySoft,
            }}>
              <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '800' }}>
                #{numerosAsientos.get(asientosSeleccionados[indice]) ?? indice + 1}
              </Text>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                {[pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ') || `Pasajero ${indice + 1}`}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                {pasajero.metodoPago ? etiquetaMetodoPago(pasajero.metodoPago) : 'Falta elegir pago'}
              </Text>
            </View>
            <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '700' }}>
              {precioPorAsientoVisible}
            </Text>
          </View>
        ))}
      </View>

      {(viajaConMascota || viajaConBebe) ? (
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.md,
          backgroundColor: colors.background,
        }}>
          <Icono nombre="info" tamano={16} color={colors.textMuted} />
          <Text style={{ flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
            Acompañantes informados: {viajaConMascota ? '1 mascota' : ''}
            {viajaConMascota && viajaConBebe ? ' · ' : ''}
            {viajaConBebe ? '1 bebé' : ''}
          </Text>
        </View>
      ) : null}

      <View
        accessible
        accessibilityRole="summary"
        accessibilityLabel={`Total de la reserva: ${totalVisible}. ${cantidadSeleccionada} ${cantidadSeleccionada === 1 ? 'asiento' : 'asientos'}, a ${precioPorAsientoVisible} cada uno.`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          rowGap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md + 2,
          borderRadius: radius.lg,
          backgroundColor: colors.primarySoft,
          borderWidth: 1,
          borderColor: colors.primarySoftBorder,
        }}
      >
        <View style={{ flex: 1, minWidth: 132, gap: 4 }}>
          <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '800', letterSpacing: 0.65 }}>
            TOTAL DE LA RESERVA
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>
            {precioPorAsiento === 0 ? 'Sin costo para todos los pasajeros' : `${cantidadSeleccionada} × ${precioPorAsientoVisible} por asiento`}
          </Text>
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          style={{ color: colors.primaryDark, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'], flexShrink: 1 }}
        >
          {totalVisible}
        </Text>
      </View>
    </View>
  );
}
