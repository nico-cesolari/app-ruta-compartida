// Archivo: mobile/src/presentation/components/GestionVehiculosConductor.tsx
/** Gestiona la flota del conductor: alta, edición y baja lógica. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ManijaPanelInferior } from './ManijaPanelInferior';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../core/theme/theme';
import type { TipoVehiculo, VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { BotonAccion } from './BotonAccion';
import { BotonVolver } from './BotonVolver';
import { DialogoAplicacion } from './DialogoAplicacion';
import { Icono } from './Icono';
import { SkeletonVehiculos } from './SkeletonContenido';
import { TarjetaVehiculoConductor } from './TarjetaVehiculoConductor';
import { formatearPatenteVehiculo } from '../utils/FormatearPatenteVehiculo';
import { IconoVehiculo } from './IconoVehiculo';
import { styles } from './GestionVehiculosConductor.styles';
import {
  obtenerSugerenciasModelos,
  separarMarcaModelo,
} from '../utils/CatalogoVehiculos';
import type { useServiciosVehiculosConductor } from '../hooks/useServiciosVehiculosConductor';
import { hayCambiosFormularioVehiculo } from '../utils/FormularioVehiculo';

type Servicios = ReturnType<typeof useServiciosVehiculosConductor>;

interface Props {
  servicios: Servicios;
  puedeAsociar: boolean;
  /** Notifica cambios en la flota para sincronizar el selector de publicación. */
  onFlotaCambiada?: (vehiculo?: VehiculoConductorDto) => void;
  /** Presenta la flota como una lista limpia con acciones dentro del detalle. */
  disenoLista?: boolean;
  /** En publicación, cada fila ofrece una acción directa para elegir el vehículo. */
  modoSeleccion?: boolean;
  onSeleccionarVehiculo?: (vehiculo: VehiculoConductorDto) => void;
}

interface CamposVehiculo {
  marca: string;
  modelo: string;
  version: string;
  identificacionLegada: string | null;
  tipoVehiculo: TipoVehiculo;
  asientosPasajeros: string;
  anio: string;
  patente: string;
  color: string;
  fotoActual: string | null;
  fotoNueva: string | null;
}

const CAMPOS_VACIOS: CamposVehiculo = {
  marca: '',
  modelo: '',
  version: '',
  identificacionLegada: null,
  tipoVehiculo: 'auto',
  asientosPasajeros: '4',
  anio: String(new Date().getFullYear()),
  patente: '',
  color: '',
  fotoActual: null,
  fotoNueva: null,
};

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error. Intentá nuevamente.';
}

/** Sección autocontenida para la administración de vehículos del usuario autenticado. */
export function GestionVehiculosConductor({ servicios, puedeAsociar, onFlotaCambiada, disenoLista = false, modoSeleccion = false, onSeleccionarVehiculo }: Props) {
  const [vehiculos, setVehiculos] = useState<VehiculoConductorDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [vehiculoDetalle, setVehiculoDetalle] = useState<VehiculoConductorDto | null>(null);
  const [vehiculoEditando, setVehiculoEditando] = useState<VehiculoConductorDto | null>(null);
  const [campos, setCampos] = useState<CamposVehiculo>(CAMPOS_VACIOS);
  const [guardando, setGuardando] = useState(false);
  const [selectorTipoAbierto, setSelectorTipoAbierto] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [dialogoDescartarVisible, setDialogoDescartarVisible] = useState(false);
  const [busquedaFlota, setBusquedaFlota] = useState('');
  const montadoRef = useRef(false);
  const versionCargaRef = useRef(0);
  const guardandoRef = useRef(false);
  const actualizandoRef = useRef(false);
  const camposInicialesRef = useRef<CamposVehiculo>({ ...CAMPOS_VACIOS });

  const cargar = useCallback(async (silencioso = false) => {
    const version = ++versionCargaRef.current;
    if (montadoRef.current) {
      if (!silencioso) setCargando(true);
      setErrorCarga(null);
    }
    try {
      const lista = await servicios.listarVehiculosConductor();
      if (!montadoRef.current || version !== versionCargaRef.current) return;
      setVehiculos(lista);
    } catch (error) {
      if (!montadoRef.current || version !== versionCargaRef.current) return;
      setErrorCarga(mensajeError(error));
    } finally {
      if (montadoRef.current && version === versionCargaRef.current) {
        setCargando(false);
      }
    }
  }, [servicios]);

  useEffect(() => {
    montadoRef.current = true;
    void cargar();
    return () => {
      montadoRef.current = false;
      versionCargaRef.current += 1;
    };
  }, [cargar]);

  // Conserva el orden de la flota sin establecer jerarquías entre unidades.
  const activos = vehiculos
    .filter(vehiculo => vehiculo.estado === 'activo')
  const consultaFlota = busquedaFlota.trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR');
  const vehiculosFiltrados = consultaFlota
    ? activos.filter(vehiculo => [
      vehiculo.marca_modelo,
      vehiculo.patente,
      vehiculo.color ?? '',
      vehiculo.version ?? '',
      String(vehiculo.anio),
    ].some(valor => valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es-AR')
      .includes(consultaFlota)))
    : activos;
  const mostrarBusquedaFlota = activos.length > 2 || Boolean(busquedaFlota.trim());

  const abrirAlta = () => {
    if (!puedeAsociar) {
      Alert.alert(
        'Rol Conductor no habilitado',
        'Primero habilitá el rol Conductor desde Roles y permisos. Necesitás una licencia vigente y validada.',
      );
      return;
    }
    setVehiculoEditando(null);
    camposInicialesRef.current = { ...CAMPOS_VACIOS };
    setCampos({ ...CAMPOS_VACIOS });
    setErrorFormulario(null);
    setSelectorTipoAbierto(false);
    setModalVisible(true);
  };

  const abrirEdicion = (vehiculo: VehiculoConductorDto) => {
    setVehiculoEditando(vehiculo);
    const identidad = separarMarcaModelo(
      vehiculo.tipo_vehiculo,
      vehiculo.marca,
      vehiculo.modelo,
      vehiculo.marca_modelo,
    );
    const iniciales: CamposVehiculo = {
      ...identidad,
      version: vehiculo.version ?? '',
      tipoVehiculo: vehiculo.tipo_vehiculo,
      asientosPasajeros: String(Math.min(
        vehiculo.tipo_vehiculo === 'camion' ? 2 : 60,
        Math.max(1, Number(vehiculo.asientos_pasajeros) || 4),
      )),
      anio: String(vehiculo.anio),
      patente: vehiculo.patente,
      color: vehiculo.color ?? '',
      fotoActual: vehiculo.foto_vehiculo,
      fotoNueva: null,
    };
    camposInicialesRef.current = { ...iniciales };
    setCampos(iniciales);
    setErrorFormulario(null);
    setSelectorTipoAbierto(false);
    setModalVisible(true);
  };

  const finalizarCierreFormulario = () => {
    setDialogoDescartarVisible(false);
    setModalVisible(false);
    setVehiculoEditando(null);
    setCampos({ ...CAMPOS_VACIOS });
    camposInicialesRef.current = { ...CAMPOS_VACIOS };
    setErrorFormulario(null);
  };

  const cerrarFormulario = () => {
    if (guardandoRef.current) return;
    if (hayCambiosFormularioVehiculo(camposInicialesRef.current, campos)) {
      setDialogoDescartarVisible(true);
      return;
    }
    finalizarCierreFormulario();
  };

  const descartarCambiosFormulario = () => {
    if (guardandoRef.current) return;
    finalizarCierreFormulario();
  };

  const actualizarCampo = (campo: keyof CamposVehiculo, valor: string) => {
    setCampos(actuales => ({
      ...actuales,
      [campo]: valor,
      ...(campo === 'marca' || campo === 'modelo'
        ? { identificacionLegada: null }
        : {}),
    }));
    setErrorFormulario(null);
  };

  const cambiarCantidadAsientos = (delta: number) => {
    setCampos(actuales => {
      const minimo = 1;
      const maximo = actuales.tipoVehiculo === 'camion' ? 2 : 60;
      const actual = Math.max(
        minimo,
        Math.floor(Number(actuales.asientosPasajeros) || minimo),
      );
      const siguiente = Math.min(maximo, Math.max(minimo, actual + delta));
      return { ...actuales, asientosPasajeros: String(siguiente) };
    });
    setErrorFormulario(null);
  };

  const elegirFoto = async () => {
    try {
      const foto = await servicios.elegirFoto();
      if (foto) {
        setCampos(actuales => ({ ...actuales, fotoNueva: foto }));
        setErrorFormulario(null);
      }
    } catch (error) {
      Alert.alert('No se pudo elegir la foto', mensajeError(error));
    }
  };

  const validarDatosBasicos = (): boolean => {
    const marca = campos.marca.trim();
    const modelo = campos.modelo.trim();
    const identidadCompleta = Boolean(marca && modelo);
    const identidadLegadaValida = Boolean(
      vehiculoEditando && campos.identificacionLegada && !marca && !modelo,
    );
    const anio = Number(campos.anio);
    const asientosPasajeros = Number(campos.asientosPasajeros);
    const maximoAsientos = campos.tipoVehiculo === 'camion' ? 2 : 60;
    const patente = campos.patente.replace(/[^A-Z0-9]/g, '').toUpperCase();
    const patenteValida = /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(patente)
      || /^[A-Z]{3}\d{3}$/.test(patente);

    if (Boolean(marca) !== Boolean(modelo)) {
      setErrorFormulario('Completá tanto la marca como el modelo del vehículo.');
      return false;
    }
    if (!identidadCompleta && !identidadLegadaValida) {
      setErrorFormulario('Ingresá la marca y el modelo del vehículo.');
      return false;
    }
    if (identidadCompleta && (marca.length > 60 || modelo.length > 80 || (marca + ' ' + modelo).length > 100)) {
      setErrorFormulario('Revisá la marca y el modelo. La descripción no puede superar los 100 caracteres.');
      return false;
    }
    if (
      !Number.isInteger(asientosPasajeros)
      || asientosPasajeros < 1
      || asientosPasajeros > maximoAsientos
    ) {
      setErrorFormulario(
        campos.tipoVehiculo === 'camion'
          ? 'Un camión puede registrar hasta 2 asientos para pasajeros.'
          : 'Seleccioná una cantidad válida de asientos para pasajeros.',
      );
      return false;
    }
    if (!Number.isInteger(anio) || anio < 1970 || anio > new Date().getFullYear() + 1) {
      setErrorFormulario('Ingresá un año válido para el vehículo.');
      return false;
    }
    if (!patenteValida) {
      setErrorFormulario('Revisá la patente. Usá el formato argentino AB123CD o ABC123.');
      return false;
    }
    setErrorFormulario(null);
    return true;
  };

  const guardar = async () => {
    // Un ref bloquea el segundo toque antes de que React alcance a renderizar
    // el estado disabled del botón, evitando altas duplicadas y fotos huérfanas.
    if (guardandoRef.current) return;
    if (!vehiculoEditando && !puedeAsociar) {
      setErrorFormulario('Primero habilitá el rol Conductor para asociar un vehículo.');
      return;
    }
    if (!validarDatosBasicos()) {
      return;
    }
    if (!vehiculoEditando && !campos.fotoNueva) {
      setErrorFormulario('Agregá una foto clara del vehículo para completar la asociación.');
      return;
    }
    setErrorFormulario(null);
    const marca = campos.marca.trim();
    const modelo = campos.modelo.trim();
    const marcaModelo = marca && modelo
      ? marca + ' ' + modelo
      : campos.identificacionLegada ?? '';
    const anio = Number(campos.anio);
    const patente = campos.patente.replace(/[^A-Z0-9]/g, '').toUpperCase();
    guardandoRef.current = true;
    setGuardando(true);
    const datos = {
      marca_modelo: marcaModelo,
      marca: marca && modelo ? marca : null,
      modelo: marca && modelo ? modelo : null,
      version: campos.version.trim() || null,
      tipo_vehiculo: campos.tipoVehiculo,
      asientos_pasajeros: Number(campos.asientosPasajeros),
      anio,
      patente,
      color: campos.color.trim(),
    };
    try {
      let vehiculoGuardado: VehiculoConductorDto;
      if (vehiculoEditando) {
        vehiculoGuardado = await servicios.actualizarVehiculoConductor(vehiculoEditando.id, {
          ...datos,
          revision: vehiculoEditando.revision,
          ...(campos.fotoNueva ? { foto_vehiculo: campos.fotoNueva } : {}),
        });
        Alert.alert('Vehículo actualizado', 'Los cambios se guardaron correctamente.');
      } else {
        vehiculoGuardado = await servicios.crearVehiculoConductor({
          ...datos,
          foto_vehiculo: campos.fotoNueva as string,
        });
        Alert.alert('Vehículo asociado', 'Ya podés seleccionarlo al publicar un viaje.');
      }
      onFlotaCambiada?.(vehiculoGuardado);
      setModalVisible(false);
      setVehiculoEditando(null);
      setCampos(CAMPOS_VACIOS);
      setBusquedaFlota('');
      setErrorFormulario(null);
      await cargar();
    } catch (error) {
      // El formulario permanece abierto y conserva los campos para corregir
      // conflictos de patente, revisión o errores temporales de red.
      setErrorFormulario(mensajeError(error));
    } finally {
      guardandoRef.current = false;
      if (montadoRef.current) setGuardando(false);
    }
  };

  const confirmarBaja = (vehiculo: VehiculoConductorDto) => {
    Alert.alert(
      'Dar de baja el vehículo',
      `¿Querés quitar ${vehiculo.marca_modelo} (${vehiculo.patente}) de tus vehículos activos? Los viajes históricos conservarán sus datos.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Dar de baja',
          style: 'destructive',
          onPress: () => { void ejecutarBaja(vehiculo); },
        },
      ],
    );
  };

  const ejecutarBaja = async (vehiculo: VehiculoConductorDto) => {
    if (actualizandoRef.current) return;
    actualizandoRef.current = true;
    setActualizando(true);
    try {
      await servicios.darDeBajaVehiculoConductor(vehiculo.id);
      onFlotaCambiada?.();
      await cargar(true);
    } catch (error) {
      Alert.alert('No se pudo dar de baja', mensajeError(error));
    } finally {
      actualizandoRef.current = false;
      if (montadoRef.current) setActualizando(false);
    }
  };

  const renderVehiculo = (vehiculo: VehiculoConductorDto) => (
    <TarjetaVehiculoConductor
      key={vehiculo.id}
      vehiculo={vehiculo}
      disenoLista={disenoLista}
      modoSeleccion={modoSeleccion}
      actualizando={actualizando}
      onSeleccionar={onSeleccionarVehiculo}
      onAbrirDetalle={setVehiculoDetalle}
      onEditar={abrirEdicion}
      onDarDeBaja={confirmarBaja}
    />
  );

  return (
    <View style={disenoLista ? styles.contenedorLista : styles.contenedor}>
      {disenoLista ? (
        <View style={styles.listaVehiculosNueva}>
          {!modoSeleccion ? (
            <View style={styles.encabezado}>
              <View style={styles.encabezadoTextos}>
                <Text style={styles.tituloSeccion}>Vehículos</Text>
                <Text style={styles.subtituloSeccion}>
                  Carga tu vehículo para poder publicar viajes.
                </Text>
              </View>
            </View>
          ) : null}
          {mostrarBusquedaFlota ? (
            <View style={styles.busquedaFlota}>
              <Icono nombre="search" tamano={17} color={colors.textMuted} />
              <TextInput
                value={busquedaFlota}
                onChangeText={setBusquedaFlota}
                placeholder="Modelo, patente, color o año"
                placeholderTextColor={colors.textMuted}
                style={styles.inputBusquedaFlota}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="search"
                maxLength={60}
                accessibilityLabel="Buscar vehículo por modelo, patente, color o año"
              />
              {busquedaFlota.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de vehículos" hitSlop={8} onPress={() => setBusquedaFlota('')} style={styles.limpiarBusquedaFlota}>
                  <Icono nombre="x-circle" tamano={17} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {cargando ? (
            <SkeletonVehiculos cantidad={2} />
          ) : errorCarga && vehiculos.length === 0 ? (
            <View style={styles.estadoLista}>
              <Text style={styles.textoEstadoLista}>{errorCarga}</Text>
              <BotonAccion label="Reintentar" variante="secundario" compacto onPress={() => { void cargar(); }} />
            </View>
          ) : (
            <>
              {vehiculosFiltrados.map(renderVehiculo)}
              {!vehiculosFiltrados.length && activos.length > 0 && consultaFlota ? (
                <View style={styles.vacioBusqueda}>
                  <Text style={styles.vacioTitulo}>No encontramos vehículos</Text>
                  <Text style={styles.vacioDetalle}>Probá con otro modelo o patente.</Text>
                  <BotonAccion label="Limpiar búsqueda" variante="secundario" compacto onPress={() => setBusquedaFlota('')} />
                </View>
              ) : !vehiculosFiltrados.length ? (
                <Text style={styles.textoSinVehiculos}>Todavía no tenés vehículos registrados.</Text>
              ) : null}
            </>
          )}
          {puedeAsociar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Agregar vehículo"
              onPress={abrirAlta}
              disabled={actualizando}
              accessibilityState={{ disabled: actualizando }}
              style={({ pressed }) => [styles.filaAgregarVehiculo, pressed && styles.filaAgregarVehiculoPresionada]}
            >
              <View style={styles.circuloAgregarVehiculo}>
                <Icono nombre="plus" tamano={19} color={colors.primaryAction} />
              </View>
              <Text style={styles.textoAgregarVehiculo}>Agregar vehículo</Text>
            </Pressable>
          ) : (
            <View style={styles.avisoRol} accessibilityRole="text">
              <Icono nombre="car-front" tamano={17} color={colors.primaryDark} />
              <Text style={styles.avisoRolTexto}>Habilitá el rol Conductor para agregar o modificar vehículos.</Text>
            </View>
          )}
          {actualizando ? <ActivityIndicator color={colors.primaryAction} style={styles.indicadorActualizacionLista} /> : null}
        </View>
      ) : null}
      {!disenoLista ? (
      <>
      <View style={styles.encabezado}>
        <View style={styles.encabezadoTextos}>
          <Text style={styles.tituloSeccion}>Vehículos registrados</Text>
          <Text style={styles.subtituloSeccion}>
            {activos.length} {activos.length === 1 ? 'vehículo activo' : 'vehículos activos'}
          </Text>
        </View>
        {puedeAsociar ? (
          <BotonAccion
            label="Asociar"
            compacto
            variante="principal"
            onPress={abrirAlta}
            disabled={actualizando}
            leadingIcon={<Icono nombre="plus" tamano={15} color={colors.onPrimary} />}
          />
        ) : null}
      </View>

      {!puedeAsociar ? (
        <View style={styles.avisoRol} accessibilityRole="text">
          <Icono nombre="car-front" tamano={17} color={colors.primaryDark} />
          <Text style={styles.avisoRolTexto}>
            Conductor inactivo. Habilitá el rol para administrar vehículos.
          </Text>
        </View>
      ) : null}

      {mostrarBusquedaFlota ? (
        <View style={styles.busquedaFlota}>
          <Icono nombre="search" tamano={17} color={colors.textMuted} />
          <TextInput
            value={busquedaFlota}
            onChangeText={setBusquedaFlota}
            placeholder="Modelo, patente, color o año"
            placeholderTextColor={colors.textMuted}
            style={styles.inputBusquedaFlota}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={60}
            accessibilityLabel="Buscar vehículo por modelo, patente, color o año"
            accessibilityHint="Filtra la lista de vehículos que estás viendo."
          />
          {busquedaFlota.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda de vehículos"
              hitSlop={8}
              onPress={() => setBusquedaFlota('')}
              style={styles.limpiarBusquedaFlota}
            >
              <Icono nombre="x-circle" tamano={17} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {activos.length > 0 ? (
        <Text style={styles.resumenConteo} accessibilityLiveRegion="polite" accessibilityRole="text">
          {vehiculosFiltrados.length} {vehiculosFiltrados.length === 1 ? 'vehículo' : 'vehículos'}
          {consultaFlota ? ' encontrados' : activos.length === 1 ? ' activo' : ' activos'}
        </Text>
      ) : null}

      {errorCarga && vehiculos.length > 0 ? (
        <View style={styles.errorActualizacion} accessibilityRole="alert">
          <Text style={styles.errorActualizacionTexto}>
            No pudimos actualizar la flota. Seguís viendo los últimos datos disponibles.
          </Text>
          <BotonAccion label="Reintentar" variante="secundario" compacto onPress={() => { void cargar(); }} />
        </View>
      ) : null}

      {actualizando ? (
        <View style={styles.estadoActualizando} accessibilityRole="status">
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : null}

      {cargando ? (
        <SkeletonVehiculos cantidad={2} />
      ) : errorCarga && vehiculos.length === 0 ? (
        <View style={styles.errorCarga}>
          <Text style={styles.errorTexto}>{errorCarga}</Text>
          <BotonAccion label="Reintentar" variante="secundario" compacto onPress={() => { void cargar(); }} />
        </View>
      ) : (
        <View style={styles.listaVehiculos}>
          {vehiculosFiltrados.length ? vehiculosFiltrados.map(renderVehiculo) : activos.length > 0 && consultaFlota ? (
            <View style={styles.vacioBusqueda}>
              <Text style={styles.vacioTitulo}>No encontramos vehículos</Text>
              <Text style={styles.vacioDetalle}>Probá con otro modelo o patente.</Text>
              <BotonAccion label="Limpiar búsqueda" variante="secundario" compacto onPress={() => setBusquedaFlota('')} />
            </View>
          ) : (
            <View style={styles.vacio}>
              <View style={styles.vacioIcono}>
                <Icono nombre="car-front" tamano={23} color={colors.primaryDark} />
              </View>
              <Text style={styles.vacioTitulo}>Todavía no tenés vehículos activos</Text>
              {puedeAsociar ? (
                <Text style={styles.vacioDetalle}>Asociá tu auto, trafic o colectivo una sola vez. Después vas a poder elegirlo al publicar cada viaje.</Text>
              ) : null}
              {puedeAsociar ? (
                <BotonAccion label="Asociar mi primer vehículo" variante="principal" onPress={abrirAlta} />
              ) : null}
            </View>
          )}
        </View>
      )}

      </>
      ) : null}

      <Modal
        visible={disenoLista && Boolean(vehiculoDetalle)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setVehiculoDetalle(null)}
      >
        <View style={styles.detalleModalRaiz}>
          <ManijaPanelInferior />
          <View style={styles.detalleModalEncabezado}>
            <Text style={styles.detalleModalTitulo}>Detalle del vehículo</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar detalle del vehículo"
              onPress={() => setVehiculoDetalle(null)}
              style={styles.cerrarDetalleVehiculo}
            >
              <Icono nombre="x" tamano={20} color={colors.ink} />
            </Pressable>
          </View>
          {vehiculoDetalle ? (
            <>
              <View style={styles.resumenDetalleVehiculo}>
                <View style={styles.miniaturaDetalleVehiculo}>
                  {vehiculoDetalle.foto_vehiculo ? (
                    <Image source={{ uri: vehiculoDetalle.foto_vehiculo }} style={styles.fotoDetalleVehiculo} resizeMode="cover" />
                  ) : (
                    <IconoVehiculo tipo={vehiculoDetalle.tipo_vehiculo} tamano={36} color={colors.primaryDark} />
                  )}
                </View>
                <View style={styles.datosDetalleVehiculo}>
                  <Text style={styles.nombreDetalleVehiculo}>{vehiculoDetalle.marca_modelo}</Text>
                  <Text style={styles.metaDetalleVehiculo}>
                    {formatearPatenteVehiculo(vehiculoDetalle.patente)} · {vehiculoDetalle.color?.trim() || 'Color no indicado'} · {vehiculoDetalle.anio}
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const seleccionado = vehiculoDetalle;
                  setVehiculoDetalle(null);
                  setTimeout(() => abrirEdicion(seleccionado), 220);
                }}
                style={styles.accionDetalleVehiculo}
              >
                <Icono nombre="edit-2" tamano={18} color={colors.ink} />
                <Text style={styles.textoAccionDetalle}>Editar vehículo</Text>
                <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const seleccionado = vehiculoDetalle;
                  setVehiculoDetalle(null);
                  setTimeout(() => confirmarBaja(seleccionado), 220);
                }}
                disabled={actualizando}
                style={styles.accionDetallePeligro}
              >
                <Icono nombre="trash-2" tamano={18} color={colors.danger} />
                <Text style={styles.textoAccionDetallePeligro}>Dar de baja</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={modalVisible}
        animationType="none"
        presentationStyle="fullScreen"
        onRequestClose={cerrarFormulario}
      >
        <SafeAreaView
          edges={['top', 'right', 'bottom', 'left']}
          style={styles.pantallaFormularioVehiculo}
        >
          <View style={styles.modalRaiz}>
            <View style={styles.encabezadoFormularioPantalla}>
              <BotonVolver
                onPress={cerrarFormulario}
                accessibilityLabel="Volver"
              />

              <View style={styles.titulosFormularioPantalla}>
                <Text style={styles.tituloFormularioPantalla} accessibilityRole="header">
                  {vehiculoEditando ? 'Editar vehículo' : 'Asociar vehículo'}
                </Text>
                <Text style={styles.subtituloFormularioPantalla}>
                  Los datos se mostrarán a los pasajeros de tus viajes.
                </Text>
              </View>
            </View>

            <KeyboardAvoidingView
              style={styles.contenidoFormularioConTeclado}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.modalContenido}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
            >
                <Text style={styles.tituloPasoFormulario}>
                  Datos del vehículo
                </Text>
                <Text style={styles.descripcionPasoFormulario}>
                  Completá los datos de tu vehículo para poder utilizarlo al publicar viajes.
                </Text>

                <View style={styles.selectorTipoVehiculoContenedor}>
                  <Text style={styles.etiquetaCampo}>Tipo de vehículo</Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Tipo de vehículo"
                    accessibilityHint="Seleccioná Auto, Trafic, Colectivo o Camión."
                    accessibilityState={{ expanded: selectorTipoAbierto }}
                    disabled={guardando}
                    onPress={() => setSelectorTipoAbierto(actual => !actual)}
                    style={({ pressed }) => [
                      styles.selectorTipoVehiculo,
                      pressed && styles.selectorTipoVehiculoPresionado,
                      guardando && styles.selectorTipoVehiculoDeshabilitado,
                    ]}
                  >
                    <Text style={styles.selectorTipoVehiculoTexto}>
                      {campos.tipoVehiculo === 'auto'
                        ? 'Auto'
                        : campos.tipoVehiculo === 'trafic'
                          ? 'Trafic / van'
                          : campos.tipoVehiculo === 'colectivo'
                            ? 'Colectivo'
                            : 'Camión'}
                    </Text>
                    <Icono
                      nombre={selectorTipoAbierto ? 'chevron-up' : 'chevron-down'}
                      tamano={18}
                      color={colors.textMuted}
                    />
                  </Pressable>

                  {selectorTipoAbierto ? (
                    <View
                      style={styles.opcionesTipoVehiculo}
                      accessibilityRole="radiogroup"
                      accessibilityLabel="Opciones de tipo de vehículo"
                    >
                      {[
                        { valor: 'auto' as TipoVehiculo, etiqueta: 'Auto' },
                        { valor: 'trafic' as TipoVehiculo, etiqueta: 'Trafic / van' },
                        { valor: 'colectivo' as TipoVehiculo, etiqueta: 'Colectivo' },
                        { valor: 'camion' as TipoVehiculo, etiqueta: 'Camión' },
                      ].map(opcion => {
                        const seleccionado = campos.tipoVehiculo === opcion.valor;

                        return (
                          <Pressable
                            key={opcion.valor}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: seleccionado }}
                            onPress={() => {
                              setCampos(actuales => ({
                                ...actuales,
                                tipoVehiculo: opcion.valor,
                                asientosPasajeros: opcion.valor === 'camion'
                                  ? String(Math.min(
                                      2,
                                      Math.max(1, Number(actuales.asientosPasajeros) || 1),
                                    ))
                                  : actuales.asientosPasajeros,
                              }));
                              setSelectorTipoAbierto(false);
                              setErrorFormulario(null);
                            }}
                            style={({ pressed }) => [
                              styles.opcionTipoVehiculo,
                              seleccionado && styles.opcionTipoVehiculoActiva,
                              pressed && styles.opcionTipoVehiculoPresionada,
                            ]}
                          >
                            <Text
                              style={[
                                styles.opcionTipoVehiculoTexto,
                                seleccionado && styles.opcionTipoVehiculoTextoActivo,
                              ]}
                            >
                              {opcion.etiqueta}
                            </Text>
                            {seleccionado ? (
                              <Icono nombre="check" tamano={17} color={colors.primaryDark} />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>

                <Text style={styles.etiquetaCampo}>Asientos para pasajeros</Text>
                <View style={styles.selectorCantidadAsientos}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Quitar un asiento"
                    disabled={guardando || Number(campos.asientosPasajeros) <= 1}
                    onPress={() => cambiarCantidadAsientos(-1)}
                    style={({ pressed }) => [
                      styles.botonCantidadAsientos,
                      Number(campos.asientosPasajeros) <= 1 && styles.botonCantidadAsientosDeshabilitado,
                      pressed && styles.botonCantidadAsientosPresionado,
                    ]}
                  >
                    <Icono nombre="minus" tamano={18} color={colors.ink} />
                  </Pressable>
                  <View style={styles.valorCantidadAsientos}>
                    <Text style={styles.cantidadAsientosNumero}>{campos.asientosPasajeros}</Text>
                    <Text style={styles.cantidadAsientosUnidad}>
                      {Number(campos.asientosPasajeros) === 1 ? 'asiento' : 'asientos'}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Agregar un asiento"
                    disabled={
                      guardando
                      || Number(campos.asientosPasajeros) >= (
                        campos.tipoVehiculo === 'camion' ? 2 : 60
                      )
                    }
                    onPress={() => cambiarCantidadAsientos(1)}
                    style={({ pressed }) => [
                      styles.botonCantidadAsientos,
                      Number(campos.asientosPasajeros) >= (
                        campos.tipoVehiculo === 'camion' ? 2 : 60
                      ) && styles.botonCantidadAsientosDeshabilitado,
                      pressed && styles.botonCantidadAsientosPresionado,
                    ]}
                  >
                    <Icono nombre="plus" tamano={18} color={colors.ink} />
                  </Pressable>
                </View>
                {campos.tipoVehiculo === 'camion' ? (
                  <Text style={styles.ayudaCampo}>
                    Hasta 2 asientos para pasajeros, además del conductor.
                  </Text>
                ) : null}

                <Text style={styles.etiquetaCampo}>Marca</Text>
                <TextInput
                  value={campos.marca}
                  onChangeText={valor => actualizarCampo('marca', valor)}
                  placeholder="Ej. Toyota"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  maxLength={60}
                  autoCapitalize="words"
                  returnKeyType="next"
                  editable={!guardando}
                  accessibilityLabel="Marca del vehículo"
                />

                <Text style={styles.etiquetaCampo}>Modelo</Text>
                <TextInput
                  value={campos.modelo}
                  onChangeText={valor => actualizarCampo('modelo', valor)}
                  placeholder="Ej. Corolla"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  maxLength={80}
                  autoCapitalize="words"
                  returnKeyType="next"
                  editable={!guardando}
                  accessibilityLabel="Modelo del vehículo"
                />

                {campos.marca.trim() ? (
                  <View style={styles.sugerenciasCatalogo}>
                    {obtenerSugerenciasModelos(campos.tipoVehiculo, campos.marca, campos.modelo).map(modelo => (
                      <Pressable
                        key={modelo}
                        accessibilityRole="button"
                        accessibilityLabel={'Seleccionar modelo ' + modelo}
                        onPress={() => actualizarCampo('modelo', modelo)}
                        disabled={guardando}
                        style={({ pressed }) => [
                          styles.sugerenciaCatalogo,
                          campos.modelo === modelo && styles.sugerenciaCatalogoActiva,
                          pressed && styles.sugerenciaCatalogoPresionada,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sugerenciaCatalogoTexto,
                            campos.modelo === modelo && styles.sugerenciaCatalogoTextoActivo,
                          ]}
                        >
                          {modelo}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {campos.identificacionLegada ? (
                  <Text style={styles.ayudaCampo}>
                    Esta ficha es anterior al catálogo. Podés conservar "{campos.identificacionLegada}" o completar marca y modelo para actualizarla.
                  </Text>
                ) : null}

                <View style={styles.filaCampos}>
                  <View style={styles.campoMitad}>
                    <Text style={styles.etiquetaCampo}>Año</Text>
                    <TextInput
                      value={campos.anio}
                      onChangeText={valor => actualizarCampo('anio', valor.replace(/\D/g, '').slice(0, 4))}
                      placeholder="2022"
                      keyboardType="number-pad"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                      maxLength={4}
                      editable={!guardando}
                      accessibilityLabel="Año del vehículo"
                    />
                  </View>

                  <View style={styles.campoMitad}>
                    <Text style={styles.etiquetaCampo}>
                      Color <Text style={styles.opcionalCampo}>(opcional)</Text>
                    </Text>
                    <TextInput
                      value={campos.color}
                      onChangeText={valor => actualizarCampo('color', valor)}
                      placeholder="Blanco"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                      maxLength={40}
                      autoCapitalize="words"
                      editable={!guardando}
                      accessibilityLabel="Color del vehículo"
                    />
                  </View>
                </View>

                <Text style={styles.etiquetaCampo}>Patente</Text>
                <TextInput
                  value={campos.patente}
                  onChangeText={valor => actualizarCampo(
                    'patente',
                    valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7),
                  )}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder="AB123CD"
                  placeholderTextColor={colors.textMuted}
                  style={styles.inputPatente}
                  maxLength={7}
                  accessibilityLabel="Patente"
                  editable={!guardando}
                  accessibilityHint="Formato argentino AB123CD o ABC123."
                  returnKeyType="done"
                />

                <Text style={styles.tituloPasoFormulario}>Foto del vehículo</Text>
                <Text style={styles.descripcionPasoFormulario}>
                  Agregá una foto clara para que los pasajeros puedan reconocerlo al encontrarse.
                </Text>

                <View style={styles.fotoPanelFormulario}>
                  {campos.fotoNueva || campos.fotoActual ? (
                    <Image
                      source={{ uri: campos.fotoNueva ?? campos.fotoActual ?? undefined }}
                      style={styles.previsualizacionFoto}
                      resizeMode="cover"
                      accessibilityLabel="Foto del vehículo"
                    />
                  ) : (
                    <View style={styles.fotoPlaceholder}>
                      <View style={styles.fotoPlaceholderIcono}>
                        <Icono nombre="camera" tamano={27} color={colors.primaryDark} />
                      </View>
                      <Text style={styles.fotoPlaceholderTitulo}>
                        Todavía no agregaste una foto
                      </Text>
                      <Text style={styles.fotoPlaceholderDetalle}>
                        Elegí una imagen donde se vea bien el vehículo, de frente o en tres cuartos.
                      </Text>
                    </View>
                  )}

                  <BotonAccion
                    label={campos.fotoNueva || campos.fotoActual
                      ? 'Cambiar foto'
                      : 'Elegir foto del vehículo'}
                    variante="secundario"
                    onPress={() => { void elegirFoto(); }}
                    leadingIcon={<Icono nombre="camera" tamano={16} color={colors.primaryDark} />}
                    style={styles.botonElegirFoto}
                    disabled={guardando}
                  />
                </View>

                {!vehiculoEditando ? (
                  <Text style={styles.ayudaFotoObligatoria}>
                    La foto es necesaria para asociar un vehículo nuevo.
                  </Text>
                ) : null}

            {errorFormulario ? (
              <View style={styles.errorFormulario} accessibilityRole="alert">
                <Icono nombre="alert-circle" tamano={16} color={colors.danger} />
                <Text style={styles.errorFormularioTexto}>{errorFormulario}</Text>
              </View>
            ) : null}

          </ScrollView>
            </KeyboardAvoidingView>

          <View style={styles.accionesFormularioPantalla}>
            <BotonAccion
              label={guardando ? 'Guardando…' : vehiculoEditando ? 'Guardar cambios' : 'Agregar'}
              variante="principal"
              cargando={guardando}
              disabled={guardando}
              onPress={() => { void guardar(); }}
              anchoCompleto
              accessibilityLabel={vehiculoEditando ? 'Guardar cambios del vehículo' : 'Agregar vehículo'}
              style={styles.botonModal}
            />
          </View>
          </View>
        </SafeAreaView>
      </Modal>
      <DialogoAplicacion
        visible={dialogoDescartarVisible}
        titulo="¿Descartar el formulario?"
        mensaje="Hay datos del vehículo que todavía no guardaste. Si salís ahora, se van a perder las modificaciones."
        tipo="advertencia"
        textoConfirmar="Descartar cambios"
        textoCancelar="Seguir editando"
        onConfirmar={descartarCambiosFormulario}
        onCancelar={() => setDialogoDescartarVisible(false)}
      />
    </View>
  );
}

