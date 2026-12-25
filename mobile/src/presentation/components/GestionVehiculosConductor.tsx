// Archivo: mobile/src/presentation/components/GestionVehiculosConductor.tsx
/** Gestiona la flota del conductor: alta, edición, principal y baja lógica. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius, spacing } from '../../core/theme/theme';
import type { TipoVehiculo, VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { BotonAccion } from './BotonAccion';
import { DialogoAplicacion } from './DialogoAplicacion';
import { Icono } from './Icono';
import { IconoVehiculo } from './IconoVehiculo';
import { AutoLineaVehiculo } from './AutoLineaVehiculo';
import {
  obtenerSugerenciasMarcas,
  obtenerSugerenciasModelos,
  separarMarcaModelo,
} from '../utils/CatalogoVehiculos';
import { SelectorVehiculoPublicacion } from './publicacion/SelectorVehiculoPublicacion';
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
}

interface CamposVehiculo {
  marca: string;
  modelo: string;
  version: string;
  identificacionLegada: string | null;
  tipoVehiculo: TipoVehiculo;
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
  anio: String(new Date().getFullYear()),
  patente: '',
  color: '',
  fotoActual: null,
  fotoNueva: null,
};

function formatearPatente(patente: string): string {
  const normalizada = patente.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(normalizada)) {
    return `${normalizada.slice(0, 2)} ${normalizada.slice(2, 5)} ${normalizada.slice(5)}`;
  }
  if (/^[A-Z]{3}\d{3}$/.test(normalizada)) {
    return `${normalizada.slice(0, 3)} ${normalizada.slice(3)}`;
  }
  return patente;
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error. Intentá nuevamente.';
}

/** Sección autocontenida para la administración de vehículos del usuario autenticado. */
export function GestionVehiculosConductor({ servicios, puedeAsociar, onFlotaCambiada, disenoLista = false }: Props) {
  const [vehiculos, setVehiculos] = useState<VehiculoConductorDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [vehiculoDetalle, setVehiculoDetalle] = useState<VehiculoConductorDto | null>(null);
  const [vehiculoEditando, setVehiculoEditando] = useState<VehiculoConductorDto | null>(null);
  const [campos, setCampos] = useState<CamposVehiculo>(CAMPOS_VACIOS);
  const [guardando, setGuardando] = useState(false);
  const [pasoFormulario, setPasoFormulario] = useState<1 | 2>(1);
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

  // El vehículo principal siempre queda primero, incluso después de buscar o actualizar la flota.
  const activos = vehiculos
    .filter(vehiculo => vehiculo.estado === 'activo')
    .sort((a, b) => Number(b.es_principal) - Number(a.es_principal));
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
    setPasoFormulario(1);
    setErrorFormulario(null);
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
      anio: String(vehiculo.anio),
      patente: vehiculo.patente,
      color: vehiculo.color ?? '',
      fotoActual: vehiculo.foto_vehiculo,
      fotoNueva: null,
    };
    camposInicialesRef.current = { ...iniciales };
    setCampos(iniciales);
    setPasoFormulario(1);
    setErrorFormulario(null);
    setModalVisible(true);
  };

  const finalizarCierreFormulario = () => {
    setDialogoDescartarVisible(false);
    setModalVisible(false);
    setVehiculoEditando(null);
    setCampos({ ...CAMPOS_VACIOS });
    camposInicialesRef.current = { ...CAMPOS_VACIOS };
    setPasoFormulario(1);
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

  const seleccionarMarca = (marca: string) => {
    setCampos(actuales => ({
      ...actuales,
      marca,
      modelo: '',
      identificacionLegada: null,
    }));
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
    if (campos.version.trim().length > 80) {
      setErrorFormulario('La versión o variante no puede superar los 80 caracteres.');
      return false;
    }
    if (identidadCompleta && (marca.length > 60 || modelo.length > 80 || (marca + ' ' + modelo).length > 100)) {
      setErrorFormulario('Revisá la marca y el modelo. La descripción no puede superar los 100 caracteres.');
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

  const continuarFormulario = () => {
    if (!validarDatosBasicos()) return;
    setPasoFormulario(2);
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
      setPasoFormulario(1);
      return;
    }
    if (!vehiculoEditando && !campos.fotoNueva) {
      setErrorFormulario('Agregá una foto clara del vehículo para completar la asociación.');
      setPasoFormulario(2);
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
      setPasoFormulario(1);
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

  const establecerPrincipal = async (vehiculo: VehiculoConductorDto) => {
    if (actualizandoRef.current) return;
    actualizandoRef.current = true;
    setActualizando(true);
    try {
      const actualizado = await servicios.establecerVehiculoPrincipal(vehiculo.id);
      onFlotaCambiada?.(actualizado);
      await cargar(true);
    } catch (error) {
      Alert.alert('No se pudo cambiar el vehículo principal', mensajeError(error));
    } finally {
      actualizandoRef.current = false;
      if (montadoRef.current) setActualizando(false);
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

  const renderVehiculo = (vehiculo: VehiculoConductorDto) => {
    if (disenoLista) {
      return (
        <Pressable
          key={vehiculo.id}
          accessibilityRole="button"
          accessibilityLabel={`Ver ${vehiculo.marca_modelo}, ${vehiculo.patente}`}
          accessibilityHint="Abre las opciones para editar, elegir como principal o dar de baja el vehículo."
          onPress={() => setVehiculoDetalle(vehiculo)}
          style={({ pressed }) => [styles.filaListaVehiculo, pressed && styles.filaListaVehiculoPresionada]}
        >
          <View style={styles.miniaturaListaVehiculo}>
            <AutoLineaVehiculo />
          </View>
          <View style={styles.datosListaVehiculo}>
            <View style={styles.tituloListaVehiculo}>
              <Text style={styles.nombreListaVehiculo} numberOfLines={1}>
                {vehiculo.marca_modelo}
              </Text>
              {vehiculo.es_principal ? (
                <View style={styles.chipPrincipalLista}>
                  <Text style={styles.textoChipPrincipalLista}>Principal</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.detalleListaVehiculo} numberOfLines={1}>
              {formatearPatente(vehiculo.patente)} · {vehiculo.color?.trim() || 'Color no indicado'} · {vehiculo.anio}
            </Text>
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
      );
    }

    return (
      <View
        key={vehiculo.id}
        style={[
          styles.tarjetaVehiculo,
          vehiculo.es_principal && styles.tarjetaVehiculoPrincipal,
        ]}
      >
        {vehiculo.foto_vehiculo ? (
          <Image source={{ uri: vehiculo.foto_vehiculo }} style={styles.fotoVehiculo} resizeMode="cover" accessibilityLabel={`Foto de ${vehiculo.marca_modelo}`} />
        ) : (
          <View style={styles.fotoRespaldo}>
            <IconoVehiculo tipo={vehiculo.tipo_vehiculo} tamano={24} color={colors.primaryDark} />
          </View>
        )}
        <View style={styles.detalleVehiculo}>
          <View style={styles.tituloFila}>
            <Text style={styles.nombreVehiculo} numberOfLines={1}>{vehiculo.marca_modelo}</Text>
            {vehiculo.es_principal ? (
              <View style={styles.principalChip}>
                <Icono nombre="star" tamano={11} color={colors.primaryDark} />
                <Text style={styles.principalTexto}>Principal</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.metaVehiculo}>
            {vehiculo.tipo_vehiculo === 'auto' ? 'Auto' : vehiculo.tipo_vehiculo === 'colectivo' ? 'Colectivo' : 'Trafic / van'}
            {' · '}{vehiculo.anio} · {vehiculo.color || 'Color no indicado'}
            {vehiculo.version?.trim() ? ' · ' + vehiculo.version.trim() : ''}
          </Text>
          <View style={styles.marcoPatente}>
            <Text style={styles.patenteVehiculo}>{vehiculo.patente}</Text>
          </View>
          <View style={styles.accionesVehiculo}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${vehiculo.marca_modelo}`} onPress={() => abrirEdicion(vehiculo)} disabled={actualizando} accessibilityState={{ disabled: actualizando }} style={({ pressed }) => [styles.accionTocable, pressed && styles.accionTocablePresionada, actualizando && styles.accionTocableDeshabilitada]}>
              <Icono nombre="edit-2" tamano={14} color={colors.primaryDark} />
              <Text style={styles.accionTexto}>Editar</Text>
            </Pressable>
            {!vehiculo.es_principal ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Elegir ${vehiculo.marca_modelo} como principal`} onPress={() => { void establecerPrincipal(vehiculo); }} disabled={actualizando} accessibilityState={{ disabled: actualizando }} style={({ pressed }) => [styles.accionTocable, pressed && styles.accionTocablePresionada, actualizando && styles.accionTocableDeshabilitada]}>
                <Icono nombre="star" tamano={14} color={colors.textMuted} />
                <Text style={styles.accionTexto}>Hacer principal</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={`Dar de baja ${vehiculo.marca_modelo}`} onPress={() => confirmarBaja(vehiculo)} disabled={actualizando} accessibilityState={{ disabled: actualizando }} style={({ pressed }) => [styles.accionTocable, styles.accionTocablePeligro, pressed && styles.accionTocablePresionada, actualizando && styles.accionTocableDeshabilitada]}>
              <Icono nombre="trash-2" tamano={14} color={colors.danger} />
              <Text style={[styles.accionTexto, styles.accionPeligro]}>Dar de baja</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={disenoLista ? styles.contenedorLista : styles.contenedor}>
      {disenoLista ? (
        <View style={styles.listaVehiculosNueva}>
          {cargando ? (
            <ActivityIndicator color={colors.primaryAction} style={styles.indicadorLista} />
          ) : errorCarga && vehiculos.length === 0 ? (
            <View style={styles.estadoLista}>
              <Text style={styles.textoEstadoLista}>{errorCarga}</Text>
              <BotonAccion label="Reintentar" variante="secundario" compacto onPress={() => { void cargar(); }} />
            </View>
          ) : (
            <>
              {vehiculosFiltrados.map(renderVehiculo)}
              {!vehiculosFiltrados.length && (
                <Text style={styles.textoSinVehiculos}>Todavía no tenés vehículos registrados.</Text>
              )}
            </>
          )}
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
        <ActivityIndicator color={colors.primary} style={styles.indicador} />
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
                  <AutoLineaVehiculo tamano={68} />
                </View>
                <View style={styles.datosDetalleVehiculo}>
                  <Text style={styles.nombreDetalleVehiculo}>{vehiculoDetalle.marca_modelo}</Text>
                  <Text style={styles.metaDetalleVehiculo}>
                    {formatearPatente(vehiculoDetalle.patente)} · {vehiculoDetalle.color?.trim() || 'Color no indicado'} · {vehiculoDetalle.anio}
                  </Text>
                  {vehiculoDetalle.es_principal ? (
                    <View style={styles.chipPrincipalLista}>
                      <Text style={styles.textoChipPrincipalLista}>Principal</Text>
                    </View>
                  ) : null}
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
              {!vehiculoDetalle.es_principal ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const seleccionado = vehiculoDetalle;
                    setVehiculoDetalle(null);
                    void establecerPrincipal(seleccionado);
                  }}
                  disabled={actualizando}
                  style={styles.accionDetalleVehiculo}
                >
                  <Icono nombre="star" tamano={18} color={colors.ink} />
                  <Text style={styles.textoAccionDetalle}>Marcar como principal</Text>
                  <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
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
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={cerrarFormulario}
      >
        <KeyboardAvoidingView
          style={styles.modalRaiz}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ManijaPanelInferior />
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.modalContenido, { paddingTop: spacing.xs }]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalEncabezado}>
              <View style={styles.modalTitulos}>
                <Text style={styles.modalTitulo}>
                  {vehiculoEditando ? 'Editar vehículo' : 'Asociar vehículo'}
                </Text>
                <Text style={styles.modalSubtitulo}>Los datos se mostrarán a los pasajeros de tus viajes.</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar formulario"
                onPress={cerrarFormulario}
                disabled={guardando}
                style={styles.cerrarModal}
              >
                <Icono nombre="x" tamano={20} color={colors.ink} />
              </Pressable>
            </View>

            <View style={styles.progresoFormulario}>
              <View style={styles.progresoFormularioTexto}>
                <Text style={styles.progresoFormularioPaso}>PASO {pasoFormulario} DE 2</Text>
                <Text style={styles.progresoFormularioTitulo}>
                  {pasoFormulario === 1 ? 'Datos del vehículo' : 'Foto y confirmación'}
                </Text>
              </View>
              <Text style={styles.progresoFormularioPorcentaje}>{pasoFormulario === 1 ? '50%' : '100%'}</Text>
              <View style={styles.progresoFormularioPista}>
                <View style={[styles.progresoFormularioRelleno, { width: pasoFormulario === 1 ? '50%' : '100%' }]} />
              </View>
            </View>

            {pasoFormulario === 1 ? (
              <>
                <Text style={styles.tituloPasoFormulario}>1. Identificá tu vehículo</Text>
                <Text style={styles.descripcionPasoFormulario}>Elegí el tipo e ingresá los datos que van a ver los pasajeros cuando publiques un viaje.</Text>
                <SelectorVehiculoPublicacion
                  seleccionado={campos.tipoVehiculo}
                  onSeleccionar={tipoVehiculo => setCampos(actuales => ({ ...actuales, tipoVehiculo }))}
                  deshabilitado={guardando}
                />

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
                <View style={styles.sugerenciasCatalogo}>
                  {obtenerSugerenciasMarcas(campos.tipoVehiculo, campos.marca).map(marca => (
                    <Pressable
                      key={marca}
                      accessibilityRole="button"
                      accessibilityLabel={'Seleccionar marca ' + marca}
                      onPress={() => seleccionarMarca(marca)}
                      disabled={guardando}
                      style={({ pressed }) => [styles.sugerenciaCatalogo, campos.marca === marca && styles.sugerenciaCatalogoActiva, pressed && styles.sugerenciaCatalogoPresionada]}
                    >
                      <Text style={[styles.sugerenciaCatalogoTexto, campos.marca === marca && styles.sugerenciaCatalogoTextoActivo]}>{marca}</Text>
                    </Pressable>
                  ))}
                </View>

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
                        style={({ pressed }) => [styles.sugerenciaCatalogo, campos.modelo === modelo && styles.sugerenciaCatalogoActiva, pressed && styles.sugerenciaCatalogoPresionada]}
                      >
                        <Text style={[styles.sugerenciaCatalogoTexto, campos.modelo === modelo && styles.sugerenciaCatalogoTextoActivo]}>{modelo}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <Text style={styles.etiquetaCampo}>Versión / variante <Text style={styles.opcionalCampo}>(opcional)</Text></Text>
                <TextInput
                  value={campos.version}
                  onChangeText={valor => actualizarCampo('version', valor)}
                  placeholder="Ej. XEI, LTZ, Full"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                  maxLength={80}
                  autoCapitalize="words"
                  returnKeyType="next"
                  editable={!guardando}
                  accessibilityLabel="Versión o variante del vehículo, opcional"
                />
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
                    <Text style={styles.etiquetaCampo}>Color <Text style={styles.opcionalCampo}>(opcional)</Text></Text>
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
                  onChangeText={valor => actualizarCampo('patente', valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7))}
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
              </>
            ) : (
              <>
                <Text style={styles.tituloPasoFormulario}>2. Agregá una foto</Text>
                <Text style={styles.descripcionPasoFormulario}>Una foto clara ayuda a los pasajeros a reconocer el vehículo al momento de encontrarse.</Text>
                <View style={styles.resumenVehiculoAlta}>
                  <View style={styles.resumenVehiculoIcono}>
                    <IconoVehiculo tipo={campos.tipoVehiculo} tamano={18} color={colors.primaryDark} />
                  </View>
                  <View style={styles.resumenVehiculoDatos}>
                    <Text style={styles.resumenVehiculoNombre} numberOfLines={1}>{[campos.marca.trim(), campos.modelo.trim()].filter(Boolean).join(' ') || campos.identificacionLegada || 'Tu vehículo'}</Text>
                    <Text style={styles.resumenVehiculoDetalle}>
                      {campos.patente.trim() || 'Patente pendiente'} · {campos.anio}
                      {campos.version.trim() ? ' · ' + campos.version.trim() : ''}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Volver a editar los datos del vehículo"
                    onPress={() => setPasoFormulario(1)}
                    disabled={guardando}
                    style={styles.editarResumenVehiculo}
                  >
                    <Icono nombre="edit-2" tamano={15} color={colors.primaryDark} />
                  </Pressable>
                </View>

                <View style={styles.fotoPanelFormulario}>
                  {campos.fotoNueva || campos.fotoActual ? (
                    <Image
                      source={{ uri: campos.fotoNueva ?? campos.fotoActual ?? undefined }}
                      style={styles.previsualizacionFoto}
                    />
                  ) : (
                    <View style={styles.fotoPlaceholder}>
                      <View style={styles.fotoPlaceholderIcono}>
                        <Icono nombre="camera" tamano={27} color={colors.primaryDark} />
                      </View>
                      <Text style={styles.fotoPlaceholderTitulo}>Todavía no agregaste una foto</Text>
                      <Text style={styles.fotoPlaceholderDetalle}>Buscá una imagen donde se vea bien el vehículo, de frente o en tres cuartos.</Text>
                    </View>
                  )}
                  <BotonAccion
                    label={campos.fotoNueva || campos.fotoActual ? 'Cambiar foto' : 'Elegir foto del vehículo'}
                    variante="secundario"
                    onPress={() => { void elegirFoto(); }}
                    leadingIcon={<Icono nombre="camera" tamano={16} color={colors.primaryDark} />}
                    style={styles.botonElegirFoto}
                    disabled={guardando}
                  />
                </View>
                {!vehiculoEditando ? (
                  <Text style={styles.ayudaFotoObligatoria}>La foto es necesaria para asociar un vehículo nuevo.</Text>
                ) : null}
              </>
            )}

            {errorFormulario ? (
              <View style={styles.errorFormulario} accessibilityRole="alert">
                <Icono nombre="alert-circle" tamano={16} color={colors.danger} />
                <Text style={styles.errorFormularioTexto}>{errorFormulario}</Text>
              </View>
            ) : null}

            <View style={styles.accionesModal}>
              <BotonAccion
                label={pasoFormulario === 2 ? 'Atrás' : 'Cancelar'}
                variante="texto"
                disabled={guardando}
                onPress={pasoFormulario === 2 ? () => { setPasoFormulario(1); setErrorFormulario(null); } : cerrarFormulario}
                style={styles.botonModalSecundario}
              />
              <BotonAccion
                label={pasoFormulario === 1 ? 'Continuar' : guardando ? 'Guardando…' : vehiculoEditando ? 'Guardar cambios' : 'Asociar vehículo'}
                variante="principal"
                cargando={guardando}
                disabled={guardando || (pasoFormulario === 2 && !vehiculoEditando && !campos.fotoNueva)}
                onPress={() => { if (pasoFormulario === 1) continuarFormulario(); else void guardar(); }}
                style={styles.botonModal}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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

const styles = StyleSheet.create({
  contenedorLista: {
    width: '100%',
  },
  listaVehiculosNueva: {
    width: '100%',
  },
  filaListaVehiculo: {
    minHeight: 86,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  filaListaVehiculoPresionada: {
    opacity: 0.72,
  },
  miniaturaListaVehiculo: {
    width: 72,
    height: 60,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datosListaVehiculo: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  tituloListaVehiculo: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  nombreListaVehiculo: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    flexShrink: 1,
  },
  chipPrincipalLista: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryAction,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  textoChipPrincipalLista: {
    color: colors.onPrimary,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  detalleListaVehiculo: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '400',
  },
  filaAgregarVehiculo: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  filaAgregarVehiculoPresionada: {
    opacity: 0.7,
  },
  circuloAgregarVehiculo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAgregarVehiculo: {
    color: colors.primarySoftText,
    fontSize: 14,
    fontWeight: '700',
  },
  textoSinVehiculos: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: spacing.md,
  },
  estadoLista: {
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  textoEstadoLista: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  indicadorLista: {
    marginVertical: spacing.xl,
  },
  indicadorActualizacionLista: {
    marginTop: spacing.sm,
  },
  detalleModalRaiz: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  detalleModalEncabezado: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  detalleModalTitulo: {
    color: colors.ink,
    fontSize: 21,
    fontWeight: '700',
  },
  cerrarDetalleVehiculo: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumenDetalleVehiculo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
    marginBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  miniaturaDetalleVehiculo: {
    width: 88,
    height: 72,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datosDetalleVehiculo: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  nombreDetalleVehiculo: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  metaDetalleVehiculo: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  accionDetalleVehiculo: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  textoAccionDetalle: {
    flex: 1,
    color: colors.ink,
    fontSize: 15,
    fontWeight: '500',
  },
  accionDetallePeligro: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  textoAccionDetallePeligro: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  contenedor: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  encabezadoTextos: { flex: 1, minWidth: 0, gap: 3 },
  tituloSeccion: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.25 },
  subtituloSeccion: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '600' },
  resumenConteo: { color: colors.textMuted, fontSize: 11, fontWeight: '700', marginTop: spacing.sm, marginBottom: spacing.sm },
  indicador: { marginVertical: spacing.lg },
  avisoRol: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoftSurface, borderWidth: 1, borderColor: colors.primarySoftBorder },
  avisoRolTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  estadoActualizando: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm, marginBottom: spacing.xs },
  textoActualizando: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  errorActualizacion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, marginBottom: spacing.sm, borderRadius: radius.md, backgroundColor: colors.dangerBg },
  errorActualizacionTexto: { flex: 1, minWidth: 0, color: colors.danger, fontSize: 11, lineHeight: 16 },
  errorCarga: { gap: spacing.sm, paddingVertical: spacing.md },
  errorTexto: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  listaVehiculos: { gap: spacing.md },
  tarjetaVehiculo: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tarjetaVehiculoPrincipal: {
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoftSurface,
  },
  fotoVehiculo: {
    width: 96,
    height: 100,
    borderRadius: 14,
    backgroundColor: colors.background,
  },
  fotoRespaldo: {
    width: 96,
    height: 100,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  detalleVehiculo: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 6, paddingVertical: 2 },
  tituloFila: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  nombreVehiculo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800', flexShrink: 1 },
  principalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  principalTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },
  bajaChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.neutralSoftBg },
  bajaTexto: { color: colors.textMuted, fontSize: 11, fontWeight: '800' },
  metaVehiculo: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  marcoPatente: {
    alignSelf: 'flex-start',
    minWidth: 82,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  patenteVehiculo: { color: colors.ink, fontSize: 11, lineHeight: 15, fontWeight: '900', letterSpacing: 1.4, textAlign: 'center' },
  accionesVehiculo: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  accionTocable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoftSurface,
  },
  accionTocablePresionada: { opacity: 0.72 },
  accionTocablePeligro: { backgroundColor: colors.dangerBg },
  accionTocableDeshabilitada: { opacity: 0.5 },
  accionTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  accionPeligro: { color: colors.danger },
  historial: { marginTop: spacing.md, gap: spacing.sm },
  historialTitulo: { color: colors.textMuted, fontSize: 11, fontWeight: '800', marginBottom: 2 },
  vacio: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoftSurface,
  },
  vacioIcono: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  vacioTitulo: { color: colors.ink, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  vacioDetalle: { color: colors.textMuted, fontSize: 11, textAlign: 'center', lineHeight: 17, maxWidth: 280 },
  modalRaiz: { flex: 1, backgroundColor: colors.background },
  modalContenido: { padding: spacing.lg, paddingBottom: spacing.xl },
  modalEncabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.lg },
  modalTitulos: { flex: 1, minWidth: 0 },
  modalTitulo: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  modalSubtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  cerrarModal: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  etiquetaCampo: { color: colors.ink, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: spacing.sm },
  input: { minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.ink, fontSize: 14 },
  filaCampos: { flexDirection: 'row', gap: spacing.sm },
  campoMitad: { flex: 1, minWidth: 0 },
  ayudaCampo: { color: colors.textMuted, fontSize: 11, lineHeight: 15, marginTop: 4 },
  sugerenciasCatalogo: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, marginBottom: spacing.sm },
  sugerenciaCatalogo: { minHeight: 30, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  sugerenciaCatalogoActiva: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  sugerenciaCatalogoPresionada: { opacity: 0.72 },
  sugerenciaCatalogoTexto: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  sugerenciaCatalogoTextoActivo: { color: colors.primaryDark, fontWeight: '800' },
  previsualizacionFoto: { width: '100%', height: 170, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: spacing.sm },
  accionesModal: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },

  progresoFormulario: {
    position: 'relative',
    gap: 3,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  progresoFormularioTexto: { flex: 1, gap: 2 },
  progresoFormularioPaso: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.8 },
  progresoFormularioTitulo: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  progresoFormularioPorcentaje: { position: 'absolute', top: spacing.md, right: spacing.md, color: colors.primaryDark, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  progresoFormularioPista: { height: 5, overflow: 'hidden', marginTop: spacing.sm, borderRadius: 999, backgroundColor: colors.border },
  progresoFormularioRelleno: { height: '100%', borderRadius: 999, backgroundColor: colors.primaryAction },
  tituloPasoFormulario: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800', marginTop: spacing.xs },
  descripcionPasoFormulario: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.sm },
  opcionalCampo: { color: colors.textMuted, fontWeight: '500' },
  inputPatente: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoftSurface,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontVariant: ['tabular-nums'],
  },
  resumenVehiculoAlta: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  resumenVehiculoIcono: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.primarySoft },
  resumenVehiculoDatos: { flex: 1, minWidth: 0, gap: 3 },
  resumenVehiculoNombre: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  resumenVehiculoDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  editarResumenVehiculo: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.primarySoftSurface },
  fotoPanelFormulario: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoftSurface,
  },
  fotoPlaceholder: {
    minHeight: 174,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.surface,
  },
  fotoPlaceholderIcono: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.primarySoft },
  fotoPlaceholderTitulo: { color: colors.ink, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  fotoPlaceholderDetalle: { maxWidth: 250, color: colors.textMuted, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  botonElegirFoto: { alignSelf: 'stretch', minHeight: 46 },
  ayudaFotoObligatoria: { color: colors.warning, fontSize: 11, lineHeight: 16, marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningBg },
  errorFormulario: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    marginTop: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBg,
  },
  errorFormularioTexto: { flex: 1, color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  botonModalSecundario: { flex: 1, minHeight: 48 },
  busquedaFlota: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputBusquedaFlota: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingVertical: spacing.xs,
    color: colors.ink,
    fontSize: 13,
  },
  limpiarBusquedaFlota: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  vacioBusqueda: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filtrosFlota: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  filtroFlota: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: 11,
  },
  filtroFlotaActivo: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 1,
  },
  filtroFlotaPresionado: { opacity: 0.72 },
  filtroFlotaTexto: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  filtroFlotaTextoActivo: { color: colors.primaryDark, fontWeight: '800' },
  filtroFlotaCantidad: { minWidth: 20, height: 20, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', paddingHorizontal: 5, borderRadius: 999, backgroundColor: colors.border, color: colors.textMuted, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  filtroFlotaCantidadActiva: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
  vacioHistorial: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  vacioIconoHistorial: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: colors.neutralSoftBg },
  botonModal: { flex: 2, minHeight: 48 },
});
