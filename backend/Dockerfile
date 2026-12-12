# Archivo: backend/Dockerfile
# Debian Trixie fue validado en Apple Silicon: Python ARM64 ejecuta correctamente.
# Ambas etapas usan la misma base para mantener ABI y bibliotecas del sistema compatibles.
# En despliegues se puede fijar una variante explícita con --build-arg PYTHON_IMAGE=...
ARG PYTHON_IMAGE=python:3.12-trixie

FROM ${PYTHON_IMAGE} AS dependencias

ENV VIRTUAL_ENV=/opt/venv \
    PATH="/opt/venv/bin:$PATH" \
    PIP_NO_CACHE_DIR=1

WORKDIR /build

# Formato exec: no depende de /bin/sh -c durante la construcción.
RUN ["python", "-m", "venv", "/opt/venv"]

COPY backend/requirements.txt /build/requirements.txt

RUN ["python", "-m", "pip", "install", "--upgrade", "pip"]
RUN ["python", "-m", "pip", "install", "-r", "/build/requirements.txt"]


FROM ${PYTHON_IMAGE} AS runtime

ENV VIRTUAL_ENV=/opt/venv \
    PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY --from=dependencias /opt/venv /opt/venv
COPY --chown=10001:10001 backend/ /app/

# También se evita el shell para preparar el usuario y los permisos de runtime.
RUN ["groupadd", "--system", "--gid", "10001", "ruta"]
RUN ["useradd", "--system", "--uid", "10001", "--gid", "ruta", "--home-dir", "/home/ruta", "--create-home", "--shell", "/usr/sbin/nologin", "ruta"]
RUN ["mkdir", "-p", "/data"]
RUN ["chown", "10001:10001", "/data"]

USER 10001:10001

EXPOSE 8102

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8102/mobile/health', timeout=3)" || exit 1

# El script conserva la validación de WEB_CONCURRENCY y usa exec para Gunicorn.
CMD ["sh", "/app/start_api.sh"]
