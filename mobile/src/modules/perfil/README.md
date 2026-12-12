<!-- Archivo: mobile/src/modules/perfil/README.md -->
# Módulo Perfil

Perfil es dueño de la edición y persistencia de los datos públicos de la persona.
Identidad define el contrato de User y Session; Perfil consume la API pública de
Identidad sin duplicar el modelo.

- `domain/`: puerto de actualización de perfil.
- `application/`: caso de uso `UpdateProfileUseCase`.
- `data/`: adaptación de `PUT /me` y mapeo del DTO al User público.
- `index.ts`: API pública del módulo.

Métodos de pago están separados en Pagos. El contexto global de sesión sigue
coordinando la actualización de la sesión autenticada y los efectos de plataforma.
