# Archivo: mobile/Dockerfile
# Entorno Node aislado para Metro, Jest, TypeScript y Expo Development Client.
# Node 22 sobre Debian Trixie: Bookworm presentó errores de ejecución de binarios en este Docker Desktop.
FROM node:22.23.5-trixie-slim

WORKDIR /workspace/mobile

ENV EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0

COPY docker-entrypoint.sh /usr/local/bin/mobile-entrypoint

# Normaliza CRLF y valida el script durante el build.
# Se invoca mediante /bin/sh explícito para no depender del exec de un script #!.
RUN ["sed", "-i", "s/\\r$//", "/usr/local/bin/mobile-entrypoint"]
RUN ["sh", "-n", "/usr/local/bin/mobile-entrypoint"]

EXPOSE 9000 19000 19001 19002

ENTRYPOINT ["/bin/sh", "/usr/local/bin/mobile-entrypoint"]
CMD ["npx", "expo", "start", "--dev-client", "--lan", "--port", "9000", "--clear"]
