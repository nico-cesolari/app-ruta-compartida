# Correcciones de verificación y pantalla de éxito

Reemplaza exactamente estos tres archivos en la raíz del proyecto:

- mobile/src/presentation/screens/PantallaCorreo.tsx
- mobile/src/presentation/screens/PantallaRegistroExitoso.tsx
- mobile/src/presentation/navigation/NavegadorAplicacion.tsx

Cambios incluidos:
1. El encabezado del paso 3 ahora dice "Verificá tu correo".
2. El texto de ayuda habla de seis dígitos, acorde al contrato numérico del backend.
3. La verificación OTP se considera exitosa inmediatamente cuando `confirmarRegistro` responde correctamente.
4. La actualización del perfil personal se realiza al pulsar "Entrar a Ruta Compartida", después de que se muestra la animación.
5. Si guardar el perfil falla, se muestra el error en la pantalla de éxito y se permite reintentar; no se presenta erróneamente como un código OTP inválido.
6. Se muestra un spinner mientras se finaliza el perfil.

No modifica el backend, `.env`, claves, usuarios ni datos de Supabase.
