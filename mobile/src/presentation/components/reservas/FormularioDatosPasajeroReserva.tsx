// Archivo: mobile/src/presentation/components/reservas/FormularioDatosPasajeroReserva.tsx
// ¿Para qué sirve? Captura los datos personales de pasajeros sin cuenta o no guardados.
// ¿Qué hace? Ofrece autocompletado, valida fecha y permite guardar datos para futuros viajes.

import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';
import type { FormularioDatosPasajeroProps } from './TiposPasoPasajerosReserva';

const estiloEtiqueta = {
  color: colors.text,
  fontSize: 12,
  lineHeight: 16,
  fontWeight: '700' as const,
};
const estiloCampo = {
  minHeight: 48,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: radius.md,
  paddingHorizontal: spacing.md,
  color: colors.ink,
  backgroundColor: colors.background,
  fontSize: 14,
};

/** Presenta sugerencias guardadas y captura los datos personales de un pasajero nuevo. */
export function FormularioDatosPasajeroReserva({
  pasajero,
  indice,
  pasajeros,
  pasajerosGuardados,
  identidadBorrador,
  identidadGuardada,
  seleccionarGuardado,
  editarPasajero,
  formatearFechaNacimiento,
  validarFechaNacimiento,
}: FormularioDatosPasajeroProps) {
  const nombreCompleto = [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ').trim();
  const [busquedaGuardados, setBusquedaGuardados] = useState('');
  const consultaGuardados = busquedaGuardados.trim().toLocaleLowerCase('es-AR');
  const pasajerosGuardadosFiltrados = pasajerosGuardados.filter(guardado => {
    const nombre = guardado.nombre_completo || [guardado.nombre, guardado.apellido].filter(Boolean).join(' ');
    return !consultaGuardados || nombre.toLocaleLowerCase('es-AR').includes(consultaGuardados);
  });

  if (pasajero.pasajeroGuardadoId) {
    return (
      <View style={{
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.successBg,
        borderWidth: 1,
        borderColor: colors.success,
        gap: spacing.xs,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <Icono nombre="check-circle" tamano={16} color={colors.success} />
          <Text style={{ color: colors.success, fontSize: 11, fontWeight: '800' }}>
            PASAJERO GUARDADO
          </Text>
        </View>
        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>{nombreCompleto}</Text>
      </View>
    );
  }

  const errorFechaNacimiento = validarFechaNacimiento(pasajero.fechaNacimientoTexto);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.sm }}>
          <Text style={estiloEtiqueta}>Buscar un pasajero guardado</Text>
          <View style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
            <Icono nombre="search" tamano={16} color={colors.textMuted} />
            <TextInput
              value={busquedaGuardados}
              onChangeText={valor => setBusquedaGuardados(limitarCaracteresUnicode(valor, 100))}
              placeholder="Nombre o apellido"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              autoCorrect={false}
              accessibilityLabel="Buscar pasajeros guardados"
              style={{ flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, color: colors.ink, fontSize: 13 }}
            />
            {busquedaGuardados ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de pasajeros guardados" hitSlop={8} onPress={() => setBusquedaGuardados('')}>
                <Icono nombre="x-circle" tamano={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {pasajerosGuardadosFiltrados.map(guardado => {
              const identidad = identidadGuardada(guardado);
              const yaAsignadoEnOtroAsiento = Boolean(identidad && pasajeros.some(
                (otro, otroIndice) => otroIndice !== indice
                  && identidadBorrador(otro) === identidad,
              ));
              return (
                <Pressable
                  key={guardado.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Autocompletar con ${guardado.nombre_completo || [guardado.nombre, guardado.apellido].filter(Boolean).join(' ')}`}
                  accessibilityState={{ disabled: yaAsignadoEnOtroAsiento }}
                  disabled={yaAsignadoEnOtroAsiento}
                  onPress={() => seleccionarGuardado(indice, guardado)}
                  style={{
                    minHeight: 42,
                    justifyContent: 'center',
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    backgroundColor: colors.background,
                    opacity: yaAsignadoEnOtroAsiento ? 0.45 : 1,
                  }}
                >
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                    {guardado.nombre_completo || [guardado.nombre, guardado.apellido].filter(Boolean).join(' ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {pasajerosGuardadosFiltrados.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>
              {pasajerosGuardados.length === 0
                ? 'Todavía no guardaste pasajeros para autocompletar.'
                : 'No encontramos pasajeros guardados con ese nombre.'}
            </Text>
          ) : null}
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={estiloEtiqueta}>Nombre</Text>
        <TextInput
          value={pasajero.nombre}
          onChangeText={valor => editarPasajero(indice, { nombre: valor })}
          placeholder="Nombre"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
          maxLength={80}
          style={estiloCampo}
          accessibilityLabel={`Nombre del pasajero ${indice + 1}`}
        />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={estiloEtiqueta}>Apellido</Text>
        <TextInput
          value={pasajero.apellido}
          onChangeText={valor => editarPasajero(indice, { apellido: valor })}
          placeholder="Apellido"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
          maxLength={80}
          style={estiloCampo}
          accessibilityLabel={`Apellido del pasajero ${indice + 1}`}
        />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={estiloEtiqueta}>Fecha de nacimiento</Text>
        <TextInput
          value={pasajero.fechaNacimientoTexto}
          onChangeText={valor => editarPasajero(indice, {
            fechaNacimientoTexto: formatearFechaNacimiento(valor),
          })}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={colors.textMuted}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          style={[
            estiloCampo,
            errorFechaNacimiento ? { borderColor: colors.danger } : null,
          ]}
          accessibilityLabel={`Fecha de nacimiento del pasajero ${indice + 1}`}
        />
        {errorFechaNacimiento ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 12, lineHeight: 17 }}>
            {errorFechaNacimiento}
          </Text>
        ) : (
          <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 15 }}>
            Ingresá el día, mes y año. Ejemplo: 24/08/1995.
          </Text>
        )}
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text style={estiloEtiqueta}>Nacionalidad</Text>
        <TextInput
          value={pasajero.nacionalidad}
          onChangeText={valor => editarPasajero(indice, { nacionalidad: valor })}
          placeholder="Nacionalidad"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="words"
          maxLength={80}
          style={estiloCampo}
          accessibilityLabel={`Nacionalidad del pasajero ${indice + 1}`}
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text style={estiloEtiqueta}>Género</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {(['Femenino', 'Masculino', 'No binario', 'Otro', 'Prefiero no decir'] as const).map(genero => (
            <Pressable
              key={genero}
              accessibilityRole="radio"
              accessibilityLabel={`Seleccionar género ${genero} para pasajero ${indice + 1}`}
              accessibilityState={{ checked: pasajero.genero === genero }}
              onPress={() => editarPasajero(indice, { genero })}
              style={{
                minHeight: 42,
                justifyContent: 'center',
                paddingHorizontal: spacing.md,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: pasajero.genero === genero ? colors.primaryAction : colors.border,
                backgroundColor: pasajero.genero === genero ? colors.primarySoft : colors.background,
              }}
            >
              <Text style={{
                color: pasajero.genero === genero ? colors.primaryDark : colors.text,
                fontSize: 12,
                fontWeight: pasajero.genero === genero ? '800' : '600',
              }}>
                {genero}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Guardar pasajero ${indice + 1} para autocompletar en próximos viajes`}
        accessibilityState={{ checked: pasajero.guardarEnProximos }}
        onPress={() => editarPasajero(indice, {
          guardarEnProximos: !pasajero.guardarEnProximos,
        })}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          padding: spacing.sm,
          borderRadius: radius.md,
          backgroundColor: colors.primarySoft,
        }}
      >
        <Icono
          nombre={pasajero.guardarEnProximos ? 'check-square' : 'square'}
          tamano={18}
          color={pasajero.guardarEnProximos ? colors.primaryDark : colors.textMuted}
        />
        <Text style={{ flex: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 17, fontWeight: '600' }}>
          Guardar pasajero para autocompletar en próximos viajes
        </Text>
      </Pressable>
    </View>
  );
}
