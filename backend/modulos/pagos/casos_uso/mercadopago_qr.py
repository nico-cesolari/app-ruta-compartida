# Archivo: backend/modulos/pagos/casos_uso/mercadopago_qr.py
"""Casos de uso de conexión OAuth, QR individual y conciliación de órdenes."""
from __future__ import annotations

import base64
import hashlib
import os
import secrets
import time
import uuid
from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

import qrcode

from compartido import persistencia as db
from compartido.dinero import centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from modulos.identidad.api import conductor_habilitado, obtener_roles
from modulos.pagos.proveedores.oauth_mercadopago import solicitar_token_oauth
from modulos.pagos.proveedores.mercadopago_qr import (
    MercadoPagoQrError,
    consultar_orden_qr,
    crear_orden_qr_dinamica,
    extraer_id_orden_notificada,
    normalizar_estado_orden,
    validar_orden_pagada,
)
from modulos.pagos.seguridad_tokens import cifrar, descifrar
from modulos.pagos.persistencia import mercadopago_qr as repositorio_qr
from modulos.pagos.persistencia import cobros_viaje as repositorio_cobros
from modulos.pagos import politicas_cobros_viaje as politicas
from modulos.notificaciones.api import notificar
from modulos.viajes.api import (
    ahora_iso,
    exigir_rol,
    obtener_solicitud_aceptada_para_cobro,
    obtener_viaje_para_cobro,
)


class ErrorMercadoPagoQr(Exception):
    """Error de autorización, elegibilidad o conciliación de QR."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


def _ahora() -> int:
    return int(time.time())


def _iso_utc() -> str:
    return ahora_iso()


def _configuracion_oauth() -> tuple[str, str, str]:
    client_id = (os.getenv("MERCADOPAGO_CLIENT_ID") or "").strip()
    client_secret = (os.getenv("MERCADOPAGO_CLIENT_SECRET") or "").strip()
    redirect_uri = (os.getenv("MERCADOPAGO_OAUTH_REDIRECT_URI") or "").strip()
    if not client_id or not client_secret or not redirect_uri.startswith("https://"):
        raise ErrorMercadoPagoQr(
            503,
            "Falta configurar CLIENT_ID, CLIENT_SECRET y la URL HTTPS de retorno de Mercado Pago en el servidor.",
        )
    return client_id, client_secret, redirect_uri


def _exigir_conductor(usuario: dict[str, Any]) -> str:
    usuario_id = str(usuario.get("google_id") or "").strip()
    if not usuario_id:
        raise ErrorMercadoPagoQr(401, "Necesitás iniciar sesión.")
    if "conductor" not in obtener_roles(usuario_id) or not conductor_habilitado(usuario_id):
        raise ErrorMercadoPagoQr(
            403, "Necesitás tener el rol conductor habilitado y la licencia vigente."
        )
    return usuario_id


def _crear_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


class GestorMercadoPagoQr:
    """Coordina OAuth de vendedor y órdenes QR sin custodiar dinero de usuarios."""

    def __init__(
        self,
        repositorio=None,
        proveedor_oauth=None,
        proveedor_crear_qr=None,
        proveedor_consultar_qr=None,
        reloj=None,
    ):
        self._repo = repositorio or repositorio_qr
        self._oauth = proveedor_oauth or solicitar_token_oauth
        self._crear_qr = proveedor_crear_qr or crear_orden_qr_dinamica
        self._consultar_qr = proveedor_consultar_qr or consultar_orden_qr
        self._reloj = reloj or _ahora

    def iniciar_conexion(self, usuario: dict[str, Any]) -> dict[str, str]:
        usuario_id = _exigir_conductor(usuario)
        client_id, _client_secret, redirect_uri = _configuracion_oauth()
        state = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(64)
        ahora = int(self._reloj())
        self._repo.guardar_estado_oauth(
            usuario_id,
            hashlib.sha256(state.encode("utf-8")).hexdigest(),
            cifrar(verifier),
            ahora,
            ahora + 600,
        )
        parametros = {
            "client_id": client_id,
            "response_type": "code",
            "platform_id": "mp",
            "state": state,
            "redirect_uri": redirect_uri,
            "code_challenge": _crear_challenge(verifier),
            "code_challenge_method": "S256",
        }
        return {
            "authorization_url": (
                "https://auth.mercadopago.com/authorization?"
                + urlencode(parametros)
            ),
            "app_return_url": "rutacompartida://pagos/mercadopago",
        }

    def finalizar_conexion(
        self, code: str | None, state: str | None, error: str | None = None,
    ) -> dict[str, Any]:
        valor_state = str(state or "").strip()
        if not valor_state or len(valor_state) > 256:
            raise ErrorMercadoPagoQr(400, "La autorización no tiene un estado válido.")
        ahora = int(self._reloj())
        estado = self._repo.consumir_estado_oauth(
            hashlib.sha256(valor_state.encode("utf-8")).hexdigest(), ahora,
        )
        if not estado:
            raise ErrorMercadoPagoQr(
                400, "La autorización venció o ya fue utilizada. Volvé a conectar tu cuenta."
            )
        if error:
            raise ErrorMercadoPagoQr(
                400, "Mercado Pago canceló o rechazó la autorización."
            )
        codigo = str(code or "").strip()
        if not codigo or len(codigo) > 4096:
            raise ErrorMercadoPagoQr(400, "Mercado Pago no devolvió un código de autorización válido.")
        client_id, client_secret, redirect_uri = _configuracion_oauth()
        verifier = descifrar(estado["verifier_cifrado"])
        respuesta = self._oauth({
            "client_id": client_id,
            "client_secret": client_secret,
            "grant_type": "authorization_code",
            "code": codigo,
            "redirect_uri": redirect_uri,
            "code_verifier": verifier,
        })
        access_token = str(respuesta.get("access_token") or "").strip()
        refresh_token = str(respuesta.get("refresh_token") or "").strip()
        vendedor_id = str(respuesta.get("user_id") or "").strip()
        if not access_token or not refresh_token or not vendedor_id:
            raise ErrorMercadoPagoQr(
                502, "Mercado Pago no devolvió los datos necesarios para conectar la cuenta."
            )
        vence = ahora + max(60, int(respuesta.get("expires_in") or 0))
        self._repo.guardar_cuenta(
            estado["usuario_id"],
            vendedor_id,
            cifrar(access_token),
            cifrar(refresh_token),
            vence,
            str(respuesta.get("scope") or "")[:500] or None,
            _iso_utc(),
        )
        return {"connected": True}

    def estado_conexion(self, usuario: dict[str, Any]) -> dict[str, Any]:
        usuario_id = _exigir_conductor(usuario)
        cuenta = self._repo.obtener_cuenta(usuario_id)
        if not cuenta:
            return {"connected": False, "provider": "mercadopago"}
        return {
            "connected": True,
            "provider": "mercadopago",
            "merchant_id": str(cuenta["usuario_mp_id"]),
            "connected_at": cuenta["conectado_en"],
            "token_expires_at": int(cuenta["expira_en"]),
        }

    def desconectar(self, usuario: dict[str, Any]) -> dict[str, bool]:
        usuario_id = _exigir_conductor(usuario)
        self._repo.desconectar_cuenta(usuario_id)
        return {"connected": False}

    @staticmethod
    def _token_vigente(cuenta: dict[str, Any] | None, ahora: int) -> tuple[str, str] | None:
        if not cuenta or int(cuenta.get("expira_en") or 0) <= ahora + 120:
            return None
        return descifrar(cuenta["access_token_cifrado"]), str(cuenta["usuario_mp_id"])

    def _token_actualizado(self, conductor_id: str, ahora: int) -> tuple[str, str] | None:
        cuenta = self._repo.obtener_cuenta(conductor_id)
        return self._token_vigente(cuenta, ahora)

    def _solicitar_refresh(self, cuenta: dict[str, Any]) -> dict[str, Any]:
        client_id, client_secret, _redirect_uri = _configuracion_oauth()
        return self._oauth({
            "client_id": client_id,
            "client_secret": client_secret,
            "grant_type": "refresh_token",
            "refresh_token": descifrar(cuenta["refresh_token_cifrado"]),
        })

    def _persistir_tokens_rotados(
        self, conductor_id: str, cuenta: dict[str, Any],
        respuesta: dict[str, Any], ahora: int,
    ) -> tuple[str, str] | None:
        access = str(respuesta.get("access_token") or "").strip()
        refresh = str(respuesta.get("refresh_token") or "").strip()
        if not access or not refresh:
            raise ErrorMercadoPagoQr(
                409, "Mercado Pago no renovó la conexión. Volvé a conectar tu cuenta."
            )
        vence = ahora + max(60, int(respuesta.get("expires_in") or 0))
        guardado = self._repo.actualizar_tokens(
            conductor_id, cifrar(access), cifrar(refresh), vence, _iso_utc(),
            refresh_token_cifrado_esperado=str(cuenta["refresh_token_cifrado"]),
        )
        if not guardado:
            return None
        return access, str(cuenta["usuario_mp_id"])

    def _renovar_token_vendedor(
        self, conductor_id: str, cuenta: dict[str, Any], ahora: int,
    ) -> tuple[str, str]:
        try:
            respuesta = self._solicitar_refresh(cuenta)
        except MercadoPagoQrError as error:
            token_actualizado = self._token_actualizado(conductor_id, ahora)
            if token_actualizado:
                return token_actualizado
            raise ErrorMercadoPagoQr(409, "La conexión con Mercado Pago venció. Volvé a conectar tu cuenta.") from error
        token_rotado = self._persistir_tokens_rotados(
            conductor_id, cuenta, respuesta, ahora,
        )
        if token_rotado:
            return token_rotado
        token_actualizado = self._token_actualizado(conductor_id, ahora)
        if token_actualizado:
            return token_actualizado
        raise ErrorMercadoPagoQr(409, "La conexión con Mercado Pago cambió. Volvé a intentar.")

    def _obtener_token_vendedor(self, conductor_id: str) -> tuple[str, str]:
        cuenta = self._repo.obtener_cuenta(conductor_id)
        if not cuenta:
            raise ErrorMercadoPagoQr(409, "El conductor todavía no conectó su cuenta de Mercado Pago.")
        ahora = int(self._reloj())
        token_vigente = self._token_vigente(cuenta, ahora)
        return token_vigente or self._renovar_token_vendedor(conductor_id, cuenta, ahora)

    def crear_qr_por_asiento(
        self,
        viaje_id: str,
        pasajero_id: str,
        usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid = _exigir_conductor(usuario)
        try:
            solicitud_id, asiento = politicas.parsear_asiento(pasajero_id)
        except ValueError as error:
            raise ErrorMercadoPagoQr(422, str(error)) from error

        with db.conexion() as con:
            exigir_rol(con, uid, "conductor")
            viaje = obtener_viaje_para_cobro(con, viaje_id, uid)
            if not viaje:
                raise ErrorMercadoPagoQr(404, "No se encontró un viaje propio.")
            if viaje["estado"] == "cancelado":
                raise ErrorMercadoPagoQr(409, "No se pueden cobrar reservas de un viaje cancelado.")
            solicitud = obtener_solicitud_aceptada_para_cobro(con, solicitud_id, viaje_id)
            if not solicitud:
                raise ErrorMercadoPagoQr(404, "No existe una reserva aceptada para este viaje.")
            detalle_asiento = politicas.validar_asiento(asiento, solicitud["cantidad_asientos"])
            if detalle_asiento:
                raise ErrorMercadoPagoQr(422, detalle_asiento)
            existente = repositorio_cobros.obtener_confirmacion_asiento(con, solicitud_id, asiento)
            if existente:
                try:
                    estado_existente = str(existente["estado_pago"] or "pagado")
                except (KeyError, IndexError, TypeError):
                    estado_existente = "pagado"
                if estado_existente != "reintegrado":
                    raise ErrorMercadoPagoQr(409, "Este asiento ya tiene un cobro confirmado.")
            moneda = str(viaje["moneda_precio_codigo"] or "ARS").strip().upper()
            try:
                adaptador = obtener_adaptador(moneda)
            except ValueError as error:
                raise ErrorMercadoPagoQr(409, "La moneda histórica del viaje no está disponible.") from error
            importe_centavos = centavos_o_legacy(
                viaje["precio_por_asiento_centavos"],
                viaje["precio_por_asiento"],
                codigo=moneda,
            )
            if importe_centavos <= 0:
                raise ErrorMercadoPagoQr(409, "El viaje no tiene un importe por asiento cobrable.")

        access_token, vendedor_id = self._obtener_token_vendedor(uid)
        identificador = uuid.uuid4().hex
        ahora = int(self._reloj())
        marca_tiempo = _iso_utc()
        referencia = "rc-" + identificador
        datos = {
            "id": identificador,
            "referencia_externa": referencia,
            "clave_idempotencia": str(uuid.uuid4()),
            "viaje_id": viaje_id,
            "solicitud_id": solicitud_id,
            "pasajero_id": str(solicitud["pasajero_id"]),
            "conductor_id": uid,
            "asiento_numero": asiento,
            "importe_centavos": importe_centavos,
            "moneda_codigo": moneda,
            "creado_en": marca_tiempo,
            "actualizado_en": marca_tiempo,
        }
        fila, crear = self._repo.reservar_solicitud_qr(datos, ahora)
        if (
            fila.get("estado") == "pendiente"
            and fila.get("qr_data")
            and int(fila.get("expira_en") or 0) > ahora
        ):
            return self._presentar_qr(fila, adaptador)
        if not crear:
            raise ErrorMercadoPagoQr(
                409, "Ya se está preparando un QR para este asiento. Actualizá en unos segundos."
            )

        try:
            importe = desde_centavos(int(fila["importe_centavos"]), codigo=fila["moneda_codigo"])
            argumentos_qr = {
                "access_token": access_token,
                "referencia_externa": str(fila["referencia_externa"]),
                "importe": importe,
                "descripcion": "Pago de asiento · Ruta Compartida",
                "decimales": adaptador.decimales,
                "clave_idempotencia": str(fila["clave_idempotencia"]),
            }
            orden = self._crear_qr(**argumentos_qr)
            if not orden.get("id") or not orden.get("qr_data"):
                raise ErrorMercadoPagoQr(502, "Mercado Pago no devolvió un QR válido.")
            guardada = self._repo.guardar_orden_qr(
                str(fila["id"]),
                str(orden["id"]),
                str(orden["qr_data"]),
                ahora + 900,
                str(orden.get("status") or "created"),
                _iso_utc(),
            )
            if not guardada:
                raise ErrorMercadoPagoQr(
                    409, "El QR cambió de estado mientras se guardaba. Consultá la operación antes de reintentar."
                )
        except MercadoPagoQrError as error:
            raise ErrorMercadoPagoQr(error.codigo, error.mensaje) from error
        except Exception as error:
            raise ErrorMercadoPagoQr(
                503, "No se pudo preparar el QR. La operación conserva su clave para un reintento seguro."
            ) from error

        fila_actualizada = self._repo.obtener_solicitud_qr(str(fila["id"]))
        if not fila_actualizada or not fila_actualizada.get("qr_data"):
            raise ErrorMercadoPagoQr(503, "No se pudo guardar el QR devuelto por Mercado Pago.")
        return self._presentar_qr(fila_actualizada, adaptador)

    def _presentar_qr(self, fila: dict[str, Any], adaptador) -> dict[str, Any]:
        matriz = _matriz_qr(str(fila["qr_data"]))
        return {
            "pago_id": str(fila["id"]),
            "viaje_id": str(fila["viaje_id"]),
            "solicitud_id": str(fila["solicitud_id"]),
            "pasajero_id": str(fila["pasajero_id"]),
            "asiento_numero": int(fila["asiento_numero"]),
            "importe": desde_centavos(int(fila["importe_centavos"]), codigo=adaptador.codigo),
            "moneda_codigo": adaptador.codigo,
            "moneda_simbolo": adaptador.simbolo,
            "moneda_decimales": adaptador.decimales,
            "qr_data": str(fila["qr_data"]),
            "qr_matriz": matriz,
            "estado": str(fila["estado"]),
            "expira_en": int(fila.get("expira_en") or 0),
            "nota": "Escaneá este QR desde tu billetera virtual. El pago se confirma automáticamente cuando Mercado Pago acredita esta orden.",
        }

    def obtener_estado_pago(
        self, pago_id: str, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid = str(usuario.get("google_id") or "")
        fila = self._repo.obtener_solicitud_qr(pago_id)
        if not fila:
            raise ErrorMercadoPagoQr(404, "No se encontró la solicitud de pago.")
        if uid not in (str(fila["pasajero_id"]), str(fila["conductor_id"])):
            raise ErrorMercadoPagoQr(403, "No tenés acceso a este pago.")
        if fila["estado"] == "pendiente":
            awaitable = self._conciliar(fila)
            if awaitable:
                fila = self._repo.obtener_solicitud_qr(pago_id) or fila
        estado = str(fila["estado"])
        try:
            adaptador = obtener_adaptador(str(fila["moneda_codigo"]))
            importe = desde_centavos(int(fila["importe_centavos"]), codigo=adaptador.codigo)
            simbolo = adaptador.simbolo
            decimales = adaptador.decimales
        except ValueError:
            importe, simbolo, decimales = 0, "", 2
        return {
            "pago_id": str(fila["id"]),
            "viaje_id": str(fila["viaje_id"]),
            "solicitud_id": str(fila["solicitud_id"]),
            "pasajero_id": str(fila["pasajero_id"]),
            "asiento_numero": int(fila["asiento_numero"]),
            "estado": estado,
            "importe": importe,
            "moneda_codigo": str(fila["moneda_codigo"]),
            "moneda_simbolo": simbolo,
            "moneda_decimales": decimales,
            "expira_en": int(fila.get("expira_en") or 0),
            "pagado_en": fila.get("pagado_en"),
            "estado_proveedor": fila.get("estado_proveedor"),
            # El ID apunta a confirmaciones_cobro y solo existe tras conciliar
            # una acreditación real informada por Mercado Pago.
            "comprobante_id": (
                str(fila["confirmacion_id"])
                if estado == "pagado" and fila.get("confirmacion_id")
                else None
            ),
        }

    def obtener_comprobante_pago(
        self, comprobante_id: str, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        """Consulta el asiento contable confirmado usando su ID persistido."""
        usuario_id = str(usuario.get("google_id") or "").strip()
        if not usuario_id:
            raise ErrorMercadoPagoQr(401, "Necesitás iniciar sesión.")
        identificador = str(comprobante_id or "").strip()
        if not identificador or len(identificador) > 128:
            raise ErrorMercadoPagoQr(404, "No se encontró el comprobante.")

        with db.conexion() as con:
            fila = con.execute(
                """SELECT c.id, c.viaje_id, c.solicitud_id, c.pasajero_id,
                          c.conductor_id, c.asiento_numero, c.importe_centavos,
                          c.importe, c.moneda_codigo, c.confirmado_en,
                          c.metodo_confirmacion, c.referencia_proveedor,
                          c.solicitud_pago_qr_id, c.estado_pago,
                          v.origen, v.destino, q.id AS pago_qr_id,
                          q.orden_id AS orden_mercadopago,
                          q.estado AS estado_orden_mercadopago
                   FROM confirmaciones_cobro c
                   JOIN viajes v ON v.id = c.viaje_id
                   LEFT JOIN pagos_qr_viaje q ON q.confirmacion_id = c.id
                   WHERE c.id = ?
                     AND (c.pasajero_id = ? OR c.conductor_id = ?)
                   LIMIT 1""",
                (identificador, usuario_id, usuario_id),
            ).fetchone()

        if not fila:
            raise ErrorMercadoPagoQr(404, "No se encontró el comprobante.")
        datos = dict(fila)
        moneda = str(datos.get("moneda_codigo") or "ARS").upper()
        try:
            adaptador = obtener_adaptador(moneda)
            importe = (
                desde_centavos(int(datos["importe_centavos"]), codigo=moneda)
                if datos.get("importe_centavos") is not None
                else datos.get("importe", 0)
            )
            simbolo, decimales = adaptador.simbolo, adaptador.decimales
        except (ValueError, TypeError):
            importe, simbolo, decimales = 0, "", 2

        verificado_mp = (
            datos.get("metodo_confirmacion") == "mercadopago_qr"
            and datos.get("estado_orden_mercadopago") == "pagado"
            and bool(datos.get("orden_mercadopago"))
        )
        return {
            "comprobante_id": str(datos["id"]),
            "pago_id": str(datos["pago_qr_id"]) if datos.get("pago_qr_id") else None,
            "estado": str(datos.get("estado_pago") or "pagado"),
            "viaje_id": str(datos["viaje_id"]),
            "origen": str(datos.get("origen") or ""),
            "destino": str(datos.get("destino") or ""),
            "solicitud_id": str(datos["solicitud_id"]),
            "pasajero_id": str(datos["pasajero_id"]),
            "conductor_id": str(datos["conductor_id"]),
            "asiento_numero": int(datos["asiento_numero"]),
            "importe": importe,
            "moneda_codigo": moneda,
            "moneda_simbolo": simbolo,
            "moneda_decimales": decimales,
            "fecha_confirmacion": datos.get("confirmado_en"),
            "metodo": (
                "Mercado Pago · QR"
                if datos.get("metodo_confirmacion") == "mercadopago_qr"
                else "Confirmación manual"
            ),
            "confirmado_por_proveedor": verificado_mp,
            "orden_mercadopago_id": (
                str(datos["orden_mercadopago"]) if verificado_mp else None
            ),
        }

    def _conciliar(self, fila: dict[str, Any]) -> bool:
        orden_id = str(fila.get("orden_id") or "").strip()
        if not orden_id:
            return False
        access_token, vendedor_id = self._obtener_token_vendedor(str(fila["conductor_id"]))
        orden = self._consultar_qr(access_token=access_token, orden_id=orden_id)
        if str(orden.get("id") or "") != orden_id:
            self._repo.actualizar_estado_qr(
                str(fila["id"]), "requiere_revision", "id_orden_no_coincide", _iso_utc(),
            )
            return True
        estado_proveedor = str(orden.get("status") or "").lower()
        estado = normalizar_estado_orden(estado_proveedor)
        if estado_proveedor == "processed":
            try:
                adaptador = obtener_adaptador(str(fila["moneda_codigo"]))
            except ValueError:
                adaptador = None
            valido = bool(adaptador) and validar_orden_pagada(
                orden,
                referencia_externa=str(fila["referencia_externa"]),
                importe_esperado=desde_centavos(
                    int(fila["importe_centavos"]), codigo=str(fila["moneda_codigo"]),
                ),
                moneda_esperada=str(fila["moneda_codigo"]),
                vendedor_esperado=vendedor_id,
                decimales=adaptador.decimales if adaptador else 2,
            )
            if not valido:
                self._repo.actualizar_estado_qr(
                    str(fila["id"]), "requiere_revision", "datos_orden_no_coinciden", _iso_utc(),
                )
                return True
            self._registrar_confirmacion(fila, orden_id)
            return True
        marca_tiempo = _iso_utc()
        self._repo.actualizar_estado_qr(
            str(fila["id"]), estado, estado_proveedor, marca_tiempo,
        )
        if estado == "reintegrado":
            with db.conexion() as con:
                cursor = con.execute(
                    """UPDATE confirmaciones_cobro
                       SET estado_pago = 'reintegrado',
                           estado_pago_actualizado_en = ?
                       WHERE referencia_proveedor = ? AND estado_pago != 'reintegrado'""",
                    (marca_tiempo, orden_id),
                )
                if cursor.rowcount:
                    importe = desde_centavos(
                        int(fila["importe_centavos"]), codigo=str(fila["moneda_codigo"]),
                    )
                    notificar(
                        con, str(fila["pasajero_id"]), "pago_reintegrado",
                        "Pago reintegrado",
                        f"El pago de {importe} {fila['moneda_codigo']} del viaje fue reintegrado.",
                        "pago_viaje", str(fila["id"]), enviar_push=True,
                    )
                    notificar(
                        con, str(fila["conductor_id"]), "cobro_reintegrado",
                        "Cobro reintegrado",
                        f"El pago de {importe} {fila['moneda_codigo']} del viaje fue reintegrado.",
                        "pago_viaje", str(fila["id"]), enviar_push=True,
                    )
        return True

    def _registrar_confirmacion(self, fila: dict[str, Any], orden_id: str) -> None:
        with db.conexion() as con:
            db.bloquear_recurso(
                con, f"qr-cobro:{fila['solicitud_id']}:{fila['asiento_numero']}",
            )
            viaje = obtener_viaje_para_cobro(
                con, str(fila["viaje_id"]), str(fila["conductor_id"]),
            )
            solicitud = obtener_solicitud_aceptada_para_cobro(
                con, str(fila["solicitud_id"]), str(fila["viaje_id"]),
            )
            if not viaje or viaje["estado"] == "cancelado" or not solicitud:
                con.execute(
                    """UPDATE pagos_qr_viaje
                       SET estado = 'requiere_revision',
                           estado_proveedor = 'reserva_o_viaje_no_vigente',
                           actualizado_en = ?, lease_hasta = 0
                       WHERE id = ?""",
                    (_iso_utc(), str(fila["id"])),
                )
                return
            existente = repositorio_cobros.obtener_confirmacion_asiento(
                con, str(fila["solicitud_id"]), int(fila["asiento_numero"]),
            )
            if existente:
                referencia = None
                estado_existente = "pagado"
                try:
                    referencia = existente["referencia_proveedor"]
                    estado_existente = str(existente["estado_pago"] or "pagado")
                except (KeyError, IndexError, TypeError):
                    pass
                if str(referencia or "") == orden_id:
                    repositorio_qr.marcar_pago_qr_confirmado(
                        con, str(fila["id"]), str(existente["id"]), _iso_utc(),
                    )
                    return
                if estado_existente != "reintegrado":
                    con.execute(
                        """UPDATE pagos_qr_viaje
                           SET estado = 'pago_duplicado',
                               estado_proveedor = 'asiento_ya_confirmado',
                               actualizado_en = ?, lease_hasta = 0
                           WHERE id = ?""",
                        (_iso_utc(), str(fila["id"])),
                    )
                    return

            moneda = str(fila["moneda_codigo"]).upper()
            importe = desde_centavos(int(fila["importe_centavos"]), codigo=moneda)
            datos = {
                "id": "qr-" + str(fila["id"]),
                "viaje_id": str(fila["viaje_id"]),
                "solicitud_id": str(fila["solicitud_id"]),
                "pasajero_id": str(fila["pasajero_id"]),
                "conductor_id": str(fila["conductor_id"]),
                "asiento_numero": int(fila["asiento_numero"]),
                "importe": importe,
                "importe_centavos": int(fila["importe_centavos"]),
                "moneda_codigo": moneda,
                "confirmado_en": _iso_utc(),
                "metodo_confirmacion": "mercadopago_qr",
                "referencia_proveedor": orden_id,
                "solicitud_pago_qr_id": str(fila["id"]),
            }
            repositorio_cobros.insertar_confirmacion(con, datos)
            confirmacion = repositorio_cobros.obtener_confirmacion_asiento(
                con, str(fila["solicitud_id"]), int(fila["asiento_numero"]),
            )
            if (
                not confirmacion
                or str(confirmacion["referencia_proveedor"] or "") != orden_id
                or str(confirmacion["estado_pago"] or "pagado") != "pagado"
            ):
                con.execute(
                    """UPDATE pagos_qr_viaje
                       SET estado = 'pago_duplicado',
                           estado_proveedor = 'conflicto_confirmacion',
                           actualizado_en = ?, lease_hasta = 0
                       WHERE id = ?""",
                    (_iso_utc(), str(fila["id"])),
                )
                return
            repositorio_qr.marcar_pago_qr_confirmado(
                con, str(fila["id"]), str(confirmacion["id"]), _iso_utc(),
            )
            importe_legible = f"{importe} {moneda}"
            notificar(
                con,
                str(fila["pasajero_id"]),
                "pago_confirmado",
                "Pago acreditado",
                f"Tu pago de {importe_legible} para el viaje fue acreditado por Mercado Pago.",
                "pago_viaje",
                str(fila["id"]),
                enviar_push=True,
            )
            notificar(
                con,
                str(fila["conductor_id"]),
                "cobro_recibido",
                "Cobro recibido",
                f"Recibiste {importe_legible} por un asiento de tu viaje.",
                "pago_viaje",
                str(fila["id"]),
                enviar_push=True,
            )

    def conciliar_notificacion(
        self, data_id: str | None, body: dict[str, Any] | None,
    ) -> dict[str, Any]:
        """El webhook solo dispara una consulta firmada por HTTPS a la fuente de verdad."""
        orden_id = extraer_id_orden_notificada(data_id, body)
        if not orden_id or len(orden_id) > 128:
            return {"ok": True, "ignorado": True}
        fila = self._repo.obtener_solicitud_qr_por_orden(orden_id)
        if not fila:
            return {"ok": True, "ignorado": True}
        self._conciliar(fila)
        return {"ok": True, "conciliado": True}

    def listar_movimientos(self, usuario: dict[str, Any]) -> dict[str, Any]:
        """Devuelve movimientos propios sin crear ni mantener saldo dentro de Ruta."""
        usuario_id = str(usuario.get("google_id") or "").strip()
        if not usuario_id:
            raise ErrorMercadoPagoQr(401, "Necesitás iniciar sesión.")
        with db.conexion() as con:
            confirmaciones = con.execute(
                """SELECT c.id, c.viaje_id, c.solicitud_id, c.asiento_numero,
                          c.importe_centavos, c.importe, c.moneda_codigo,
                          c.confirmado_en, c.estado_pago, c.metodo_confirmacion,
                          v.origen, v.destino, q.id AS pago_qr_id
                   FROM confirmaciones_cobro c
                   JOIN viajes v ON v.id = c.viaje_id
                   LEFT JOIN pagos_qr_viaje q ON q.confirmacion_id = c.id
                   WHERE c.pasajero_id = ?
                   ORDER BY c.confirmado_en DESC, c.id DESC
                   LIMIT 50""",
                (usuario_id,),
            ).fetchall()
            solicitudes_pendientes = con.execute(
                """SELECT q.id, q.viaje_id, q.solicitud_id, q.asiento_numero,
                          q.importe_centavos, q.moneda_codigo, q.estado,
                          q.creado_en, q.actualizado_en, v.origen, v.destino
                   FROM pagos_qr_viaje q
                   LEFT JOIN viajes v ON v.id = q.viaje_id
                   WHERE q.pasajero_id = ?
                     AND (
                         q.estado NOT IN ('pagado', 'reintegrado')
                         OR (
                             q.estado = 'reintegrado'
                             AND NOT EXISTS (
                                 SELECT 1 FROM confirmaciones_cobro c
                                 WHERE c.solicitud_pago_qr_id = q.id
                                   AND c.estado_pago = 'reintegrado'
                             )
                         )
                     )
                   ORDER BY q.creado_en DESC, q.id DESC
                   LIMIT 50""",
                (usuario_id,),
            ).fetchall()

        movimientos: list[dict[str, Any]] = []
        for fila in confirmaciones:
            datos = dict(fila)
            moneda = str(datos.get("moneda_codigo") or "ARS").upper()
            try:
                adaptador = obtener_adaptador(moneda)
                monto = (
                    desde_centavos(int(datos["importe_centavos"]), codigo=moneda)
                    if datos.get("importe_centavos") is not None
                    else datos.get("importe", 0)
                )
                simbolo, decimales = adaptador.simbolo, adaptador.decimales
            except (ValueError, TypeError):
                monto, simbolo, decimales = 0, "", 2
            metodo = (
                "Mercado Pago · QR"
                if datos.get("metodo_confirmacion") == "mercadopago_qr"
                else "Transferencia o efectivo"
            )
            movimientos.append({
                "id": str(datos["id"]),
                "viaje_id": str(datos["viaje_id"]),
                "origen": str(datos.get("origen") or ""),
                "destino": str(datos.get("destino") or ""),
                "asiento_numero": int(datos["asiento_numero"]),
                "importe": monto,
                "moneda_codigo": moneda,
                "moneda_simbolo": simbolo,
                "moneda_decimales": decimales,
                "estado": str(datos.get("estado_pago") or "pagado"),
                "comprobante_id": str(datos["id"]),
                "pago_id": str(datos["pago_qr_id"]) if datos.get("pago_qr_id") else None,
                "metodo": metodo,
                "fecha": datos.get("confirmado_en"),
            })

        for fila in solicitudes_pendientes:
            datos = dict(fila)
            moneda = str(datos.get("moneda_codigo") or "ARS").upper()
            try:
                adaptador = obtener_adaptador(moneda)
                monto = desde_centavos(int(datos["importe_centavos"]), codigo=moneda)
                simbolo, decimales = adaptador.simbolo, adaptador.decimales
            except (ValueError, TypeError):
                monto, simbolo, decimales = 0, "", 2
            movimientos.append({
                "id": str(datos["id"]),
                "viaje_id": str(datos["viaje_id"]),
                "origen": str(datos.get("origen") or ""),
                "destino": str(datos.get("destino") or ""),
                "asiento_numero": int(datos["asiento_numero"]),
                "importe": monto,
                "moneda_codigo": moneda,
                "moneda_simbolo": simbolo,
                "moneda_decimales": decimales,
                "estado": str(datos["estado"]),
                "comprobante_id": None,
                "pago_id": str(datos["id"]),
                "metodo": "Mercado Pago · QR",
                "fecha": datos.get("actualizado_en") or datos.get("creado_en"),
            })
        movimientos.sort(key=lambda item: str(item.get("fecha") or ""), reverse=True)
        return {"movimientos": movimientos[:50]}

    def listar_pagos_viaje(
        self, viaje_id: str, usuario: dict[str, Any],
    ) -> dict[str, Any]:
        uid = _exigir_conductor(usuario)
        with db.conexion() as con:
            exigir_rol(con, uid, "conductor")
            viaje = obtener_viaje_para_cobro(con, viaje_id, uid)
            if not viaje:
                raise ErrorMercadoPagoQr(404, "No se encontró un viaje propio.")
        pagos = self._repo.listar_solicitudes_qr_viaje(viaje_id)
        for pago in pagos:
            pago["qr_matriz"] = (
                _matriz_qr(str(pago["qr_data"]))
                if pago.get("estado") == "pendiente" and pago.get("qr_data")
                else None
            )
            # La trama ya está representada por la matriz visual para el cliente.
            pago.pop("qr_data", None)
        return {"viaje_id": viaje_id, "pagos": pagos}


def _matriz_qr(valor: str) -> list[list[bool]]:
    codigo = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=4,
    )
    codigo.add_data(valor)
    codigo.make(fit=True)
    return [[bool(celda) for celda in fila] for fila in codigo.get_matrix()]


__all__ = ["ErrorMercadoPagoQr", "GestorMercadoPagoQr"]
