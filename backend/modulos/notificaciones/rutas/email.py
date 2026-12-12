# Archivo: backend/modulos/notificaciones/rutas/email.py
"""Pantalla pública de confirmación de baja de notificaciones opcionales por email."""
from __future__ import annotations

from html import escape

from fastapi import APIRouter
from fastapi.responses import HTMLResponse

from modulos.notificaciones.persistencia.email import dar_de_baja_email


router = APIRouter(tags=["preferencias de correo"])


def _respuesta_html(contenido: str, estado: int = 200) -> HTMLResponse:
    return HTMLResponse(
        contenido,
        status_code=estado,
        headers={
            "Cache-Control": "no-store, max-age=0",
            "Referrer-Policy": "no-referrer",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": (
                "default-src 'none'; style-src 'unsafe-inline'; "
                "form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
            ),
        },
    )


@router.get("/notificaciones/email/baja/{token}", response_class=HTMLResponse)
def mostrar_confirmacion_baja_email(token: str) -> HTMLResponse:
    """El GET solo muestra una confirmación; no modifica preferencias."""
    if not token or len(token) > 256:
        return _respuesta_html(_pagina("Enlace no válido", "Revisá que el enlace esté completo.", None), 400)
    accion = escape(token, quote=True)
    return _respuesta_html(
        _pagina(
            "Cancelar notificaciones por correo",
            "Al confirmar, dejaremos de enviarte correos opcionales de novedades y bienvenida. "
            "Los mensajes necesarios para seguridad, acceso, pagos y funcionamiento de tu cuenta "
            "pueden seguir llegando.",
            accion,
        )
    )


@router.post("/notificaciones/email/baja/{token}", response_class=HTMLResponse)
def confirmar_baja_email(token: str) -> HTMLResponse:
    """El POST confirma la baja y permite también la baja de un clic (RFC 8058)."""
    if dar_de_baja_email(token):
        return _respuesta_html(
            _pagina(
                "Preferencia actualizada",
                "Listo. Desactivamos las notificaciones opcionales por correo para esta dirección.",
                None,
            )
        )
    return _respuesta_html(
        _pagina(
            "El enlace ya no está vigente",
            "Este enlace ya fue utilizado o venció. Si todavía recibís correos opcionales, "
            "contactá al soporte de Ruta Compartida.",
            None,
        ),
        410,
    )


def _pagina(titulo: str, descripcion: str, token: str | None) -> str:
    formulario = (
        f'<form method="post" action="/mobile/notificaciones/email/baja/{token}">'
        '<button type="submit">Confirmar baja</button></form>'
        if token else ""
    )
    return f"""<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>{escape(titulo)}</title>
</head>
<body style="margin:0;padding:32px 16px;background:#f6f4f0;color:#172033;font-family:Arial,sans-serif">
  <main style="max-width:520px;margin:8vh auto;background:#fff;padding:32px;border:1px solid #e4e0d9;border-radius:18px">
    <div style="font-size:20px;font-weight:800;color:#b45422;margin-bottom:24px">Ruta Compartida</div>
    <h1 style="font-size:25px;line-height:1.2">{escape(titulo)}</h1>
    <p style="font-size:16px;line-height:1.6;color:#526070">{escape(descripcion)}</p>
    {formulario}
  </main>
</body>
</html>"""
