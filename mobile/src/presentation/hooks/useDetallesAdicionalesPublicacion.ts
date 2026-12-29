// Archivo: mobile/src/presentation/hooks/useDetallesAdicionalesPublicacion.ts
import { useState } from 'react';

type MostrarAviso = (titulo: string, mensaje: string, tipo?: 'advertencia' | 'error') => void;

/** Mantiene descripción, paradas y condiciones que acompañan al viaje. */
export function useDetallesAdicionalesPublicacion(mostrarAviso: MostrarAviso) {
  const [descripcion, setDescripcion] = useState('');
  const [paradasViaje, setParadasViaje] = useState<string[]>([]);
  const [nuevaParada, setNuevaParada] = useState('');
  const [aceptaPaquetes, setAceptaPaquetes] = useState(false);
  const [aceptaEquipaje, setAceptaEquipaje] = useState(false);
  const [aceptaMascotas, setAceptaMascotas] = useState(false);
  const [condicionesMascotas, setCondicionesMascotas] = useState('');
  const [aceptaBebes, setAceptaBebes] = useState(false);
  const [condicionesBebes, setCondicionesBebes] = useState('');

  const normalizarParada = (valor: string) => valor
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR');

  const agregarParadaNombre = (valor: string): boolean => {
    const nombre = valor.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) {
      mostrarAviso('Parada incompleta', 'Ingresá una localidad con al menos 2 caracteres.');
      return false;
    }
    const clave = normalizarParada(nombre);
    if (paradasViaje.some(parada => normalizarParada(parada) === clave)) {
      mostrarAviso('Parada repetida', 'Esa ciudad ya está seleccionada.');
      return false;
    }
    if (paradasViaje.length >= 20) {
      mostrarAviso('Límite de paradas', 'Podés agregar hasta 20 paradas al viaje.');
      return false;
    }
    setParadasViaje(actuales => [...actuales, nombre]);
    return true;
  };

  const agregarParada = () => {
    if (agregarParadaNombre(nuevaParada)) setNuevaParada('');
  };

  const eliminarParada = (indice: number) => {
    if (!Number.isInteger(indice) || indice < 0 || indice >= paradasViaje.length) return;
    setParadasViaje(actuales => actuales.filter((_parada, actual) => actual !== indice));
  };

  return {
    descripcion,
    setDescripcion,
    paradasViaje,
    nuevaParada,
    setNuevaParada,
    agregarParada,
    agregarParadaNombre,
    eliminarParada,
    aceptaPaquetes,
    setAceptaPaquetes,
    aceptaEquipaje,
    setAceptaEquipaje,
    aceptaMascotas,
    setAceptaMascotas,
    condicionesMascotas,
    setCondicionesMascotas,
    aceptaBebes,
    setAceptaBebes,
    condicionesBebes,
    setCondicionesBebes,
  };
}
