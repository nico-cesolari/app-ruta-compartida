<!-- Archivo: docs/backend/adjuntos-privados-del-chat.md -->
# Adjuntos privados del chat (Fase 1)

La app móvil no recibe la service-role key y nunca guarda enlaces permanentes a archivos. FastAPI valida los adjuntos, normaliza imágenes y guarda únicamente las claves privadas de objeto dentro del mensaje. Cada consulta a la conversación genera URLs firmadas de una hora para el participante autenticado.

## Configuración de Supabase Storage

En producción o en despliegues con varias instancias usá Supabase Storage privado. Configurá estas variables en el entorno del **backend** (nunca en el cliente móvil):

```dotenv
SUPABASE_URL=https://TU_PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=TU_SERVICE_ROLE_KEY
SUPABASE_CHAT_MEDIA_BUCKET=chat-media
```

En la primera subida el backend comprueba el bucket y, si no existe, lo crea como **privado** con límite de 15 MB por archivo. Si el bucket existente está marcado como público, el backend se detiene con un error y no cambia su visibilidad automáticamente. Si las credenciales de Supabase están configuradas de forma incompleta, también se muestra un error explícito.

### Desarrollo local sin Supabase

Cuando **ambas** variables `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` están vacías, el backend usa almacenamiento local persistente para que puedas probar fotos, JPG/JPEG y PDF sin crear un proyecto externo. En Docker guarda en `/data/chat-media` dentro del volumen persistente; fuera de Docker, usa `backend/data/chat-media`. Podés personalizarlo con `CHAT_MEDIA_LOCAL_DIR`.

Las descargas locales se sirven solamente con URLs firmadas HMAC de duración limitada (una hora); no se expone el directorio ni hay fallback a enlaces públicos. Para despliegues con varias instancias, usá Supabase, porque cada instancia local tendría su propio disco.

## Validaciones del backend

- Máximo 10 adjuntos por envío, 15 MB por archivo.
- Lista positiva de extensiones/MIME para JPEG/PNG/WebP, PDF, Word, Excel, PowerPoint, TXT/CSV y ZIP. Ejecutables y scripts no se aceptan.
- Se valida el contenido real: decodificación de imágenes, firma de PDF, estructura ZIP y documentos Office.
- Las imágenes se orientan con EXIF, comprimen a JPEG de hasta 1600 px y calidad 70, y reciben miniatura de hasta 400 px.
- Los objetos no son públicos. La API comprueba que el usuario sea participante del chat antes de emitir un enlace firmado de 60 minutos.

## Nota de despliegue

Los cambios usan el backend FastAPI existente y su persistencia actual; no requieren migración SQL porque los metadatos de adjunto se versionan dentro del campo `contenido` de cada mensaje y la API los presenta como campos tipados. El backend crea automáticamente el bucket privado si falta, siempre que las credenciales de Supabase permitan administrar Storage.


## Ubicaciones en el chat (fases 2 y 3)

El backend registra las ubicaciones en el historial de mensajes y ofrece endpoints autenticados para compartir ubicación fija y sesiones en tiempo real:

- `POST /chat/{viaje|amigo}/{conversacion_id}/ubicacion`
- `POST /chat/{viaje|amigo}/{conversacion_id}/ubicacion-tiempo-real`
- `PUT /chat/{viaje|amigo}/{conversacion_id}/ubicacion-tiempo-real/{sesion_id}`
- `GET /chat/{viaje|amigo}/{conversacion_id}/ubicacion-tiempo-real`
- `DELETE /chat/{viaje|amigo}/{conversacion_id}/ubicacion-tiempo-real/{sesion_id}`

El servidor valida que quien llama sea participante, bloquea compartir si alguna de las cuentas bloqueó a la otra y, para tiempo real, exige chat de viaje con reserva aceptada y la ventana de salida. Las sesiones vencen en el servidor (máximo 8 horas) y se purgan sus coordenadas después del período de retención.

### Cliente móvil y permisos

- El cliente nativo Android usa un servicio foreground de tipo `location`, con notificación persistente, actualización cada 10 segundos o 25 metros, recuperación de configuración tras reinicio del proceso y parada al vencer la sesión o si el servidor responde 401/403/404/409.
- En iOS usa `CLLocationManager`, `allowsBackgroundLocationUpdates`, `startMonitoringSignificantLocationChanges` y el modo de fondo `location`. Se solicita autorización **Siempre** antes de crear la sesión en segundo plano.
- El cliente en primer plano mantiene además un watcher y consulta el estado de la sesión cada 5 segundos. El backend no almacena un historial de puntos: solo conserva la última coordenada y la purga 24 horas después de finalizar o expirar.
- Los cambios de permisos nativos están en `mobile/android/app/src/main/AndroidManifest.xml` y `mobile/ios/MiApp/Info.plist`. El bridge iOS se incluye en `mobile/ios/MiApp.xcodeproj/project.pbxproj`; Android registra `LiveLocationTrackingPackage` y `LiveLocationTrackingService`.

**Requiere un nuevo build nativo** en iOS y Android; no basta con recargar JavaScript. La aplicación necesita permiso de ubicación en segundo plano durante la sesión y debe mostrar la notificación/indicador del sistema. Los sistemas operativos pueden limitar las actualizaciones por ahorro de batería, falta de señal o políticas del fabricante. Si la persona fuerza el cierre de la app desde el selector de aplicaciones, iOS puede detener el seguimiento hasta que vuelva a abrirla; la expiración del servidor sigue aplicándose aunque no llegue ninguna actualización.

### Dependencias y validación

No se agregaron paquetes npm nuevos: el proyecto ya incluye `react-native-maps`, `react-native-geolocation-service`, `react-native-image-picker`, `@react-native-documents/picker`, `react-native-image-viewing`, `@react-native-camera-roll/camera-roll`, `react-native-share` y `react-native-fs`. El cliente usa Expo/React Native con prebuild y módulos nativos incluidos en los proyectos iOS/Android. Los cambios de permisos o de servicios en segundo plano requieren regenerar e instalar un Development Client nativo; no alcanza con recargar Metro.

El backend utiliza el gateway compartido `compartido.almacenamiento_privado`. En producción requiere Supabase Storage privado; en desarrollo local admite el adaptador de disco privado. La API no devuelve claves de Storage al cliente. Las URLs firmadas duran una hora. Al eliminar una cuenta se encolan las referencias de medios para limpieza durable; el worker reintenta si Storage está temporalmente indisponible.

**Notificaciones:** la API registra tokens Expo por dispositivo y escribe eventos en un outbox durable. El worker los envía mediante Expo Push cuando está configurado `EXPO_ACCESS_TOKEN`; los fallos quedan para reintento. Las notificaciones dentro de la app siguen disponibles aunque el envío push esté sin configurar. Verificá credenciales y token de cada dispositivo en un build nativo antes de producción.
