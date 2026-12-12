# Archivo: backend/modulos/mensajeria/rutas/adjuntos.py
"""Endpoint privado para servir adjuntos locales, con soporte de streaming por rangos."""
from __future__ import annotations

import re

from fastapi import APIRouter, Header, Response

import chat_media as media


_RANGO_BYTES = re.compile(r"^bytes=(\d*)-(\d*)$")


def _resolver_rango(contenido: bytes, rango: str | None) -> tuple[bytes, int, str | None]:
    """Resuelve un rango HTTP simple; rangos múltiples o malformados se ignoran."""
    if not rango:
        return contenido, 200, None
    coincidencia = _RANGO_BYTES.fullmatch(rango.strip())
    if not coincidencia or "," in rango:
        return contenido, 200, None

    inicio_texto, fin_texto = coincidencia.groups()
    longitud = len(contenido)
    if longitud == 0:
        return b"", 416, f"bytes */{longitud}"

    if not inicio_texto:
        sufijo = int(fin_texto or "0")
        if sufijo <= 0:
            return b"", 416, f"bytes */{longitud}"
        inicio = max(0, longitud - sufijo)
        fin = longitud - 1
    else:
        inicio = int(inicio_texto)
        fin = int(fin_texto) if fin_texto else longitud - 1
        if inicio >= longitud or fin < inicio:
            return b"", 416, f"bytes */{longitud}"
        fin = min(fin, longitud - 1)

    return contenido[inicio:fin + 1], 206, f"bytes {inicio}-{fin}/{longitud}"


def crear_router(usuario_actual=None) -> APIRouter:
    router = APIRouter()

    @router.get("/media/private/{token}", include_in_schema=False)
    @router.get("/chat/media/{token}", include_in_schema=False)
    def obtener_adjunto_local_firmado(
        token: str,
        expires: int,
        sig: str,
        range_header: str | None = Header(default=None, alias="Range"),
    ):
        contenido, mime, nombre = media.leer_objeto_local_firmado(token, expires, sig)
        cuerpo, estado, content_range = _resolver_rango(contenido, range_header)
        seguro = "".join(c for c in nombre if c.isalnum() or c in "._-") or "adjunto"
        cabeceras = {
            "Content-Disposition": f'inline; filename="{seguro}"',
            "Cache-Control": "private, max-age=60",
            "X-Content-Type-Options": "nosniff",
            "Accept-Ranges": "bytes",
        }
        if content_range:
            cabeceras["Content-Range"] = content_range
        return Response(
            content=cuerpo,
            status_code=estado,
            media_type=mime,
            headers=cabeceras,
        )

    return router
