// Archivo: mobile/src/presentation/components/FilaLocalidad.tsx
/** Presenta una localidad como opción dentro de una lista de selección. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../core/theme/design-system';
import type { LocalidadArgentina } from '../../domain/entities/LocalidadArgentina';
import { Icono, type NombreIcono } from './Icono';
import { useIdioma } from '../context/IdiomaContext';

interface Props {
  localidad: LocalidadArgentina;
  consulta?: string;
  icono?: NombreIcono;
  onPress: () => void;
  etiquetaAccesible?: string;
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
}

/** Resalta el tramo coincidente conservando los acentos y el texto original. */
function NombreCoincidente({ nombre, consulta }: { nombre: string; consulta: string }) {
  const busqueda = normalizar(consulta).trim();
  if (!busqueda) return <Text style={styles.nombre}>{nombre}</Text>;

  const caracteres = Array.from(nombre);
  const equivalencias = caracteres.map(caracter => normalizar(caracter));
  const cadenaNormalizada = equivalencias.join('');
  const inicioNormalizado = cadenaNormalizada.indexOf(busqueda);
  if (inicioNormalizado < 0) return <Text style={styles.nombre}>{nombre}</Text>;

  let acumulado = 0;
  let inicio = -1;
  let fin = -1;
  equivalencias.forEach((equivalencia, indice) => {
    const siguiente = acumulado + equivalencia.length;
    if (inicio < 0 && siguiente > inicioNormalizado) inicio = indice;
    if (fin < 0 && siguiente >= inicioNormalizado + busqueda.length) fin = indice + 1;
    acumulado = siguiente;
  });
  if (inicio < 0 || fin < 0) return <Text style={styles.nombre}>{nombre}</Text>;

  return (
    <Text style={styles.nombre}>
      {caracteres.slice(0, inicio).join('')}
      <Text style={styles.coincidencia}>{caracteres.slice(inicio, fin).join('')}</Text>
      {caracteres.slice(fin).join('')}
    </Text>
  );
}

/** Renderiza una opción de localidad con superficie plana, separador fino y toque accesible. */
export function FilaLocalidad({ localidad, consulta = '', icono = 'map-pin', onPress, etiquetaAccesible }: Props) {
  const { t } = useIdioma();
  const nombreNormalizado = normalizar(localidad.nombre);
  const provinciaNormalizada = normalizar(localidad.provincia);
  const esCordobaCapital = nombreNormalizado === 'cordoba'
    && (!provinciaNormalizada || provinciaNormalizada === 'cordoba');
  const nombreVisible = esCordobaCapital ? t('locality.cordobaCapital') : localidad.nombre;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible || (localidad.provincia
        ? t('locality.select').replace('{name}', nombreVisible).replace('{province}', localidad.provincia)
        : t('locality.selectName').replace('{name}', nombreVisible))}
      onPress={onPress}
      style={({ pressed }) => [styles.fila, pressed && styles.presionada]}
    >
      <View style={styles.icono}>
        <Icono nombre={icono} tamano={17} color={colors.primaryAction} />
      </View>
      <View style={styles.contenido}>
        <NombreCoincidente nombre={nombreVisible} consulta={consulta} />
        {localidad.provincia && normalizar(localidad.nombre) !== normalizar(localidad.provincia) ? (
          <Text style={styles.provincia}>{localidad.provincia}</Text>
        ) : null}
      </View>
      <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fila: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.handle,
  },
  presionada: { backgroundColor: colors.primarySoft },
  icono: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contenido: { flex: 1, minWidth: 0 },
  nombre: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '700' },
  provincia: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 },
  coincidencia: { color: colors.ink, fontWeight: '700' },
});
