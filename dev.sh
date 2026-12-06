#!/usr/bin/env bash
# Archivo: dev.sh
# Responsabilidad: Entrada única al entorno local de desarrollo móvil.
# ¿Para qué sirve? Mantiene una forma consistente de iniciar Ruta Compartida.
# ¿Qué hace? Prepara backend, web y Metro para Expo Development Client.
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODO="${1:-mobile}"
if [[ $# -gt 0 ]]; then shift; fi

case "$MODO" in
  mobile|dev-client)
    # "go" queda como alias de compatibilidad; ya no inicia Expo Go.
    exec "$ROOT_DIR/iniciar_todo.sh" "$@"
    ;;
  ios|android|xcode|release)
    echo "Este comando no compila binarios nativos." >&2
    echo "Usá: cd mobile && npx expo prebuild && npx expo run:android" >&2
    echo "O: eas build --profile development --platform android|ios" >&2
    exit 2
    ;;
  -h|--help|help)
    echo "Uso: ./dev.sh [mobile] [--seed]"
    echo "  mobile (predeterminado): backend, web y Metro para Expo Development Client."
    echo "  --seed: carga y verifica viajes demo."
    exit 0
    ;;
  *)
    echo "Modo no reconocido: $MODO" >&2
    echo "Uso: ./dev.sh [mobile] [--seed]" >&2
    exit 2
    ;;
esac
