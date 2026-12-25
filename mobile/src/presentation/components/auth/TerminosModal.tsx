// Archivo: mobile/src/presentation/components/auth/TerminosModal.tsx
/** Muestra los términos y condiciones antes de completar el registro. */
import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../../core/theme/theme';
import { PrimaryButton } from '../PrimaryButton';
import { ScreenContainer } from '../ScreenContainer';
import { ManijaPanelInferior } from '../ManijaPanelInferior';

const SECCIONES_TERMINOS = [
  { titulo: '1. Aceptación', texto: 'Al crear una cuenta o iniciar sesión en Ruta Compartida aceptás estos Términos y Condiciones.' },
  { titulo: '2. Uso del servicio', texto: 'La app conecta conductores y pasajeros que comparten un mismo trayecto. Ruta Compartida no es una empresa de transporte ni presta el servicio de traslado.' },
  { titulo: '3. Responsabilidad del usuario', texto: 'Sos responsable de la veracidad de tus datos y de cumplir las normas de tránsito y la legislación vigente.' },
  { titulo: '4. Datos personales y ubicación', texto: 'Tratamos tus datos personales para facilitar el funcionamiento de la aplicación, según la Política de Privacidad.' },
  { titulo: '5. Edad mínima', texto: 'Ruta Compartida está disponible únicamente para personas de 18 años o más. La fecha de nacimiento se solicita antes del inicio de sesión y se valida nuevamente en el servidor antes de crear una cuenta. Si no se cumple la edad mínima, no se crea una cuenta. Actualmente no existe un proceso de alta para menores mediante una simple autorización familiar.' },
  { titulo: '6. Imágenes y contenido de terceros', texto: 'Solo podés subir imágenes y otros contenidos que hayas creado o para los que tengas autorización suficiente. No publiques obras, fotografías, marcas o imágenes de terceros sin permiso o una base legal válida. Sos responsable de contar con los derechos y autorizaciones necesarios.' },
  { titulo: '7. Reclamos sobre contenido', texto: 'El titular de derechos o su representante puede denunciar contenido desde Ayuda y soporte, identificando la obra, el contenido cuestionado, sus datos de contacto y el motivo del reclamo. Podemos limitar o retirar contenido mientras revisamos una denuncia y tomar medidas ante infracciones reiteradas. Los datos del representante formal de derechos de autor se publicarán cuando haya sido designado y registrado según corresponda.' },
  { titulo: '8. Modificaciones', texto: 'Podemos actualizar estos términos. Publicaremos la versión vigente dentro de la aplicación.' },
];

const SECCIONES_PRIVACIDAD = [
  { titulo: '1. Datos que utiliza la app', texto: 'Tratamos los datos de cuenta y perfil que ingresás, los datos del vehículo y de la licencia que aportás para habilitar el rol conductor, los viajes y reservas en los que participás, tus mensajes y los datos técnicos necesarios para mantener segura la cuenta.' },
  { titulo: '2. Ubicación', texto: 'Con tu permiso, usamos la ubicación para ayudarte a definir el origen y destino o mostrar viajes cercanos. Cuando iniciás voluntariamente una sesión de ubicación en un viaje activo, la app puede continuar actualizando tu ubicación en segundo plano mientras esa sesión permanezca activa. La ubicación compartida se muestra a las personas autorizadas que participan de ese viaje. Podés administrar los permisos desde los ajustes del dispositivo y detener la sesión desde la app.' },
  { titulo: '3. Licencia y análisis asistido', texto: 'Para solicitar el alta como conductor, podés aportar una imagen de tu licencia. La imagen se guarda en almacenamiento privado. Solo después de que aceptes expresamente el consentimiento específico, enviamos esa imagen a OpenAI para extraer los datos visibles del nombre y el vencimiento. El análisis puede equivocarse y no certifica la autenticidad del documento ni consulta registros oficiales. La licencia no se comparte con otros pasajeros.' },
  { titulo: '4. Uso y proveedores', texto: 'Utilizamos la información para operar la cuenta, coordinar viajes y reservas, gestionar envíos, prevenir abusos y ofrecer soporte. Algunos datos se procesan mediante proveedores de infraestructura, almacenamiento y análisis necesarios para prestar esas funciones. Cada proveedor procesa la información según sus condiciones y políticas aplicables.' },
  { titulo: '5. Información visible para otras personas', texto: 'Los datos necesarios para coordinar una reserva —por ejemplo, tu nombre, foto de perfil, ruta, vehículo o mensajes— pueden ser visibles para las personas que participan en el viaje. La ubicación en tiempo real solo se muestra durante una sesión de seguimiento compartida autorizada. No compartas documentos ni información sensible por chat.' },
  { titulo: '6. Seguridad, conservación y eliminación', texto: 'Protegé tus credenciales y avisá si detectás actividad que no reconocés. Conservamos los datos mientras sean necesarios para prestar el servicio, atender obligaciones aplicables y resolver reclamos. Podés solicitar la eliminación de tu cuenta desde la app; al eliminarla, también retiramos los objetos privados de identidad asociados que controla Ruta Compartida, sujeto a las obligaciones legales de conservación.' },
  { titulo: '7. Edad y datos de menores', texto: 'La aplicación está limitada a personas de 18 años o más. La fecha se comprueba antes del registro y el backend vuelve a validarla. La edad es autodeclarada y no constituye por sí misma una verificación documental de identidad. No se admite actualmente un alta de menores por autorización parental.' },
  { titulo: '8. Imágenes y derechos', texto: 'Las imágenes compartidas pueden contener datos personales y estar protegidas por derechos de autor, imagen, marcas o privacidad. No subas material de terceros sin autorización suficiente. Para solicitar revisión o retiro, contactá Ayuda y soporte e identificá el contenido y el derecho afectado.' },
  { titulo: '9. Notificaciones por correo', texto: 'Las comunicaciones opcionales por correo deben permitir darse de baja mediante un enlace visible. Los mensajes necesarios para autenticación, seguridad, recuperación de acceso, pagos y funcionamiento esencial de la cuenta pueden seguir enviándose cuando sean necesarios para prestar el servicio.' },
  { titulo: '10. Consultas y derechos', texto: 'Podés solicitar acceso, corrección o eliminación de tus datos mediante los canales oficiales de soporte de Ruta Compartida. Antes de publicar, esta política debe revisarse junto con los proveedores, las transferencias internacionales y la normativa aplicable.' },
];

interface Props {
  visible: boolean;
  onCerrar: () => void;
  /** Elige qué documento legal mostrar. */
  modo?: 'terminos' | 'privacidad';
  /** Si se omite, el modal es solo de lectura (un único botón "Cerrar"). */
  onAceptar?: () => void;
}

export function TerminosModal({ visible, onCerrar, modo = 'terminos', onAceptar }: Props) {
  const secciones = modo === 'privacidad' ? SECCIONES_PRIVACIDAD : SECCIONES_TERMINOS;
  const tituloDocumento = modo === 'privacidad' ? 'Política de Privacidad' : 'Términos y Condiciones';
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCerrar}
    >
      <ScreenContainer>
        <ManijaPanelInferior />
        <Text style={styles.titulo}>{tituloDocumento}</Text>
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {secciones.map(s => (
            <View key={s.titulo} style={styles.seccion}>
              <Text style={styles.subtitulo}>{s.titulo}</Text>
              <Text style={styles.texto}>{s.texto}</Text>
            </View>
          ))}
        </ScrollView>
        {onAceptar ? (
          <>
            <PrimaryButton titulo="Aceptar y continuar" onPress={onAceptar} />
            <View style={styles.separador} />
            <PrimaryButton titulo="Cerrar" onPress={onCerrar} secundario />
          </>
        ) : (
          <PrimaryButton titulo="Cerrar" onPress={onCerrar} />
        )}
      </ScreenContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  titulo: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  scroll: { flex: 1, marginBottom: spacing.md },
  seccion: { marginBottom: spacing.md },
  subtitulo: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  texto: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  separador: { height: spacing.sm },
});