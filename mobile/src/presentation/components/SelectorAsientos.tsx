// Archivo: mobile/src/presentation/components/SelectorAsientos.tsx
/** Permite seleccionar asientos y visualizar su distribución dentro del vehículo. */
import { useState } from 'react';
import { Platform, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  alternarAsientoSeleccionado,
  calcularAspectoVehiculo,
  calcularGeometriaPlanoVehiculo,
  crearLayoutAsientosPorVehiculo,
  detectarTipoVehiculo,
  esLayoutAsientosValido,
  numerarAsientos,
  normalizarLayoutVisualVehiculo,
} from './asientos/ModeloSelectorAsientos';
import type { LayoutAsiento, ModoGestionAsientos } from './asientos/ModeloSelectorAsientos';
import { styles } from './asientos/SelectorAsientos.styles';
import { EncabezadoSelectorAsientos } from './asientos/EncabezadoSelectorAsientos';
import { PlanoVehiculoAsientos } from './asientos/PlanoVehiculoAsientos';
import { ResumenSelectorAsientos } from './asientos/ResumenSelectorAsientos';
import { LeyendaEstadosAsientos } from './asientos/LeyendaEstadosAsientos';

export {
  LAYOUT_ASIENTOS_POR_DEFECTO,
  alternarAsientoSeleccionado,
  calcularAspectoVehiculo,
  calcularGeometriaPlanoVehiculo,
  calcularTotalAsientos,
  crearLayoutAsientosPorVehiculo,
  detectarTipoVehiculo,
  esLayoutAsientosValido,
  numerarAsientos,
  normalizarLayoutVisualVehiculo,
  validarSeleccionAsientos,
} from './asientos/ModeloSelectorAsientos';
export type { GeometriaPlanoVehiculo, LayoutAsiento, ModoGestionAsientos, TipoVehiculoAsientos } from './asientos/ModeloSelectorAsientos';
export { LeyendaEstadosAsientos } from './asientos/LeyendaEstadosAsientos';

interface Props {
  layout?: LayoutAsiento[] | null;
  /** Asientos que no se pueden elegir por estar reservados u ocupados. */
  bloqueados?: string[];
  ocupados?: string[];
  noDisponibles?: string[];
  /** Asientos vinculados a una solicitud activa, pendiente o aceptada. */
  reservados?: string[];
  reservadosPendientes?: string[];
  ocupadosConductor?: string[];
  modoConductor?: ModoGestionAsientos;
  onCambiarNoDisponibles?: (ids: string[]) => void;
  onCambiarOcupadosConductor?: (ids: string[]) => void;
  seleccionados: string[];
  maximoSeleccionable: number;
  precioPorAsiento: number;
  monedaCodigo?: string;
  monedaDecimales?: number;
  cantidadAsientos?: number;
  vehiculoModelo?: string | null;
  onChange: (ids: string[]) => void;
  deshabilitado?: boolean;
  /** Oculta el resumen interno cuando el contenedor ya presenta el total y los asientos. */
  mostrarResumenSeleccion?: boolean;
  /** Evita repetir el precio unitario cuando el pie muestra el total final. */
  mostrarPrecioPorAsiento?: boolean;
  /** Permite fijar la leyenda fuera del área desplazable en hojas inferiores. */
  mostrarLeyenda?: boolean;
  /** Ajusta el plano para que se vea completo en el primer paso de reserva. */
  compacto?: boolean;
  /** Permite que la pantalla anfitriona controle el título y el resumen de capacidad. */
  mostrarEncabezado?: boolean;
  mostrarResumenGestion?: boolean;
}


export function SelectorAsientos({
  layout,
  bloqueados = [],
  ocupados = [],
  noDisponibles = [],
  reservados = [],
  reservadosPendientes = [],
  ocupadosConductor = [],
  modoConductor,
  onCambiarNoDisponibles,
  onCambiarOcupadosConductor,
  seleccionados,
  maximoSeleccionable,
  precioPorAsiento,
  monedaCodigo,
  monedaDecimales,
  cantidadAsientos,
  vehiculoModelo,
  onChange,
  deshabilitado = false,
  mostrarResumenSeleccion = true,
  mostrarPrecioPorAsiento = true,
  mostrarLeyenda = true,
  compacto = false,
  mostrarEncabezado = true,
  mostrarResumenGestion = true,
}: Props) {
  const [asientoEnfocadoId, setAsientoEnfocadoId] = useState<string | null>(null);
  const { width: anchoVentana } = useWindowDimensions();
  const tipoVehiculo = detectarTipoVehiculo(vehiculoModelo);
  const pasajerosLayoutGuardado = layout?.filter(asiento => asiento.rol === 'pasajero') ?? [];
  const asientosBase = esLayoutAsientosValido(layout)
    ? layout
    : crearLayoutAsientosPorVehiculo(cantidadAsientos ?? Math.max(1, pasajerosLayoutGuardado.length || 4), vehiculoModelo);
  // La plantilla conserva los IDs guardados y adapta la distribución a la cantidad real de plazas.
  const asientos = normalizarLayoutVisualVehiculo(asientosBase, vehiculoModelo);
  const geometriaPlano = calcularGeometriaPlanoVehiculo(asientos, tipoVehiculo);
  const idsBloqueados = new Set(bloqueados);
  // En selección de pasajeros todos los estados ocupados quedan fuera de la selección.
  const idsBloqueadosSeleccion = new Set([
    ...idsBloqueados, ...ocupados, ...ocupadosConductor,
    ...noDisponibles, ...reservados, ...reservadosPendientes,
  ]);
  // En el modo conductor reflejamos de inmediato los cambios del borrador.
  const idsOcupados = new Set([...ocupados, ...ocupadosConductor]);
  const idsNoDisponibles = new Set(noDisponibles);
  const idsReservados = new Set(reservados);
  const idsReservadosPendientes = new Set(reservadosPendientes);
  const idsOcupadosConductor = new Set(ocupadosConductor);
  const pasajeros = asientos.filter(asiento => asiento.rol !== 'conductor');
  const resumenEstadosGestion = modoConductor
    ? pasajeros.reduce((resumen, asiento) => {
      if (idsNoDisponibles.has(asiento.id)) resumen.noDisponibles += 1;
      else if (idsReservados.has(asiento.id)) resumen.reservados += 1;
      else if (idsReservadosPendientes.has(asiento.id)) resumen.pendientes += 1;
      else if (idsOcupados.has(asiento.id) || idsBloqueados.has(asiento.id)) resumen.ocupados += 1;
      else resumen.libres += 1;
      return resumen;
    }, { libres: 0, ocupados: 0, reservados: 0, pendientes: 0, noDisponibles: 0 })
    : null;
  const plazasDelanteras = tipoVehiculo === 'camion'
    ? Math.min(2, pasajeros.length)
    : Math.min(1, pasajeros.length);
  const filasTraseras = Math.ceil(Math.max(0, pasajeros.length - plazasDelanteras) / 3);
  const denso = filasTraseras >= 3;
  const aspectoVehiculo = calcularAspectoVehiculo(tipoVehiculo, filasTraseras, geometriaPlano.altoPlano);
  // La altura del dibujo queda limitada por la pantalla para evitar desplazamiento vertical.
  const anchoPlanoVisible = Math.max(180, Math.min(compacto ? 240 : 300, anchoVentana - 40));
  const numerosPorId = numerarAsientos(asientos);

  const libres = pasajeros.filter(asiento => {
    if (modoConductor === 'no-disponible') {
      return !idsNoDisponibles.has(asiento.id)
        && !idsOcupados.has(asiento.id)
        && !idsReservados.has(asiento.id)
        && !idsReservadosPendientes.has(asiento.id)
        && !idsBloqueados.has(asiento.id);
    }
    if (modoConductor === 'ocupado') {
      return !idsNoDisponibles.has(asiento.id)
        && !idsOcupados.has(asiento.id)
        && !idsReservados.has(asiento.id)
        && !idsReservadosPendientes.has(asiento.id)
        && !idsBloqueados.has(asiento.id);
    }
    return !idsBloqueadosSeleccion.has(asiento.id);
  });
  const puedeElegir = seleccionados.length < maximoSeleccionable;
  const cantidad = modoConductor === 'no-disponible'
    ? idsNoDisponibles.size
    : modoConductor === 'ocupado'
      ? idsOcupadosConductor.size
      : seleccionados.length;
  const numerosElegidos = seleccionados
    .map(id => numerosPorId.get(id))
    .filter((numero): numero is number => typeof numero === 'number')
    .sort((a, b) => a - b);
  const textoCantidad = modoConductor === 'no-disponible'
    ? (cantidad ? `${cantidad} plaza${cantidad === 1 ? '' : 's'} no disponible${cantidad === 1 ? '' : 's'}` : 'Todas las plazas se ofrecen')
    : modoConductor === 'ocupado'
      ? (cantidad ? `${cantidad} plaza${cantidad === 1 ? '' : 's'} ocupada${cantidad === 1 ? '' : 's'} por acompañantes` : 'Sin plazas ocupadas por el conductor')
      : cantidad === 0
        ? 'Ningún asiento elegido'
        : `Asiento${cantidad === 1 ? '' : 's'} ${numerosElegidos.join(', ')} elegido${cantidad === 1 ? '' : 's'}`;
  const plazasOfrecidas = resumenEstadosGestion
    ? resumenEstadosGestion.libres + resumenEstadosGestion.reservados + resumenEstadosGestion.pendientes
    : 0;
  const asientoEnfocado = asientos.find(asiento => asiento.id === asientoEnfocadoId);
  const numeroAsientoEnfocado = asientoEnfocado
    ? numerosPorId.get(asientoEnfocado.id) ?? 0
    : 0;
  const estadoAsientoEnfocado = !asientoEnfocado
    ? ''
    : asientoEnfocado.rol === 'conductor'
      ? ('Conductor')
      : idsNoDisponibles.has(asientoEnfocado.id)
        ? 'No disponible'
        : idsReservados.has(asientoEnfocado.id)
          ? 'Reservado'
          : idsReservadosPendientes.has(asientoEnfocado.id)
            ? 'Pendiente'
            : idsOcupados.has(asientoEnfocado.id) || idsBloqueados.has(asientoEnfocado.id)
              ? 'Ocupado'
              : seleccionados.includes(asientoEnfocado.id)
                ? 'Elegido'
                : 'Libre';

  const darFeedbackSeleccion = () => {
    if (Platform.OS === 'ios') void Haptics.selectionAsync().catch(() => undefined);
  };

  const alTocar = (asiento: LayoutAsiento) => {
    if (asiento.rol === 'conductor' || deshabilitado || idsBloqueados.has(asiento.id)) return;
    setAsientoEnfocadoId(asiento.id);
    if (modoConductor === 'no-disponible') {
      if (idsReservados.has(asiento.id) || idsReservadosPendientes.has(asiento.id) || idsOcupados.has(asiento.id)) return;
      const siguientes = idsNoDisponibles.has(asiento.id)
        ? noDisponibles.filter(id => id !== asiento.id)
        : [...noDisponibles, asiento.id];
      darFeedbackSeleccion();
      onCambiarNoDisponibles?.(siguientes);
      return;
    }
    if (modoConductor === 'ocupado') {
      if (idsNoDisponibles.has(asiento.id) || idsReservados.has(asiento.id) || idsReservadosPendientes.has(asiento.id)) return;
      const siguientes = idsOcupadosConductor.has(asiento.id)
        ? ocupadosConductor.filter(id => id !== asiento.id)
        : [...ocupadosConductor, asiento.id];
      darFeedbackSeleccion();
      onCambiarOcupadosConductor?.(siguientes);
      return;
    }
    darFeedbackSeleccion();
    onChange(alternarAsientoSeleccionado(seleccionados, asiento.id, maximoSeleccionable, idsBloqueadosSeleccion));
  };

  return (
    <View style={[styles.contenedor, compacto && styles.contenedorCompacto]}>
      {mostrarEncabezado ? (
        <EncabezadoSelectorAsientos
          modoConductor={modoConductor}
          tipoVehiculo={tipoVehiculo}
          plazasLibres={libres.length}
          compacto={compacto}
        />
      ) : null}

      {mostrarResumenGestion && resumenEstadosGestion ? (
        <View style={styles.resumenEstadosGestion}>
          {[
            { etiqueta: 'Libres', cantidad: resumenEstadosGestion.libres },
            { etiqueta: 'Ocupados', cantidad: resumenEstadosGestion.ocupados },
            { etiqueta: 'Reservados', cantidad: resumenEstadosGestion.reservados },
            { etiqueta: 'Pendientes', cantidad: resumenEstadosGestion.pendientes },
            { etiqueta: 'No disponibles', cantidad: resumenEstadosGestion.noDisponibles },
          ].map(estado => (
            <View
              key={estado.etiqueta}
              accessibilityRole="text"
              accessibilityLabel={`${estado.etiqueta}: ${estado.cantidad}`}
              style={styles.resumenEstadoGestion}
            >
              <Text style={styles.resumenEstadoGestionCantidad}>{estado.cantidad}</Text>
              <Text style={styles.resumenEstadoGestionEtiqueta}>{estado.etiqueta}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={[styles.frenteFila, compacto && styles.frenteFilaCompacto]}>
        <View style={styles.lineaDecorativa} />
        <Text style={styles.etiquetaExtremo}>Frente</Text>
        <View style={styles.lineaDecorativa} />
      </View>

      <PlanoVehiculoAsientos
        geometria={geometriaPlano}
        aspectoVehiculo={aspectoVehiculo}
        anchoMaximo={anchoPlanoVisible}
        compacto={compacto}
        denso={denso}
        idsBloqueados={idsBloqueados}
        idsOcupados={idsOcupados}
        idsNoDisponibles={idsNoDisponibles}
        idsReservados={idsReservados}
        idsReservadosPendientes={idsReservadosPendientes}
        seleccionados={seleccionados}
        numerosPorId={numerosPorId}
        modoConductor={modoConductor}
        puedeElegir={puedeElegir}
        deshabilitado={deshabilitado}
        onTocar={alTocar}
      />

      <View style={[styles.baulFila, compacto && styles.baulFilaCompacto]}>
        <View style={styles.lineaDecorativa} />
        <Text style={styles.etiquetaExtremo}>Baúl</Text>
        <View style={styles.lineaDecorativa} />
      </View>

      {asientoEnfocado && !compacto ? (
        <View
          style={styles.estadoAsientoSeleccionado}
          accessibilityLiveRegion="polite"
          accessibilityRole="text"
          accessibilityLabel={asientoEnfocado.rol === 'conductor'
            ? `${'Conductor'}, asiento del conductor`
            : `Asiento ${numeroAsientoEnfocado} · ${estadoAsientoEnfocado}`}
        >
          <Text style={styles.estadoAsientoSeleccionadoTexto}>
            {asientoEnfocado.rol === 'conductor'
              ? `${'Conductor'} · Asiento del conductor`
              : `Asiento ${numeroAsientoEnfocado} · ${estadoAsientoEnfocado}`}
          </Text>
        </View>
      ) : null}
      {mostrarResumenGestion && modoConductor && resumenEstadosGestion ? (
        <View style={styles.plazasOfrecidas} accessibilityRole="text">
          <Text style={styles.plazasOfrecidasTexto}>
            {plazasOfrecidas} {plazasOfrecidas === 1 ? 'plaza ofrecida' : 'plazas ofrecidas'} de {pasajeros.length}
          </Text>
        </View>
      ) : null}
      <ResumenSelectorAsientos
        modoConductor={modoConductor}
        textoCantidad={textoCantidad}
        precioPorAsiento={precioPorAsiento}
        monedaCodigo={monedaCodigo}
        monedaDecimales={monedaDecimales}
        mostrarResumenSeleccion={mostrarResumenSeleccion}
        mostrarPrecioPorAsiento={mostrarPrecioPorAsiento}
        mostrarLeyenda={mostrarLeyenda}
        compacto={compacto}
      />
    </View>
  );
}
