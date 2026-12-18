/**
 * Archivo: mobile/src/presentation/context/AuthContext.tsx
 * Responsabilidad: Comparte estado («auth context»).
 * Diseño de sistemas: Provider / Context (Observer).
 * Principio SOLID: SRP: contexto acotado.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppError } from '../../core/errors/AppError';
import type { Session, User } from '../../modules/identidad';
import { container } from '../../di/container';
import { detenerTodosLosSeguimientosChat } from '../../core/location/ChatLocationTask';
import { darDeBajaTokenPush, registrarTokenPushSiAutorizado } from '../utils/notificacionesPush';

/** Proveedor social que está procesando un inicio de sesión. */
export type ProveedorSocial = 'google' | 'apple';

interface AuthContextValue {
  usuario: User | null;
  restaurando: boolean;
  reintentarRestauracion: () => Promise<void>;
  /** true mientras cualquier login social está en curso. */
  cargando: boolean;
  restauracionFallida: boolean;
  /** Cuál proveedor está en curso (para mostrar el spinner solo en su botón). */
  proveedorActivo: ProveedorSocial | null;
  error: string | null;
  registrar: (correo: string, contrasena: string, fechaNacimiento: string) => Promise<void>;
  confirmarRegistro: (correo: string, codigo: string) => Promise<void>;
  reenviarCodigoRegistro: (correo: string) => Promise<void>;
  solicitarRecuperacionContrasena: (correo: string) => Promise<void>;
  restablecerContrasena: (token: string, contrasena: string) => Promise<void>;
  iniciarSesionConGoogle: (fechaNacimiento?: string) => Promise<boolean>;
  iniciarSesionConApple: (fechaNacimiento?: string) => Promise<boolean>;
  iniciarSesionConCorreo: (correo: string, contrasena: string) => Promise<void>;
  cancelarInicioSocialPendiente: () => void;
  /** Indica la transición animada inmediatamente después de autenticar. */
  ingresando: boolean;
  cerrarSesion: () => Promise<void>;
  /** Reemplaza el usuario en memoria (después de editar el perfil). */
  actualizarUsuario: (usuario: User) => void;
  limpiarError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<User | null>(null);
  const [restaurando, setRestaurando] = useState(true);
  const [restauracionFallida, setRestauracionFallida] = useState(false);
  const usuarioActualRef = useRef<User | null>(null);
  const restauracionInicialCompletaRef = useRef(false);
  const restauracionEnCursoRef = useRef(false);
  // Actualiza la referencia durante el render para evitar restaurar por encima
  // de un login que acaba de completarse.
  usuarioActualRef.current = usuario;
  const [ingresando, setIngresando] = useState(false);
  const temporizadorIngreso = useRef<ReturnType<typeof setTimeout> | null>(null);

  const iniciarTransicionIngreso = useCallback(() => {
    if (temporizadorIngreso.current) clearTimeout(temporizadorIngreso.current);
    setIngresando(true);
    temporizadorIngreso.current = setTimeout(() => {
      temporizadorIngreso.current = null;
      setIngresando(false);
    }, 850);
  }, []);

  useEffect(() => () => {
    if (temporizadorIngreso.current) clearTimeout(temporizadorIngreso.current);
  }, []);

  // Si el usuario ya autorizó los avisos en este dispositivo, vuelve a asociar
  // el token al recuperar sesión o iniciar sesión, sin mostrar otro diálogo.
  useEffect(() => {
    if (!usuario?.googleId) return;
    // Si cambia la sesión mientras consultamos permisos, el registro de la cuenta
    // anterior queda invalidado antes de asociar el token al backend.
    let vigente = true;
    void registrarTokenPushSiAutorizado(() => vigente).catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [usuario?.googleId]);
  const [proveedorActivo, setProveedorActivo] =
    useState<ProveedorSocial | null>(null);
  const [error, setError] = useState<string | null>(null);

  const manejarError = useCallback((e: unknown) => {
    if (e instanceof AppError) {
      if (e.code !== 'CANCELADO') {
        setError(e.message);
      }
      return;
    }
    if (__DEV__) console.warn('Error auth:', e);
    setError('Ocurrió un error inesperado.');
  }, []);

  // Restaura la sesión y distingue una ausencia de sesión de un fallo de red.
  const restaurarSesion = useCallback(async () => {
    if (restauracionEnCursoRef.current || usuarioActualRef.current) return;

    restauracionEnCursoRef.current = true;
    setRestaurando(true);
    setRestauracionFallida(false);
    setError(null);

    try {
      const sesion = await container.restoreSession.ejecutar();

      if (sesion) {
        const perfilIncompleto =
          sesion.usuario.nombreConfirmado !== true ||
          !sesion.usuario.fechaNacimiento;

        if (perfilIncompleto) {
          await container.signOut.ejecutar().catch(() => undefined);
          container.viajesApi.invalidarCache();

          usuarioActualRef.current = null;
          setUsuario(null);
          return;
        }

        usuarioActualRef.current = sesion.usuario;
        setUsuario(sesion.usuario);
      }

      setRestauracionFallida(false);
    } catch (e) {
      setRestauracionFallida(true);
      manejarError(e);
    } finally {
      restauracionInicialCompletaRef.current = true;
      restauracionEnCursoRef.current = false;
      setRestaurando(false);
    }
  }, [manejarError]);

  const reintentarRestauracion = useCallback(() => restaurarSesion(), [restaurarSesion]);

  useEffect(() => {
    container.configurarIdentidad();
    void restaurarSesion();
  }, [restaurarSesion]);

  useEffect(() => {
    const desuscribir = NetInfo.addEventListener(estado => {
      if (!restauracionInicialCompletaRef.current || usuarioActualRef.current) return;
      // En Wi-Fi local puede no haber Internet público y sí acceso a la API de la Mac.
      if (estado.isConnected !== true) return;
      void restaurarSesion();
    });
    return desuscribir;
  }, [restaurarSesion]);

  // Si la app vuelve desde segundo plano y la red ya está disponible, intenta
  // recuperar la sesión aunque NetInfo no emita un nuevo cambio de conectividad.
  useEffect(() => {
    let estadoAnterior = AppState.currentState;
    const suscripcion = AppState.addEventListener('change', estado => {
      const vuelveAlFrente = estadoAnterior !== 'active' && estado === 'active';
      estadoAnterior = estado;
      if (
        vuelveAlFrente
        && restauracionInicialCompletaRef.current
        && !usuarioActualRef.current
      ) {
        void restaurarSesion();
      }
    });
    return () => suscripcion.remove();
  }, [restaurarSesion]);

  /** Flujo común de login social (Google / Apple). */
  const entrar = useCallback(
    async (proveedor: ProveedorSocial, accion: () => Promise<Session>): Promise<boolean> => {
      setError(null);
      setProveedorActivo(proveedor);
      try {
        const sesion = await accion();
        iniciarTransicionIngreso();
        usuarioActualRef.current = sesion.usuario;
        setUsuario(sesion.usuario);
        return false;
      } catch (e) {
        if (e instanceof AppError && e.code === 'EDAD_REQUERIDA') {
          setError(null);
          return true;
        }

        manejarError(e);
        throw e;
      } finally {
        setProveedorActivo(null);
      }
    },
    [manejarError, iniciarTransicionIngreso],
  );

  const iniciarSesionConGoogle = useCallback(
    (fechaNacimiento?: string) => entrar('google', () => container.signIn.ejecutar(fechaNacimiento)),
    [entrar],
  );

  const iniciarSesionConApple = useCallback(
    (fechaNacimiento?: string) => entrar('apple', () => container.signInWithApple.ejecutar(fechaNacimiento)),
    [entrar],
  );

  const cancelarInicioSocialPendiente = useCallback(() => {
    container.signIn.cancelarPendiente();
    container.signInWithApple.cancelarPendiente();
  }, []);

  /** Primer paso del registro: fecha de nacimiento validada antes de enviar credenciales. */
  const registrar = useCallback(async (
    correo: string, contrasena: string, fechaNacimiento: string,
  ) => {
    await container.registerWithEmail.ejecutar(correo, contrasena, fechaNacimiento);
  }, []);

  const solicitarRecuperacionContrasena = useCallback(async (correo: string) => {
    await container.requestPasswordRecovery.ejecutar(correo);
  }, []);

  const restablecerContrasena = useCallback(async (token: string, contrasena: string) => {
    await container.resetPassword.ejecutar(token, contrasena);
  }, []);

  /** Completa la cuenta cuando el usuario demuestra acceso al correo. */
  const confirmarRegistro = useCallback(async (correo: string, codigo: string) => {
    const sesion = await container.registerWithEmail.confirmar(correo, codigo);
    iniciarTransicionIngreso();
    usuarioActualRef.current = sesion.usuario;
    setUsuario(sesion.usuario);
  }, [iniciarTransicionIngreso]);

  const reenviarCodigoRegistro = useCallback(async (correo: string) => {
    await container.registerWithEmail.reenviar(correo);
  }, []);

  const iniciarSesionConCorreo = useCallback(
    async (correo: string, contrasena: string) => {
      const sesion = await container.signInWithEmail.ejecutar(correo, contrasena);
      iniciarTransicionIngreso();
      usuarioActualRef.current = sesion.usuario;
      setUsuario(sesion.usuario);
    },
    [iniciarTransicionIngreso],
  );

  const cerrarSesion = useCallback(async () => {
    setError(null);
    cancelarInicioSocialPendiente();
    // Un fallo al detener tareas en segundo plano no debe impedir cerrar sesión.
    await darDeBajaTokenPush().catch(() => undefined);
    await detenerTodosLosSeguimientosChat().catch(() => undefined);
    try {
      await container.signOut.ejecutar();
    } finally {
      container.viajesApi.invalidarCache();
      if (temporizadorIngreso.current) clearTimeout(temporizadorIngreso.current);
      temporizadorIngreso.current = null;
      setIngresando(false);
      setProveedorActivo(null);
      usuarioActualRef.current = null;
      setUsuario(null);
    }
  }, [cancelarInicioSocialPendiente]);

  const actualizarUsuario = useCallback((u: User) => {
    usuarioActualRef.current = u;
    setUsuario(u);
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  const valor = useMemo(
    () => ({
      usuario,
      restaurando,
      reintentarRestauracion,
      restauracionFallida,
      cargando: proveedorActivo !== null,
      proveedorActivo,
      ingresando,
      error,
      registrar,
      confirmarRegistro,
      reenviarCodigoRegistro,
      solicitarRecuperacionContrasena,
      restablecerContrasena,
      iniciarSesionConGoogle,
      iniciarSesionConApple,
      iniciarSesionConCorreo,
      cancelarInicioSocialPendiente,
      cerrarSesion,
      actualizarUsuario,
      limpiarError,
    }),
    [
      usuario,
      restaurando,
      reintentarRestauracion,
      restauracionFallida,
      ingresando,
      proveedorActivo,
      error,
      registrar,
      confirmarRegistro,
      reenviarCodigoRegistro,
      solicitarRecuperacionContrasena,
      restablecerContrasena,
      iniciarSesionConGoogle,
      iniciarSesionConApple,
      iniciarSesionConCorreo,
      cancelarInicioSocialPendiente,
      cerrarSesion,
      actualizarUsuario,
      limpiarError,
    ],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  }
  return ctx;
}