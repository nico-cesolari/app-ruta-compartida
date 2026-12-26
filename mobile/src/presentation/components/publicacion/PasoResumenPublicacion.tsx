// Archivo: mobile/src/presentation/components/publicacion/PasoResumenPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import type { TipoVehiculo } from '../../../data/datasources/ViajesApi';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { formatearPrecio } from '../../../core/utils/formato';
import { crearLayoutAsientosPorVehiculo } from '../asientos/ModeloSelectorAsientos';
import { PanelSuperficie } from '../PanelSuperficie';
import { Icono } from '../Icono';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';

interface Props {
  fechaDia: string; horaSalida: string;
  origenTipo: 'lugar' | 'evento'; destinoTipo: 'lugar' | 'evento';
  origenLocalidad: LocalidadArgentina | null; destinoLocalidad: LocalidadArgentina | null;
  origenEvento: Evento | null; destinoEvento: Evento | null;
  tipoVehiculo: TipoVehiculo; asientos: string; asientosNoDisponibles: string[];
  precio: string; monedaCodigo: string; monedaDecimales: number;
  metodosPago: MetodoPagoViaje[]; descripcion: string; paradas: string[];
  aceptaPaquetes: boolean; aceptaMascotas: boolean; condicionesMascotas: string;
  aceptaBebes: boolean; condicionesBebes: string;
  onEditarRuta: () => void; onEditarVehiculo: () => void; onEditarCondiciones: () => void;
}
const VEHICULOS: Record<TipoVehiculo, string> = {
  auto: 'Auto',
  trafic: 'Trafic',
  colectivo: 'Colectivo',
  camion: 'Camión',
};
const METODOS: Record<MetodoPagoViaje, string> = { efectivo: 'Efectivo', transferencia: 'Transferencia', mercadopago: 'Mercado Pago' };

/** Presenta una última revisión de los datos que se enviarán al publicar el viaje. */
export function PasoResumenPublicacion(p: Props) {
  const cantidad = Math.max(0, Math.floor(Number(p.asientos) || 0));
  const layout = crearLayoutAsientosPorVehiculo(cantidad, p.tipoVehiculo).filter(a => a.rol === 'pasajero');
  const bloqueados = new Set(p.asientosNoDisponibles);
  const plazasLibres = layout.filter(a => !bloqueados.has(a.id)).length;
  const precio = Number(p.precio);
  const origen = p.origenTipo === 'evento'
    ? p.origenEvento ? (p.origenEvento.ubicacion ? `${p.origenEvento.nombre} · ${p.origenEvento.ubicacion}` : p.origenEvento.nombre) : 'Evento sin seleccionar'
    : p.origenLocalidad?.etiqueta || p.origenLocalidad?.nombre || 'Localidad sin seleccionar';
  const destino = p.destinoTipo === 'evento'
    ? p.destinoEvento ? (p.destinoEvento.ubicacion ? `${p.destinoEvento.nombre} · ${p.destinoEvento.ubicacion}` : p.destinoEvento.nombre) : 'Evento sin seleccionar'
    : p.destinoLocalidad?.etiqueta || p.destinoLocalidad?.nombre || 'Localidad sin seleccionar';

  return (
    <View style={s.contenedor}>
      <View>
        <Text accessibilityRole="header" style={s.titulo}>Revisá tu publicación</Text>
      </View>
      <PanelSuperficie>
        <Cabecera titulo="Recorrido" editar={p.onEditarRuta} label="Editar recorrido" />
        <View
          accessible
          accessibilityRole="summary"
          accessibilityLabel={`Recorrido desde ${origen} hasta ${destino}.`}
          style={s.ruta}
        >
          <View style={s.puntos} accessibilityElementsHidden><View style={s.puntoOrigen} /><View style={s.conector} /><View style={s.puntoDestino} /></View>
          <View style={s.rutaDatos}>
            <Text style={s.etiqueta}>SALIDA</Text><Text style={s.lugar}>{origen}</Text>
            <View style={s.divisor} />
            <Text style={s.etiqueta}>LLEGADA</Text><Text style={s.lugar}>{destino}</Text>
          </View>
        </View>
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={`Salida programada: ${fechaLegible(p.fechaDia, p.horaSalida)}`}
          style={s.filaFecha}
        >
          <Icono nombre="calendar" tamano={17} color={colors.primaryDark} />
          <Text style={s.textoDato}>{fechaLegible(p.fechaDia, p.horaSalida)}</Text>
        </View>
        {p.paradas.length ? <View style={s.extra}><Text style={s.etiqueta}>PARADAS INTERMEDIAS</Text><Text style={s.textoExtra}>{p.paradas.join(' · ')}</Text></View> : null}
      </PanelSuperficie>
      <PanelSuperficie>
        <Cabecera titulo="Vehículo y precio" editar={p.onEditarVehiculo} label="Editar vehículo y precio" />
        <View style={s.metricas}>
          <Dato icono="truck" etiqueta="Vehículo" valor={VEHICULOS[p.tipoVehiculo]} />
          <Dato icono="users" etiqueta="Plazas ofrecidas" valor={`${plazasLibres} de ${cantidad}`} />
        </View>
        <View style={s.precioFila}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.etiqueta}>PRECIO POR PLAZA</Text>
            <Text style={s.precio}>{Number.isFinite(precio) ? formatearPrecio(precio, p.monedaCodigo, p.monedaDecimales) : 'Sin definir'}</Text>
          </View>
          <View style={s.iconoPrecio}><Icono nombre="credit-card" tamano={18} color={colors.primaryDark} /></View>
        </View>
        <Text style={s.etiquetaMetodos}>MEDIOS DE PAGO</Text>
        {p.metodosPago.length > 0 ? (
          <View
            style={s.chips}
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`Medios de pago aceptados: ${p.metodosPago.map(m => METODOS[m]).join(', ')}.`}
          >
            {p.metodosPago.map(m => (
              <View key={m} style={s.chip}>
                <Icono nombre="check" tamano={12} color={colors.primaryDark} />
                <Text style={s.chipTexto}>{METODOS[m]}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={s.sinMetodos}>
            <Icono nombre="alert-circle" tamano={15} color={colors.textMuted} />
            <Text style={s.sinMetodosTexto}>No seleccionaste medios de pago.</Text>
          </View>
        )}
        {Number.isFinite(precio) && precio > 0 && plazasLibres > 0 ? (
          <View
            style={s.proyeccion}
            accessible
            accessibilityLabel={`Si ocupás las ${plazasLibres} plazas disponibles, el importe bruto estimado sería ${formatearPrecio(precio * plazasLibres, p.monedaCodigo, p.monedaDecimales)}, antes de gastos`}
          >
            <View style={s.proyeccionTexto}>
              <Text style={s.proyeccionTitulo}>Si ocupás todas las plazas</Text>
              <Text style={s.proyeccionDetalle}>Importe bruto estimado · antes de gastos</Text>
            </View>
            <Text style={s.proyeccionImporte}>{formatearPrecio(precio * plazasLibres, p.monedaCodigo, p.monedaDecimales)}</Text>
          </View>
        ) : null}
      </PanelSuperficie>
      <PanelSuperficie>
        <Cabecera titulo="Condiciones del viaje" editar={p.onEditarCondiciones} label="Editar condiciones" />
        <Estado titulo="Acepta paquetes" activo={p.aceptaPaquetes} />
        <Estado titulo="Acepta mascotas" activo={p.aceptaMascotas} />
        {p.aceptaMascotas && p.condicionesMascotas.trim() ? <Text style={s.detalle}>{p.condicionesMascotas.trim()}</Text> : null}
        <Estado titulo="Acepta bebés" activo={p.aceptaBebes} />
        {p.aceptaBebes && p.condicionesBebes.trim() ? <Text style={s.detalle}>{p.condicionesBebes.trim()}</Text> : null}
        {p.descripcion.trim() ? <View style={s.extra}><Text style={s.etiqueta}>INFORMACIÓN ADICIONAL</Text><Text style={s.textoExtra}>{p.descripcion.trim()}</Text></View> : null}
      </PanelSuperficie>
    </View>
  );
}

/** Formatea una fecha civil usando el calendario del dispositivo, sin desplazarla por UTC. */
function fechaLegible(fecha: string, hora: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) return `${fecha || 'Fecha sin definir'} · ${hora} hs`;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  if (Number.isNaN(date.getTime()) || date.getFullYear() !== Number(m[1]) || date.getMonth() !== Number(m[2]) - 1 || date.getDate() !== Number(m[3])) return `${fecha} · ${hora} hs`;
  const value = date.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `${value[0].toLocaleUpperCase('es-AR')}${value.slice(1)} · ${hora} hs`;
}

function Cabecera({ titulo, editar, label }: { titulo: string; editar: () => void; label: string }) {
  return <View style={s.cabecera}>
    <Text style={s.tituloSeccion}>{titulo}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={editar} hitSlop={8} style={({ pressed }) => [s.editar, pressed && { opacity: 0.7 }]}>
      <Text style={s.editarTexto}>Editar</Text><Icono nombre="chevron-right" tamano={14} color={colors.primaryDark} />
    </Pressable>
  </View>;
}
function Dato({ icono, etiqueta, valor }: { icono: 'truck' | 'users'; etiqueta: string; valor: string }) {
  return <View style={s.dato}><Icono nombre={icono} tamano={17} color={colors.primaryDark} /><Text style={s.etiqueta}>{etiqueta}</Text><Text style={s.valor}>{valor}</Text></View>;
}
function Estado({ titulo, activo }: { titulo: string; activo: boolean }) {
  return <View style={s.estado}><Icono nombre={activo ? 'check-circle' : 'minus-circle'} tamano={17} color={activo ? colors.success : colors.textMuted} /><Text style={s.estadoTexto}>{titulo}</Text><Text style={[s.estadoValor, activo && { color: colors.success }]}>{activo ? 'Sí' : 'No'}</Text></View>;
}

const s = StyleSheet.create({
  contenedor: { gap: spacing.md, paddingBottom: spacing.sm },
  titulo: { color: colors.ink, fontSize: 18, lineHeight: 24, fontWeight: '800' },
  subtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  tituloSeccion: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800', flex: 1 },
  editar: { minHeight: 44, minWidth: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  editarTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  ruta: { flexDirection: 'row', gap: spacing.md },
  puntos: { width: 14, alignItems: 'center', paddingTop: 5 },
  puntoOrigen: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaryAction },
  conector: { width: 1, height: 36, backgroundColor: colors.border },
  puntoDestino: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.primaryAction, backgroundColor: colors.surface },
  rutaDatos: { flex: 1, minWidth: 0 },
  etiqueta: { color: colors.textMuted, fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.5 },
  lugar: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: '700', marginBottom: spacing.sm },
  divisor: { height: 1, backgroundColor: colors.border, marginBottom: spacing.sm },
  filaFecha: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  textoDato: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  extra: { gap: 4, marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  textoExtra: { color: colors.text, fontSize: 12, lineHeight: 18 },
  metricas: { flexDirection: 'row', gap: spacing.sm },
  dato: { flex: 1, minWidth: 0, gap: 5, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background },
  valor: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  precioFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  precio: { color: colors.primaryDark, fontSize: 21, lineHeight: 27, fontWeight: '800', fontVariant: ['tabular-nums'] },
  iconoPrecio: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.primarySoft },
  etiquetaMetodos: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.5, marginTop: spacing.sm },
  proyeccion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoftSurface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.primarySoftBorder },
  proyeccionTexto: { flex: 1, minWidth: 150, gap: 3 },
  proyeccionTitulo: { color: colors.ink, fontSize: 12, lineHeight: 17, fontWeight: '800' },
  proyeccionDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  proyeccionImporte: { color: colors.primaryDark, fontSize: 17, lineHeight: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  chip: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  chipTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  sinMetodos: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background },
  sinMetodosTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  estado: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  estadoTexto: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '600' },
  estadoValor: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  detalle: { paddingLeft: 26, paddingVertical: spacing.xs, color: colors.textMuted, fontSize: 12, lineHeight: 18 },
});
