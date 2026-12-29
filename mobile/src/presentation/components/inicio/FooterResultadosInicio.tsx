// Archivo: mobile/src/presentation/components/inicio/FooterResultadosInicio.tsx
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';

interface Props {
  visible: boolean;
  cargandoMas: boolean;
  errorCargaMas: boolean;
  onReintentar: () => void;
  cantidadPaginas: number;
  hayMas: boolean;
  primerViaje: number;
  ultimoViaje: number;
  viajesCargados: number;
  paginaActual: number;
  paginasVisibles: number[];
  onCambiarPagina: (pagina: number) => void;
}

/** Indicadores y paginación al pie de los resultados de búsqueda. */
export function FooterResultadosInicio({
  visible, cargandoMas, errorCargaMas, onReintentar, cantidadPaginas, hayMas,
  primerViaje, ultimoViaje, viajesCargados, paginaActual, paginasVisibles, onCambiarPagina,
}: Props) {
  return (
                <View>
                  {visible && cargandoMas ? (
                    <View style={{
                      paddingVertical: spacing.md,
                      flexDirection: 'row',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: spacing.sm,
                    }}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                        Cargando más viajes…
                      </Text>
                    </View>
                  ) : null}
                  {visible && errorCargaMas ? (
                    <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                      <BotonAccion
                        label="No pudimos cargar más viajes. Reintentar"
                        onPress={() => { void onReintentar(); }}
                        variante="secundario"
                        anchoCompleto
                      />
                    </View>
                  ) : null}
                  {visible && (cantidadPaginas > 1 || hayMas) ? (
                    <View style={{
                      marginHorizontal: spacing.md,
                      marginTop: spacing.sm,
                      marginBottom: spacing.md,
                      padding: spacing.sm,
                      borderRadius: radius.lg,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      gap: spacing.sm,
                    }}>
                      <Text style={{
                        color: colors.textMuted,
                        fontSize: 11,
                        lineHeight: 16,
                        fontWeight: '600',
                        textAlign: 'center',
                      }}>
                        Mostrando {primerViaje}–{ultimoViaje} de {viajesCargados} viajes cargados
                      </Text>
                      <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: spacing.xs,
                        flexWrap: 'wrap',
                      }}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Ir a la página anterior de viajes"
                          accessibilityState={{ disabled: paginaActual === 1 }}
                          disabled={paginaActual === 1 || cargandoMas}
                          onPress={() => { void onCambiarPagina(paginaActual - 1); }}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: radius.md,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: paginaActual === 1 ? colors.background : colors.primarySoft,
                            opacity: paginaActual === 1 || cargandoMas ? 0.45 : 1,
                          }}
                        >
                          <Icono nombre="chevron-left" tamano={17} color={colors.primaryDark} />
                        </Pressable>
                        {paginasVisibles.map(pagina => {
                          const seleccionada = pagina === paginaActual;
                          return (
                            <Pressable
                              key={pagina}
                              accessibilityRole="button"
                              accessibilityLabel={`Ir a la página ${pagina} de viajes`}
                              accessibilityState={{ selected: seleccionada }}
                              disabled={cargandoMas}
                              onPress={() => { void onCambiarPagina(pagina); }}
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: radius.md,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: seleccionada ? colors.primaryAction : colors.background,
                                borderWidth: 1,
                                borderColor: seleccionada ? colors.primaryAction : colors.border,
                                opacity: cargandoMas ? 0.55 : 1,
                              }}
                            >
                              <Text style={{
                                color: seleccionada ? colors.onPrimary : colors.ink,
                                fontSize: 12,
                                fontWeight: '800',
                                fontVariant: ['tabular-nums'],
                              }}>
                                {pagina}
                              </Text>
                            </Pressable>
                          );
                        })}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Ir a la página siguiente de viajes"
                          accessibilityState={{
                            disabled: paginaActual === cantidadPaginas && !hayMas,
                          }}
                          disabled={(paginaActual === cantidadPaginas && !hayMas) || cargandoMas}
                          onPress={() => { void onCambiarPagina(paginaActual + 1); }}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: radius.md,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: paginaActual === cantidadPaginas && !hayMas
                              ? colors.background
                              : colors.primarySoft,
                            opacity: paginaActual === cantidadPaginas && !hayMas ? 0.45 : 1,
                          }}
                        >
                          <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
                        </Pressable>
                      </View>
                      <Text style={{
                        color: colors.textMuted,
                        fontSize: 11,
                        lineHeight: 14,
                        textAlign: 'center',
                      }}>
                        {hayMas ? `Página ${paginaActual} · hay más viajes` : `Página ${paginaActual} de ${cantidadPaginas}`}
                      </Text>
                    </View>
                  ) : null}
                </View>
  );
}
