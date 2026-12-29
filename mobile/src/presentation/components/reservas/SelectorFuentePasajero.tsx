import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';
import { Icono, type NombreIcono } from '../Icono';
import type { SelectorFuentePasajeroProps } from './TiposPasoPasajerosReserva';

interface OpcionFuente {
  valor: 'yo' | 'amigos' | 'cargar';
  etiqueta: string;
  icono: NombreIcono;
  deshabilitada: boolean;
}

/** Permite elegir el perfil propio, un amigo o cargar los datos manualmente. */
export function SelectorFuentePasajero({
  pasajero,
  indice,
  pasajeros,
  usuario,
  amigos,
  cargandoAcompanantes,
  cambiarModoPasajero,
  seleccionarYo,
  seleccionarAmigo,
  identidadBorrador,
}: SelectorFuentePasajeroProps) {
  const [busquedaAmigos, setBusquedaAmigos] = useState('');
  const consultaAmigos = busquedaAmigos.trim().toLocaleLowerCase('es-AR');
  const amigosFiltrados = amigos.filter(amigo => (
    !consultaAmigos
    || (amigo.nombre || '').toLocaleLowerCase('es-AR').includes(consultaAmigos)
    || (amigo.email || '').toLocaleLowerCase('es-AR').includes(consultaAmigos)
  ));
  const nombrePasajero = [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ').trim();

  const opciones: OpcionFuente[] = [
    {
      valor: 'yo',
      etiqueta: 'Yo',
      icono: 'user-round',
      deshabilitada: !usuario || pasajeros.some(
        (otro, indiceOtro) => indiceOtro !== indice && otro.usuario_id === usuario.googleId,
      ),
    },
    { valor: 'amigos', etiqueta: 'Amigos', icono: 'users', deshabilitada: false },
    { valor: 'cargar', etiqueta: 'Cargar pasajero', icono: 'edit-3', deshabilitada: false },
  ];

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>Elegir pasajero</Text>
      <View style={styles.opciones} accessibilityRole="radiogroup" accessibilityLabel="Origen de los datos del pasajero">
        {opciones.map(opcion => {
          const seleccionado = pasajero.modo === opcion.valor;
          return (
            <Pressable
              key={opcion.valor}
              accessibilityRole="radio"
              accessibilityLabel={`Seleccionar ${opcion.etiqueta} para pasajero ${indice + 1}`}
              accessibilityState={{ checked: seleccionado, disabled: opcion.deshabilitada }}
              disabled={opcion.deshabilitada}
              onPress={() => {
                setBusquedaAmigos('');
                if (opcion.valor === 'yo') seleccionarYo(indice);
                else cambiarModoPasajero(indice, opcion.valor);
              }}
              style={({ pressed }) => [
                styles.opcion,
                seleccionado && styles.opcionActiva,
                opcion.deshabilitada && styles.opcionDeshabilitada,
                pressed && !opcion.deshabilitada && styles.opcionPresionada,
              ]}
            >
              <View style={[styles.iconoMarco, seleccionado && styles.iconoMarcoActivo]}>
                <Icono
                  nombre={opcion.icono}
                  tamano={18}
                  color={seleccionado ? colors.primaryDark : colors.textMuted}
                />
              </View>
              <Text
                numberOfLines={2}
                style={[styles.textoOpcion, seleccionado && styles.textoOpcionActivo]}
              >
                {opcion.etiqueta}
              </Text>
              {seleccionado ? (
                <View style={styles.marcaSeleccion}>
                  <Icono nombre="check" tamano={12} color={colors.primaryDark} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {pasajero.modo === 'yo' ? (
        <View style={styles.resumenYo}>
          <View style={styles.resumenIcono}>
            <Icono nombre="check-circle" tamano={18} color={colors.success} />
          </View>
          <View style={styles.resumenTextos}>
            <Text numberOfLines={1} style={styles.resumenTitulo}>
              {nombrePasajero || usuario?.nombre || 'Vos'}
            </Text>
            <Text style={styles.resumenDetalle}>Se usarán los datos de tu perfil</Text>
          </View>
        </View>
      ) : null}

      {pasajero.modo === 'amigos' ? (
        amigos.length ? (
          <View style={styles.seccionAmigos}>
            <Text style={styles.subetiqueta}>Elegí un amigo</Text>
            <View style={styles.busquedaAmigos}>
              <Icono nombre="search" tamano={16} color={colors.textMuted} />
              <TextInput
                value={busquedaAmigos}
                onChangeText={valor => setBusquedaAmigos(limitarCaracteresUnicode(valor, 100))}
                placeholder="Buscar por nombre o correo"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Buscar amigo por nombre o correo"
                style={styles.inputBusqueda}
              />
              {busquedaAmigos ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda de amigos"
                  onPress={() => setBusquedaAmigos('')}
                  hitSlop={8}
                >
                  <Icono nombre="x-circle" tamano={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.listaAmigos}>
              {amigosFiltrados.map(amigo => {
                const seleccionado = pasajero.usuario_id === amigo.google_id;
                const yaAsignadoEnOtroAsiento = pasajeros.some(
                  (otro, otroIndice) => otroIndice !== indice
                    && identidadBorrador(otro) === 'cuenta:' + amigo.google_id,
                );
                return (
                  <Pressable
                    key={amigo.google_id}
                    accessibilityRole="radio"
                    accessibilityLabel={`Seleccionar amigo ${amigo.nombre || amigo.email} para pasajero ${indice + 1}`}
                    accessibilityState={{ checked: seleccionado, disabled: yaAsignadoEnOtroAsiento }}
                    disabled={yaAsignadoEnOtroAsiento}
                    onPress={() => seleccionarAmigo(indice, amigo)}
                    style={({ pressed }) => [
                      styles.amigo,
                      seleccionado && styles.amigoActivo,
                      yaAsignadoEnOtroAsiento && styles.opcionDeshabilitada,
                      pressed && !yaAsignadoEnOtroAsiento && styles.opcionPresionada,
                    ]}
                  >
                    <Text style={[styles.textoAmigo, seleccionado && styles.textoAmigoActivo]}>
                      {amigo.nombre || amigo.email}
                    </Text>
                    {seleccionado ? <Icono nombre="check-circle" tamano={16} color={colors.primaryDark} /> : null}
                  </Pressable>
                );
              })}
              {amigosFiltrados.length === 0 ? (
                <Text style={styles.sinAmigos}>No encontramos amigos con esa búsqueda.</Text>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.avisoAmigos}>
            <Icono nombre={cargandoAcompanantes ? 'loader' : 'users'} tamano={16} color={colors.textMuted} />
            <Text style={styles.avisoAmigosTexto}>
              {cargandoAcompanantes
                ? 'Buscando tus amigos…'
                : 'Todavía no tenés amigos disponibles para elegir. Podés cargar los datos de esta persona manualmente.'}
            </Text>
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.sm },
  etiqueta: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  opciones: { flexDirection: 'row', gap: spacing.sm },
  opcion: {
    flex: 1,
    minWidth: 0,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    position: 'relative',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  opcionActiva: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  opcionDeshabilitada: { opacity: 0.45 },
  opcionPresionada: { opacity: 0.78 },
  iconoMarco: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  iconoMarcoActivo: { backgroundColor: colors.surface },
  textoOpcion: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  textoOpcionActivo: { color: colors.primaryDark, fontWeight: '800' },
  marcaSeleccion: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  resumenYo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successSoftBorder,
  },
  resumenIcono: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  resumenTextos: { flex: 1, minWidth: 0, gap: 2 },
  resumenTitulo: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  resumenDetalle: { color: colors.success, fontSize: 11, lineHeight: 16, fontWeight: '600' },
  seccionAmigos: { gap: spacing.sm },
  subetiqueta: { color: colors.text, fontSize: 12, fontWeight: '700' },
  busquedaAmigos: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inputBusqueda: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingVertical: 0,
    color: colors.ink,
    fontSize: 12,
  },
  listaAmigos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  amigo: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  amigoActivo: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  textoAmigo: { color: colors.text, fontSize: 12, fontWeight: '600' },
  textoAmigoActivo: { color: colors.primaryDark, fontWeight: '800' },
  sinAmigos: { color: colors.textMuted, fontSize: 11, lineHeight: 16, paddingVertical: spacing.xs },
  avisoAmigos: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avisoAmigosTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 18 },
});
