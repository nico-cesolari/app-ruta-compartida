# Archivo: backend/correo.py
# Responsabilidad: Implementa una responsabilidad backend («correo»).
# Diseño de sistemas: Separación modular de FastAPI.
# Principio SOLID: SRP: mantener separables rutas, reglas y persistencia.
# @ruta-compartida-doc:v1:start
# @ruta-compartida-doc:v1:end

"""correo.py - Envío de correos por SMTP (librería estándar, sin dependencias).

Configuración en el .env (funciona con Gmail + contraseña de aplicación,
Resend, Brevo, SendGrid, Mailgun, etc., todos ofrecen SMTP):

  SMTP_HOST=smtp.resend.com
  SMTP_PORT=587              # 587 = STARTTLS, 465 = SSL directo
  SMTP_USER=resend
  SMTP_PASSWORD=...
  CORREO_REMITENTE="RutaCompartida <hola@tudominio.com>"

Si falta algo, el envío se omite (se deja un aviso en el log) y la app sigue
funcionando igual: un correo nunca debe romper un registro.
"""

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from html import escape

log = logging.getLogger("ruta.correo")

# Correos "de relleno" que genera el backend cuando el proveedor no entrega uno.
DOMINIOS_FALSOS = ("@apple.local", "@google.local")


def _config() -> dict | None:
    host = os.getenv("SMTP_HOST")
    remitente = os.getenv("CORREO_REMITENTE")
    if not host or not remitente:
        return None
    return {
        "host": host,
        "port": int(os.getenv("SMTP_PORT", "587")),
        "user": os.getenv("SMTP_USER"),
        "password": os.getenv("SMTP_PASSWORD"),
        "remitente": remitente,
    }


def enviar(
    destino: str, asunto: str, texto: str, html: str, *,
    unsubscribe_url: str | None = None,
) -> bool:
    """Envía un correo. Devuelve True si salió; nunca lanza excepciones."""
    cfg = _config()
    if cfg is None:
        log.warning("SMTP no configurado: no se envía '%s' a %s", asunto, destino)
        return False
    if destino.lower().endswith(DOMINIOS_FALSOS):
        return False

    msg = EmailMessage()
    msg["Subject"] = asunto
    msg["From"] = cfg["remitente"]
    msg["To"] = destino
    if unsubscribe_url:
        msg["List-Unsubscribe"] = f"<{unsubscribe_url}>"
        msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    msg.set_content(texto)
    # Outlook clásico depende de tablas para conservar anchos y alineación.
    # Gmail, Outlook web y Hotmail reciben el mismo HTML con estilos inline.
    html_compatible = f"""<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>{escape(asunto)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F4F0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;background-color:#F6F4F0;">
    <tr><td align="center" valign="top" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;">
        <tr><td align="left" valign="top" style="padding:0;margin:0;">{html}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    msg.add_alternative(html_compatible, subtype="html")

    try:
        contexto = ssl.create_default_context()
        if cfg["port"] == 465:
            servidor = smtplib.SMTP_SSL(cfg["host"], cfg["port"], context=contexto, timeout=15)
        else:
            servidor = smtplib.SMTP(cfg["host"], cfg["port"], timeout=15)
            servidor.starttls(context=contexto)
        with servidor:
            if cfg["user"]:
                servidor.login(cfg["user"], cfg["password"] or "")
            servidor.send_message(msg)
        return True
    except Exception as e:  # noqa: BLE001 - un fallo de correo no debe romper nada
        log.error("No se pudo enviar el correo a %s: %s", destino, e)
        return False


def enviar_bienvenida(destino: str, nombre: str) -> bool:
    """Correo opcional de bienvenida con enlace de baja y cabeceras RFC 8058."""
    base_baja = (os.getenv("EMAIL_UNSUBSCRIBE_BASE_URL") or "").strip().rstrip("/")
    if not base_baja.startswith("https://"):
        log.warning(
            "No se envía bienvenida: EMAIL_UNSUBSCRIBE_BASE_URL debe ser una URL HTTPS pública."
        )
        return False
    # Import local para mantener desacoplado el envío SMTP del dominio de preferencias.
    from modulos.notificaciones.persistencia.email import crear_token_baja_email

    token_baja = crear_token_baja_email(destino)
    if not token_baja:
        return False
    url_baja = f"{base_baja}/{token_baja}"
    primero = (nombre or "").split(" ")[0] or "viajero"
    texto = (
        f"¡Hola, {primero}!\n\n"
        "Te damos la bienvenida a RutaCompartida. Ya podés buscar viajes, "
        "ofrecer lugares y enviar paquetes con otros usuarios.\n\n"
        "Este es el único correo que te mandamos por registrarte; no vas a "
        "recibir otro cada vez que ingreses.\n\n"
        "¡Buen viaje!\nEl equipo de RutaCompartida"
    )
    html = f"""\
<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:auto;color:#1F2933">
  <div style="background:#F26B21;border-radius:16px 16px 0 0;padding:28px;text-align:center">
    <span style="color:#fff;font-size:26px;font-weight:800">Ruta</span><span style="color:#fff;font-size:26px;font-weight:300">Compartida</span>
  </div>
  <div style="border:1px solid #E1E5EA;border-top:0;border-radius:0 0 16px 16px;padding:28px">
    <h2 style="margin:0 0 12px">¡Hola, {escape(primero)}!</h2>
    <p style="line-height:1.6">Te damos la bienvenida a <b>RutaCompartida</b>. Ya podés buscar viajes,
    ofrecer lugares y enviar paquetes con otros usuarios.</p>
    <p style="line-height:1.6;color:#6B7785;font-size:14px">Este es el único correo que te mandamos por
    registrarte; no vas a recibir otro cada vez que ingreses.</p>
    <p style="margin-bottom:0">¡Buen viaje!<br><b>El equipo de RutaCompartida</b></p>
  </div>
</div>"""
    texto += (
        "\\n\\nPara dejar de recibir correos opcionales, abrí este enlace: "
        + url_baja
    )
    pie_baja = (
        '<p style="margin:24px 0 0;color:#6B7785;font-size:12px;line-height:1.5">'
        'Este correo es opcional. <a href="' + escape(url_baja, quote=True)
        + '" style="color:#6B7785;text-decoration:underline">Darse de baja</a>'
        '</p>'
    )
    html_cuerpo, cierre = html.rsplit("</div>", 1)
    html = html_cuerpo + pie_baja + "</div>" + cierre
    return enviar(
        destino, "¡Bienvenido/a a RutaCompartida!", texto, html,
        unsubscribe_url=url_baja,
    )



def enviar_recuperacion_contrasena(destino: str, url: str) -> bool:
    """Envía un enlace de un solo uso para restablecer una contraseña."""
    texto = (
        "Recibimos una solicitud para cambiar la contraseña de tu cuenta de Ruta Compartida.\n\n"
        f"Para elegir una contraseña nueva, abrí este enlace (vence en 60 minutos): {url}\n\n"
        "Si no solicitaste este cambio, ignorá este mensaje. Tu contraseña actual no cambia."
    )
    enlace_seguro = escape(url, quote=True)
    html = f"""
<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:auto;color:#172033;border:1px solid #E8D8CC;border-radius:16px;overflow:hidden">
  <div style="background:#B45422;padding:24px;text-align:center;color:#FFFFFF;font-size:24px;font-weight:800">Ruta Compartida</div>
  <div style="padding:28px">
    <h2 style="margin-top:0">Restablecé tu contraseña</h2>
    <p style="line-height:1.6">Recibimos una solicitud para elegir una contraseña nueva.</p>
    <p style="margin:26px 0;text-align:center">
      <a href="{enlace_seguro}" style="display:inline-block;background:#B45422;color:#FFFFFF;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:700">Crear contraseña nueva</a>
    </p>
    <p style="color:#687386;font-size:14px;line-height:1.6">El enlace vence en 60 minutos y se puede usar una sola vez. Si no solicitaste el cambio, ignorá este mensaje.</p>
  </div>
</div>"""
    return enviar(destino, "Restablecé tu contraseña de Ruta Compartida", texto, html)


def enviar_codigo_verificacion(destino: str, codigo: str) -> bool:
    """Envía el código temporal que confirma la posesión del correo."""
    texto = (
        "Tu código para crear una cuenta en RutaCompartida es: "
        + codigo
        + "\n\nVence en 10 minutos. Si no solicitaste este registro, ignorá este correo."
    )
    html = f"""
<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:auto;color:#1F2933;border:1px solid #E1E5EA;border-radius:16px;overflow:hidden">
  <div style="background:#F26B21;padding:24px;text-align:center;color:white;font-size:24px;font-weight:800">RutaCompartida</div>
  <div style="padding:28px">
    <h2>Verificá tu correo</h2>
    <p>Ingresá este código en la aplicación para terminar de crear tu cuenta:</p>
    <p style="font-size:34px;letter-spacing:8px;text-align:center;font-weight:900;color:#F26B21">{escape(codigo)}</p>
    <p style="color:#6B7785;font-size:14px">El código vence en 10 minutos. Si no solicitaste este registro, ignorá este mensaje.</p>
  </div>
</div>"""
    return enviar(destino, "Tu código de verificación de RutaCompartida", texto, html)
