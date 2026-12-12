// Archivo: mobile/src/presentation/hooks/useDetallesAdicionalesPublicacion.ts
import { useState } from 'react';

type MostrarAviso = (titulo: string, mensaje: string, tipo?: 'advertencia' | 'error') => void;

/** Mantiene descripción, paradas y condiciones que acompañan al viaje. */
export function useDetallesAdicionalesPublicacion(mostrarAviso: MostrarAviso) {
  const [descripcion, setDescripcion] = useState('');
  const [paradasViaje, setParadasViaje] = useState<string[]>([]);
  const [nuevaParada, setNuevaParada] = useState('');
  const [aceptaPaquetes, setAceptaPaquetes] = useState(false);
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

  const agregarParada = () => {
    const nombre = nuevaParada.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) {
      mostrarAviso('Parada incompleta', 'Ingresá una localidad o un punto de parada con al menos 2 caracteres.');
      return;
    }
    const clave = normalizarParada(nombre);
    const duplicada = paradasViaje.some(parada => normalizarParada(parada) === clave);
    if (duplicada) {
      mostrarAviso('Parada repetida', 'Esa parada ya está en la lista.');
      return;
    }
    if (paradasViaje.length >= 20) {
      mostrarAviso('Límite de paradas', 'Podés agregar hasta 20 paradas al viaje.');
      return;
    }

    setParadasViaje(actuales => [...actuales, nombre]);
    setNuevaParada('');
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
    eliminarParada,
    aceptaPaquetes,
    setAceptaPaquetes,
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
