/**
 * Archivo: mobile/index.js
 * Responsabilidad: Registra el componente raíz único para iOS y Android.
 * Diseño de sistemas: Entry point compartido de Expo.
 * Principio SOLID: SRP: registra la aplicación sin duplicar inicialización.
 */
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
