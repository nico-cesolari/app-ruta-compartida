// Archivo: mobile/src/presentation/components/ConfirmacionPrevencionViaje.tsx
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import type { ConfirmacionPrevencionViajeDto } from '../../data/datasources/ViajesApi';

interface RequisitoPrevencion {
  id: keyof ConfirmacionPrevencionViajeDto;
  titulo: string;
  detalle: string;
}

const REQUISITOS: RequisitoPrevencion[] = [
  {
    id: 'cinturones',
    titulo: 'Cinturones abrochados',
    detalle: 'Todos los ocupantes deben viajar con su cinturón correctamente colocado durante todo el recorrido.',
  },
  {
    id: 'documentacion',
    titulo: 'Documentación vigente',
    detalle: 'Llevá DNI, licencia de conducir vigente, cédula del vehículo y seguro obligatorio. Tené la RTO/VTV al día cuando corresponda y la autorización necesaria si conducís un vehículo ajeno.',
  },
  {
    id: 'luces',
    titulo: 'Luces bajas encendidas',
    detalle: 'En rutas de Córdoba, circulá con las luces bajas encendidas también durante el día y verificá que funcionen.',
  },
  {
    id: 'alcohol',
    titulo: 'Alcohol cero y conducción responsable',
    detalle: 'En Córdoba rige alcohol cero. No conduzcas bajo efectos de drogas ni medicamentos que afecten la atención o los reflejos.',
  },
  {
    id: 'menores',
    titulo: 'Protección de menores',
    detalle: 'Los menores deben viajar en las plazas habilitadas y con el sistema de retención infantil adecuado a su talla y a la normativa vigente.',
  },
  {
    id: 'capacidad',
    titulo: 'Plazas y equipaje seguros',
    detalle: 'No superes la capacidad habilitada del vehículo. Acomodá el equipaje sin obstruir la visión ni comprometer a los pasajeros.',
  },
  {
    id: 'velocidad',
    titulo: 'Velocidad y maniobras permitidas',
    detalle: 'Respetá los límites señalizados y adaptá la velocidad a la lluvia, niebla y estado del camino. No adelantes en curvas, cruces, puentes, pendientes sin visibilidad ni donde la señalización lo prohíba; nunca cruces doble línea amarilla.',
  },
  {
    id: 'atencion',
    titulo: 'Atención al camino',
    detalle: 'No manipules el celular ni uses auriculares mientras conducís. Mantené distancia de seguridad, descansá antes de salir y detenete en un lugar permitido y seguro si estás cansado o necesitás atender algo.',
  },
  {
    id: 'vehiculo',
    titulo: 'Vehículo en condiciones',
    detalle: 'Antes de salir, revisá neumáticos, frenos, espejos, luces, limpiaparabrisas, matafuego y balizas portátiles. Asegurá puertas y equipaje, consultá el clima y no continúes si el vehículo presenta una falla que comprometa la seguridad.',
  },
];

interface Props {
  visible: boolean;
  loading: boolean;
  onCancelar: () => void;
  onConfirmar: (prevencion: ConfirmacionPrevencionViajeDto) => Promise<boolean>;
}

/** Confirmación obligatoria del conductor antes de habilitar el inicio del recorrido. */
export function ConfirmacionPrevencionViaje({
  visible,
  loading,
  onCancelar,
  onConfirmar,
}: Props) {
  const { height } = useWindowDimensions();
  const [marcados, setMarcados] = useState<Set<keyof ConfirmacionPrevencionViajeDto>>(() => new Set());
  const todosConfirmados = REQUISITOS.every(item => marcados.has(item.id));

  useEffect(() => {
    if (visible) setMarcados(new Set());
  }, [visible]);

  const alternar = (id: keyof ConfirmacionPrevencionViajeDto) => {
    setMarcados(actual => {
      const siguiente = new Set(actual);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={loading ? undefined : onCancelar}
    >
      <View style={estilos.overlay}>
        <View style={[estilos.panel, { maxHeight: height * 0.9 }]}>
          <View style={estilos.cabecera}>
            <View style={estilos.iconoCabecera}>
              <Icono nombre="shield" tamano={23} color={colors.primaryDark} />
            </View>
            <View style={estilos.cabeceraTextos}>
              <Text style={estilos.titulo}>Prevención antes de salir</Text>
              <Text style={estilos.subtitulo}>Revisá estas condiciones antes de iniciar el viaje.</Text>
            </View>
          </View>

          <View style={estilos.avisoLegal}>
            <Icono nombre="info" tamano={16} color={colors.primaryDark} />
            <Text style={estilos.avisoLegalTexto}>
              Este control ayuda a recordar las reglas de seguridad vial. No reemplaza las obligaciones legales ni la revisión del vehículo.
            </Text>
          </View>

          <ScrollView
            style={estilos.lista}
            contentContainerStyle={estilos.listaContenido}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
          >
            {REQUISITOS.map((item, indice) => {
              const seleccionado = marcados.has(item.id);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: seleccionado }}
                  accessibilityLabel={item.titulo + '. ' + item.detalle}
                  onPress={() => alternar(item.id)}
                  disabled={loading}
                  style={({ pressed }) => [
                    estilos.requisito,
                    seleccionado && estilos.requisitoSeleccionado,
                    pressed && estilos.requisitoPresionado,
                  ]}
                >
                  <View style={[estilos.casilla, seleccionado && estilos.casillaSeleccionada]}>
                    {seleccionado ? <Icono nombre="check" tamano={15} color={colors.onPrimary} /> : null}
                  </View>
                  <View style={estilos.requisitoTexto}>
                    <Text style={estilos.requisitoTitulo}>{indice + 1}. {item.titulo}</Text>
                    <Text style={estilos.requisitoDetalle}>{item.detalle}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={estilos.pie}>
            <Text style={estilos.progreso}>
              {marcados.size} de {REQUISITOS.length} verificaciones completadas
            </Text>
            <View style={estilos.acciones}>
              <Pressable
                accessibilityRole="button"
                onPress={onCancelar}
                disabled={loading}
                style={estilos.botonCancelar}
              >
                <Text style={estilos.botonCancelarTexto}>Revisar después</Text>
              </Pressable>
              <View style={estilos.botonConfirmar}>
                <BotonAccion
                  label="Confirmar y comenzar"
                  variante="principal"
                  cargando={loading}
                  disabled={!todosConfirmados || loading}
                  leadingIcon={<Icono nombre="shield" tamano={16} color={colors.onPrimary} />}
                  onPress={() => {
                    const confirmacion: ConfirmacionPrevencionViajeDto = {
                      cinturones: marcados.has('cinturones'),
                      documentacion: marcados.has('documentacion'),
                      luces: marcados.has('luces'),
                      alcohol: marcados.has('alcohol'),
                      menores: marcados.has('menores'),
                      capacidad: marcados.has('capacidad'),
                      velocidad: marcados.has('velocidad'),
                      atencion: marcados.has('atencion'),
                      vehiculo: marcados.has('vehiculo'),
                    };
                    void onConfirmar(confirmacion);
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = {
  overlay: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingVertical: 22,
    backgroundColor: 'rgba(15, 27, 61, 0.5)',
  },
  panel: {
    width: '100%' as const,
    maxWidth: 560,
    flexShrink: 1,
    borderRadius: 24,
    padding: 18,
    backgroundColor: colors.sheetBackground,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  cabecera: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, marginBottom: 14 },
  iconoCabecera: { width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center' as const, justifyContent: 'center' as const },
  cabeceraTextos: { flex: 1, minWidth: 0 },
  titulo: { color: colors.ink, fontSize: 19, lineHeight: 24, fontWeight: '800' as const, letterSpacing: -0.35 },
  subtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  avisoLegal: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 8, padding: 11, borderRadius: 12, backgroundColor: colors.primarySoft, marginBottom: 10 },
  avisoLegalTexto: { flex: 1, color: colors.primaryDark, fontSize: 11, lineHeight: 16 },
  lista: { flexShrink: 1, minHeight: 0 },
  listaContenido: { paddingBottom: 6, gap: 8 },
  requisito: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: 11, padding: 12, borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  requisitoSeleccionado: { borderColor: colors.success, backgroundColor: colors.successBg },
  requisitoPresionado: { opacity: 0.82 },
  casilla: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center' as const, justifyContent: 'center' as const, marginTop: 1 },
  casillaSeleccionada: { backgroundColor: colors.success, borderColor: colors.success },
  requisitoTexto: { flex: 1, minWidth: 0 },
  requisitoTitulo: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' as const },
  requisitoDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  pie: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  progreso: { color: colors.textMuted, fontSize: 11, fontWeight: '700' as const, marginBottom: 9 },
  acciones: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 9 },
  botonCancelar: { minHeight: 46, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.background },
  botonCancelarTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' as const },
  botonConfirmar: { flex: 1, minWidth: 0 },
};
