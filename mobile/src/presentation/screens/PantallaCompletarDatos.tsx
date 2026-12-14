// Archivo: mobile/src/presentation/screens/PantallaCompletarDatos.tsx
/** Solicita y valida los datos personales necesarios para completar una cuenta. */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import {
  fechaNacimientoVisibleAISO,
  formatearFechaNacimientoVisible,
  calcularEdadDesdeISO,
  edadPermitidaParaUsarLaApp,
} from '../../core/utils/fechaNacimiento';

import { IndicadorProgresoRegistro } from '../components/auth/IndicadorProgresoRegistro';
import { Icono, type NombreIcono } from '../components/Icono';
import { ErrorBanner } from '../components/errors/BannerError';
import { LogoPin } from '../components/marca/LogoPin';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { normalizarNombrePersona } from '../utils/PerfilEdicion';
import { TerminosCheck } from '../components/auth/TerminosCheck';
import { TerminosModal } from '../components/auth/TerminosModal';

const PALETA = {
  naranja: '#B45309',
  fondo: '#F5F7FB',
  titulo: '#121C3D',
  secundario: '#5F6B80',
  campo: '#FFFFFF',
  borde: '#D9DEE8',
  placeholder: '#929BAD',
  correcto: '#15803D',
  error: '#B91C1C',
  progreso: '#E3E7EF',
};

const PATRON_NOMBRE =
  /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;

export interface DatosPersonalesFormulario {
  nombre: string;
  fechaNacimiento: string;
  aceptaTerminos: true;
}

interface Props {
  nombreInicial?: string;
  fechaNacimientoInicial?: string;
  urlPoliticaPrivacidad?: string;
  tipoRegistro?: 'correo' | 'social' | 'perfil';
  pasoInicial?: number;
  onContinuar: (datos: DatosPersonalesFormulario) => Promise<void>;
  onVolver?: () => void;
}

interface CampoDatoProps {
  etiqueta: string;
  icono: NombreIcono;
  placeholder: string;
  valor: string;
  ayuda: string;
  error?: string;
  valido: boolean;
  editable: boolean;
  maxLength: number;
  onFocusCampo?: () => void;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  keyboardType?: TextInputProps['keyboardType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  inputRef?: React.Ref<TextInput>;
  onChangeText: (valor: string) => void;
  onBlur: () => void;
  onSubmitEditing?: () => void;
}

/** Comprueba que el nombre use únicamente caracteres personales permitidos. */
function esNombreValido(valor: string): boolean {
  const normalizado = normalizarNombrePersona(valor);
  return normalizado.length > 0 && PATRON_NOMBRE.test(normalizado);
}

/** Devuelve el motivo por el que una fecha todavía no es válida. */
function obtenerErrorFecha(
  fecha: string,
  fechaISO: string | null,
  edad: number | null,
): string {
  if (!fecha) return 'Ingresá tu fecha de nacimiento.';
  if (fecha.length < 10) return 'Completá la fecha en formato DD/MM/AAAA.';
  if (!fechaISO) return 'La fecha no existe o está en el futuro.';
  if (edad !== null && edad < 16) {
    return 'Todavía no podés registrarte: el mínimo es 16 años';
  }

  return 'Ingresá una fecha de nacimiento válida.';
}

/** Indica si el teclado está abierto. */
function useTecladoVisible(): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const mostrar = Keyboard.addListener(
      ios ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setVisible(true),
    );
    const ocultar = Keyboard.addListener(
      ios ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setVisible(false),
    );

    return () => { mostrar.remove(); ocultar.remove(); };
  }, []);

  return visible;
}

/** Renderiza un campo con sus estados visuales y su mensaje accesible. */
function CampoDato({
  etiqueta,
  icono,
  placeholder,
  valor,
  ayuda,
  error,
  valido,
  editable,
  maxLength,
  autoCapitalize = 'none',
  keyboardType = 'default',
  returnKeyType = 'next',
  inputRef,
  onChangeText,
  onBlur,
  onSubmitEditing,
  onFocusCampo,
}: CampoDatoProps) {
  const [enfocado, setEnfocado] = useState(false);

  const colorBorde = enfocado
    ? PALETA.naranja
    : error
      ? PALETA.error
      : valido
        ? PALETA.correcto
        : PALETA.borde;

  return (
    <View style={styles.grupoCampo}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>

      <View
        style={[
          styles.cajaCampo,
          {
            borderColor: colorBorde,
            borderWidth: enfocado ? 2 : 1,
          },
        ]}
      >
        <Icono nombre={icono} tamano={20} color={PALETA.secundario} />

        <TextInput
          ref={inputRef}
          value={valor}
          editable={editable}
          maxLength={maxLength}
          placeholder={placeholder}
          placeholderTextColor={PALETA.placeholder}
          keyboardType={keyboardType}
          returnKeyType={returnKeyType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          spellCheck={false}
          importantForAutofill="no"
          textContentType={Platform.OS === 'ios' ? 'none' : undefined}
          autoComplete={Platform.OS === 'android' ? 'off' : undefined}
          selectionColor={PALETA.naranja}
          underlineColorAndroid="transparent"
          accessibilityLabel={etiqueta}
          accessibilityHint={error ?? ayuda}
          onChangeText={onChangeText}
          onFocus={() => {
            setEnfocado(true);
            onFocusCampo?.();
          }}
          onBlur={() => {
            setEnfocado(false);
            onBlur();
          }}
          onSubmitEditing={onSubmitEditing}
          style={styles.input}
        />

        {valido && !enfocado ? (
          <Icono nombre="check-circle" tamano={21} color={PALETA.correcto} />
        ) : null}
      </View>

      {error ? (
        <View style={styles.mensajeError}>
          <Icono nombre="alert-circle" tamano={15} color={PALETA.error} />
          <Text style={styles.textoError} accessibilityLiveRegion="polite">
            {error}
          </Text>
        </View>
      ) : ayuda ? (
        <Text style={styles.ayuda}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

export function CompletarDatosScreen({
  tipoRegistro = 'correo',
  pasoInicial = 1,
  onContinuar,
  onVolver,
}: Props) {
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [fecha, setFecha] = useState('');
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const tecladoVisible = useTecladoVisible();

  const [tocados, setTocados] = useState({
    nombres: false,
    apellidos: false,
    fecha: false,
  });

  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [documentoLegal, setDocumentoLegal] = useState<
    'terminos' | 'privacidad' | null
  >(null);

  const [pasoActual, setPasoActual] = useState(pasoInicial);

  const totalPasos = tipoRegistro === 'correo'
    ? 3
    : tipoRegistro === 'social' ? 2 : 1;

  const etiquetaPaso = tipoRegistro === 'social' && pasoActual === 2
    ? 'Vinculación de cuenta'
    : 'Datos personales';

  const apellidoInputRef = useRef<TextInput>(null);
  const fechaInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  const posiciones = useRef({ seccion: 0, formulario: 0 });

  /** Sube lo justo para que "Nombre(s)" quede arriba de todo y se vea la fecha. */
  function llevarFechaAVista() {
    setTimeout(() => {
      const { seccion, formulario } = posiciones.current;
      scrollRef.current?.scrollTo({
        y: Math.max(0, seccion + formulario - 8),
        animated: true,
      });
    }, 300);
  }

  const nombresNormalizados = normalizarNombrePersona(nombres);
  const apellidosNormalizados = normalizarNombrePersona(apellidos);

  const nombreCompleto = normalizarNombrePersona(
    `${nombresNormalizados} ${apellidosNormalizados}`,
  );

  const nombresValidos = esNombreValido(nombresNormalizados);
  const apellidosValidos = esNombreValido(apellidosNormalizados);
  const nombreCompletoValido = nombreCompleto.length <= 80;

  const fechaISO = useMemo(
    () => fechaNacimientoVisibleAISO(fecha),
    [fecha],
  );

  const edad = useMemo(
    () => calcularEdadDesdeISO(fechaISO),
    [fechaISO],
  );

  const fechaValida = Boolean(
    fechaISO && edadPermitidaParaUsarLaApp(fechaISO),
  );

  const formularioValido =
    nombresValidos
    && apellidosValidos
    && nombreCompletoValido
    && fechaValida
    && aceptaTerminos;

  const errorNombres = tocados.nombres
    ? nombresValidos
      ? undefined
      : nombresNormalizados
        ? 'Usá solamente letras, tildes, espacios, apóstrofes o guiones.'
        : 'Ingresá tu nombre.'
    : undefined;

  const errorApellidos = tocados.apellidos
    ? !apellidosValidos
      ? apellidosNormalizados
        ? 'Usá solamente letras, tildes, espacios, apóstrofes o guiones.'
        : 'Ingresá tu apellido.'
      : !nombreCompletoValido
        ? 'El nombre completo no puede superar los 80 caracteres.'
        : undefined
    : undefined;

  const errorFecha = tocados.fecha && !fechaValida
    ? obtenerErrorFecha(fecha, fechaISO, edad)
    : undefined;

  /** Marca los campos y evita avanzar con información incompleta. */
  async function continuar() {
    setTocados({
      nombres: true,
      apellidos: true,
      fecha: true,
    });

    if (guardando || !formularioValido) return;

    setGuardando(true);
    setErrorGeneral(null);

    if (tipoRegistro === 'social') {
      setPasoActual(2);
    }

    try {
      await onContinuar({
        nombre: nombreCompleto,
        fechaNacimiento: fechaISO as string,
        aceptaTerminos: true,
      });
    } catch (error) {
      setPasoActual(pasoInicial);
      setErrorGeneral(
        error instanceof Error
          ? error.message
          : 'No pudimos guardar tus datos. Intentá nuevamente.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ScreenContainer edges={['top', 'left', 'right']} sinPadding>
      <View style={styles.pantalla}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.contenido,
            tecladoVisible && styles.contenidoConTeclado,
          ]}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Todo el formulario ocupa su espacio normal. */}
          <View
            style={[
              styles.seccionFormulario,
              tecladoVisible && styles.seccionSinCrecer,
            ]}
            onLayout={e => {
              posiciones.current.seccion = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.encabezado}>
              {onVolver ? (
                <Pressable
                  onPress={onVolver}
                  disabled={guardando}
                  accessibilityRole="button"
                  accessibilityLabel="Volver"
                  style={styles.botonVolver}
                >
                  <Icono nombre="chevron-left" tamano={22} color={PALETA.titulo} />
                  <Text style={styles.textoVolver}>Volver</Text>
                </Pressable>
              ) : (
                <View style={styles.espacioEncabezado} />
              )}
            </View>

            <IndicadorProgresoRegistro
              pasoActual={pasoActual}
              totalPasos={totalPasos}
              etiqueta={etiquetaPaso}
            />

            <View style={styles.marca}>
              <LogoPin tamano={56} />
              <Text style={styles.titulo}>Completá tus datos</Text>
              <Text style={styles.descripcion}>
                Como figuran en tu DNI.
              </Text>
            </View>

            {errorGeneral ? (
              <ErrorBanner
                mensaje={errorGeneral}
                onCerrar={() => setErrorGeneral(null)}
              />
            ) : null}

            <View
              style={styles.formulario}
              onLayout={e => {
                posiciones.current.formulario = e.nativeEvent.layout.y;
              }}
            >
              <CampoDato
                etiqueta="Nombre(s)"
                icono="user"
                placeholder="Ej. Benjamín"
                valor={nombres}
                ayuda=""
                error={errorNombres}
                valido={nombresValidos}
                editable={!guardando}
                maxLength={80}
                autoCapitalize="words"
                onChangeText={valor => {
                  setNombres(valor);
                  setErrorGeneral(null);
                }}
                onBlur={() => setTocados(actual => ({ ...actual, nombres: true }))}
                onSubmitEditing={() => apellidoInputRef.current?.focus()}
              />

              <CampoDato
                inputRef={apellidoInputRef}
                etiqueta="Apellido(s)"
                icono="users"
                placeholder="Ej. González"
                valor={apellidos}
                ayuda=""
                error={errorApellidos}
                valido={apellidosValidos && nombreCompletoValido}
                editable={!guardando}
                maxLength={80}
                autoCapitalize="words"
                onChangeText={valor => {
                  setApellidos(valor);
                  setErrorGeneral(null);
                }}
                onBlur={() => setTocados(actual => ({ ...actual, apellidos: true }))}
                onSubmitEditing={() => fechaInputRef.current?.focus()}
              />

              <CampoDato
                inputRef={fechaInputRef}
                etiqueta="Fecha de nacimiento"
                icono="calendar"
                placeholder="DD/MM/AAAA"
                valor={fecha}
                ayuda="Tenés que tener al menos 16 años."
                error={errorFecha}
                valido={fechaValida}
                editable={!guardando}
                maxLength={10}
                keyboardType="number-pad"
                returnKeyType="done"
                onChangeText={valor => {
                  setFecha(formatearFechaNacimientoVisible(valor));
                  setErrorGeneral(null);
                }}
                onBlur={() => setTocados(actual => ({ ...actual, fecha: true }))}
                onSubmitEditing={continuar}
                onFocusCampo={llevarFechaAVista}
              />

              <TerminosCheck
                aceptado={aceptaTerminos}
                onCambiar={setAceptaTerminos}
                onVerTerminos={() => setDocumentoLegal('terminos')}
              />
            </View>
          </View>

          {/* El pie es el último bloque del contenido, no una capa superpuesta. */}
          <View style={styles.pie}>
            <PrimaryButton
              titulo="Continuar"
              onPress={continuar}
              cargando={guardando}
              deshabilitado={!formularioValido || guardando}
              anchoCompleto
              accessibilityHint="Continúa cuando todos tus datos personales son válidos."
              style={styles.botonContinuar}
              labelStyle={styles.textoBoton}
            />

            <View style={styles.legal}>
              <Text style={styles.textoLegal}>Consultá nuestra </Text>
              <Pressable
                onPress={() => setDocumentoLegal('privacidad')}
                accessibilityRole="link"
                accessibilityLabel="Política de privacidad"
                style={styles.enlacePrivacidad}
              >
                <Text style={styles.textoPrivacidad}>
                  Política de privacidad
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>

      <TerminosModal
        visible={documentoLegal !== null}
        modo={documentoLegal ?? 'terminos'}
        onCerrar={() => setDocumentoLegal(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    minHeight: 0,
    backgroundColor: PALETA.fondo,
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 34,
  },
  contenidoConTeclado: {
    flexGrow: 0,
  },
  seccionFormulario: {
    flexGrow: 1,
  },
  seccionSinCrecer: {
    flexGrow: 0,
  },
  encabezado: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  botonVolver: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 12,
  },
  textoVolver: {
    color: PALETA.titulo,
    fontSize: 15,
    fontWeight: '600',
  },
  espacioEncabezado: {
    width: 48,
    height: 48,
  },
  marca: {
    alignItems: 'center',
    marginBottom: 32,
  },
  titulo: {
    color: PALETA.titulo,
    fontSize: 28,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginTop: 16,
  },
  descripcion: {
    color: PALETA.secundario,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 6,
  },
  formulario: {
    marginTop: -15,
    width: '100%',
  },
  grupoCampo: {
    marginBottom: 12,
  },
  etiqueta: {
    color: PALETA.titulo,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  cajaCampo: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: PALETA.campo,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingVertical: 0,
    color: PALETA.titulo,
    fontSize: 16,
    fontWeight: '400',
  },
  ayuda: {
    color: PALETA.secundario,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  mensajeError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 6,
  },
  textoError: {
    flex: 1,
    color: PALETA.error,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  pie: {
    paddingTop: 24,
    paddingBottom: 8,
    backgroundColor: PALETA.fondo,
  },
  botonContinuar: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: PALETA.naranja,
  },
  textoBoton: {
    fontSize: 16,
    fontWeight: '700',
  },
  legal: {
    minHeight: 48,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoLegal: {
    color: PALETA.secundario,
    fontSize: 12,
  },
  enlacePrivacidad: {
    minHeight: 48,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 4,
  },
  textoPrivacidad: {
    color: PALETA.naranja,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});