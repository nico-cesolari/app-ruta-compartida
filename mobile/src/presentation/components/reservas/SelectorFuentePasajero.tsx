// Archivo: mobile/src/presentation/components/reservas/SelectorFuentePasajero.tsx
// ¿Para qué sirve? Permite elegir quién ocupará cada asiento.
// ¿Qué hace? Presenta el perfil propio, amigos y estados de selección sin persistir datos.

import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import type { SelectorFuentePasajeroProps } from './TiposPasoPasajerosReserva';

/** Presenta las opciones para asignar el perfil propio, un amigo o datos manuales. */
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
  const opciones = [
    {
      valor: 'yo' as const,
      etiqueta: 'Yo',
      icono: 'user' as const,
      deshabilitada: !usuario || pasajeros.some(
        (otro, indiceOtro) => indiceOtro !== indice && otro.usuario_id === usuario.googleId,
      ),
    },
    { valor: 'amigos' as const, etiqueta: 'Amigos', icono: 'users' as const, deshabilitada: false },
    { valor: 'cargar' as const, etiqueta: 'Cargar pasajero', icono: 'edit-3' as const, deshabilitada: false },
  ];

  return (
    <View style={{ gap: 7 }}>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Elegir pasajero:</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'nowrap', gap: 4 }}>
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
              style={({ pressed }) => ({
                flex: 1,
                minWidth: 0,
                minHeight: 42,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                paddingHorizontal: 4,
                borderRadius: 12,
                borderWidth: seleccionado ? 1.5 : 1,
                borderColor: seleccionado ? colors.primaryAction : colors.border,
                backgroundColor: seleccionado ? colors.primarySoft : colors.surface,
                opacity: opcion.deshabilitada ? 0.45 : pressed ? 0.78 : 1,
              })}
            >
              <Icono nombre={opcion.icono} tamano={12} color={seleccionado ? colors.primaryDark : colors.textMuted} />
              <Text numberOfLines={1} style={{
                flexShrink: 1,
                color: seleccionado ? colors.primaryDark : colors.text,
                fontSize: 11,
                fontWeight: seleccionado ? '800' : '700',
              }}>
                {opcion.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {pasajero.modo === 'yo' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
            <Icono nombre="check-circle" tamano={17} color={colors.success} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 13, fontWeight: '800' }}>
              {nombrePasajero || usuario?.nombre || 'Vos'}
            </Text>
            <Text style={{ color: colors.success, fontSize: 11, fontWeight: '700' }}>Se usarán los datos de tu perfil</Text>
          </View>
        </View>
      ) : null}

      {pasajero.modo === 'amigos' ? (
        amigos.length ? (
          <View style={{ gap: 7 }}>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Elegí un amigo</Text>
            <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderRadius: 11, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}>
              <Icono nombre="search" tamano={16} color={colors.textMuted} />
              <TextInput
                value={busquedaAmigos}
                onChangeText={setBusquedaAmigos}
                placeholder="Buscar por nombre o correo"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Buscar amigo por nombre o correo"
                style={{ flex: 1, minWidth: 0, minHeight: 42, paddingVertical: 0, color: colors.ink, fontSize: 12 }}
              />
              {busquedaAmigos ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de amigos" onPress={() => setBusquedaAmigos('')} hitSlop={8}>
                  <Icono nombre="x-circle" tamano={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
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
                    style={{
                      minHeight: 44,
                      justifyContent: 'center',
                      paddingHorizontal: 11,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: seleccionado ? colors.primaryAction : colors.border,
                      backgroundColor: seleccionado ? colors.primarySoft : colors.background,
                      opacity: yaAsignadoEnOtroAsiento ? 0.45 : 1,
                    }}
                  >
                    <Text style={{
                      color: seleccionado ? colors.primaryDark : colors.text,
                      fontSize: 12,
                      fontWeight: seleccionado ? '800' : '600',
                    }}>
                      {amigo.nombre || amigo.email}
                    </Text>
                  </Pressable>
                );
              })}
              {amigosFiltrados.length === 0 ? (
                <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16, paddingVertical: 3 }}>
                  No encontramos amigos con esa búsqueda.
                </Text>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 12, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}>
            <Icono nombre={cargandoAcompanantes ? 'loader' : 'users'} tamano={16} color={colors.textMuted} />
            <Text style={{ flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 18 }}>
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
