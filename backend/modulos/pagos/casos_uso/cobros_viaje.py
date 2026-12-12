# Archivo: backend/modulos/pagos/casos_uso/cobros_viaje.py
"""Casos de uso de QR y confirmación manual de cobros por asiento."""
from __future__ import annotations

from io import BytesIO
import sqlite3
import time
import uuid
from typing import Any

from compartido.dinero import a_centavos, centavos_o_legacy, desde_centavos
from compartido.moneda import obtener_adaptador
from compartido import persistencia as db
import qrcode
from qrcode.image.svg import SvgPathImage
from modulos.pagos.persistencia import cobros_viaje as repositorio
from modulos.pagos.politicas_enlaces import es_enlace_mercado_pago_seguro
from modulos.pagos import politicas_cobros_viaje as politicas
from modulos.viajes.api import exigir_rol
from modulos.viajes.api import (
    ahora_iso, obtener_solicitud_aceptada_para_cobro, obtener_viaje_para_cobro,
)


class ErrorCobroViaje(Exception):
    """Error de autorización, elegibilidad o conciliación de un cobro."""

    def __init__(self, codigo: int, mensaje: str) -> None:
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje


class GestorCobrosViaje:
    """Controlador de QR y confirmaciones idempotentes por asiento."""

    def __init__(
        self, abrir_conexion=None, bloquear=None, autorizar_rol=None,
        repositorio_cobros=None, consultar_viaje=None, consultar_solicitud=None,
        crear_id=None, reloj=None,
    ):
        self._abrir_conexion = abrir_conexion or db.conexion
        self._bloquear = bloquear or db.bloquear_recurso
        self._autorizar_rol = autorizar_rol or exigir_rol
        self._repositorio = repositorio_cobros or repositorio
        self._consultar_viaje = consultar_viaje or obtener_viaje_para_cobro
        self._consultar_solicitud = consultar_solicitud or obtener_solicitud_aceptada_para_cobro
        self._crear_id = crear_id or (lambda: uuid.uuid4().hex)
        self._reloj = reloj or ahora_iso

    # CU-011: Genera el mecanismo de cobro del viaje y presenta el importe por pasajero.
    def generar_qr(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._autorizar_rol(con, uid, "conductor")
            viaje = self._consultar_viaje(con, viaje_id, uid)
            if not viaje:
                raise ErrorCobroViaje(404, "No se encontró un viaje propio.")
            metodos = self._repositorio.listar_metodos_cobro(con, uid)
            confirmaciones = self._repositorio.listar_confirmaciones_viaje(con, viaje_id)
            estados = _estados_cobro(confirmaciones)
            moneda_codigo = _codigo_moneda_viaje(viaje)
            try:
                cuenta_qr = con.execute(
                    "SELECT 1 FROM mercadopago_cuentas WHERE usuario_id = ?",
                    (uid,),
                ).fetchone()
            except Exception:
                cuenta_qr = None
        if cuenta_qr:
            return _presentar_qr(
                viaje_id, None, estados, moneda_codigo,
                tipo_cobro="mercadopago_qr_dinamico",
            )
        enlace, alias = _resolver_metodos_cobro(metodos)
        return _presentar_qr(
            viaje_id, enlace, estados, moneda_codigo, alias_cobro=alias,
        )

    def listar(self, viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
        """Lista los cobros confirmados de un viaje propio, uno por asiento."""
        uid = usuario["google_id"]
        with self._abrir_conexion() as con:
            self._autorizar_rol(con, uid, "conductor")
            viaje = self._consultar_viaje(con, viaje_id, uid)
            if not viaje:
                raise ErrorCobroViaje(404, "No se encontró un viaje propio.")
            filas = self._repositorio.listar_detalles_confirmaciones_viaje(con, viaje_id)
            moneda_default = _codigo_moneda_viaje(viaje)
        return {
            "viaje_id": viaje_id,
            "confirmaciones": [
                _presentar_detalle_cobro(fila, moneda_default)
                for fila in filas
            ],
        }

    def confirmar(
        self, viaje_id: str, pasajero_id: str, usuario: dict[str, Any]
    ) -> dict[str, Any]:
        solicitud_id, asiento = _parsear_asiento(pasajero_id)
        with self._abrir_conexion() as con:
            self._bloquear(con, f"viaje:{viaje_id}")
            self._autorizar_rol(con, usuario["google_id"], "conductor")
            return self._confirmar_asiento(con, viaje_id, pasajero_id, solicitud_id, asiento, usuario)

    def _confirmar_asiento(self, con, viaje_id, pasajero_id, solicitud_id, asiento, usuario):
        uid = usuario["google_id"]
        viaje = _exigir_viaje_cobro(con, viaje_id, uid, self._consultar_viaje)
        solicitud = _exigir_reserva_cobro(con, solicitud_id, viaje_id, self._consultar_solicitud)
        _validar_asiento(asiento, solicitud["cantidad_asientos"])
        existente = self._repositorio.obtener_confirmacion_asiento(con, solicitud_id, asiento)
        # RN-033: Un cobro ya acreditado se conserva idempotente; un reintegro permite una nueva solicitud de pago.
        if existente:
            try:
                estado_existente = str(existente["estado_pago"] or "pagado")
            except (KeyError, IndexError, TypeError):
                estado_existente = "pagado"
            if estado_existente != "reintegrado":
                return _presentar_confirmacion(pasajero_id, existente, True)
        # RN-074: Un QR dinámico activo impide la confirmación manual del mismo asiento.
        try:
            pago_qr_activo = con.execute(
                """SELECT id FROM pagos_qr_viaje
                   WHERE solicitud_id = ? AND asiento_numero = ?
                     AND (
                         (estado = 'creando' AND lease_hasta > ?)
                         OR (estado = 'pendiente' AND COALESCE(expira_en, 0) > ?)
                     )
                   LIMIT 1""",
                (solicitud_id, asiento, int(time.time()), int(time.time())),
            ).fetchone()
        except sqlite3.OperationalError:
            # Compatibilidad con instalaciones anteriores al ledger de QR dinámicos.
            pago_qr_activo = None
        if pago_qr_activo:
            raise ErrorCobroViaje(
                409,
                "Este asiento tiene un QR de Mercado Pago vigente. Esperá su conciliación o vencimiento antes de registrar una transferencia manual.",
            )
        confirmacion = _insertar_confirmacion(
            con, viaje, solicitud, solicitud_id, asiento, uid,
            self._repositorio, self._crear_id, self._reloj,
        )
        return _presentar_confirmacion(pasajero_id, confirmacion, False)


def listar_cobros_viaje(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada de lectura del libro de cobros, protegida por el rol de conductor."""
    return GestorCobrosViaje().listar(viaje_id, usuario)


def generar_qr_cobro(viaje_id: str, usuario: dict[str, Any]) -> dict[str, Any]:
    """Fachada compatible del caso de uso de generación del QR."""
    return GestorCobrosViaje().generar_qr(viaje_id, usuario)



def _estados_cobro(confirmaciones) -> dict[str, str]:
    return politicas.estados_cobro(confirmaciones)


def _campo_metodo(metodo, campo: str):
    try:
        return metodo[campo]
    except (KeyError, IndexError, TypeError):
        return None


def _resolver_metodos_cobro(metodos) -> tuple[str | None, str | None]:
    """Resuelve el link QR y la alternativa bancaria disponibles para el conductor."""
    enlace = None
    alias = None
    error_enlace = None
    for metodo in metodos or []:
        tipo = str(_campo_metodo(metodo, "tipo") or "").strip().lower()
        if tipo == "mercadopago" and not enlace:
            try:
                enlace = _validar_enlace_cobro(metodo)
            except ErrorCobroViaje as error:
                error_enlace = error
        elif tipo == "transferencia" and not alias:
            identificador = (
                _campo_metodo(metodo, "referencia")
                or _campo_metodo(metodo, "titular")
            )
            alias = str(identificador or "").strip() or None

    if not enlace and not alias:
        if error_enlace:
            raise error_enlace
        raise ErrorCobroViaje(
            409,
            "Configurá un link de Mercado Pago o un alias, CBU o CVU en Perfil → Métodos de cobro.",
        )
    return enlace, alias


def _validar_enlace_cobro(metodo) -> str:
    # RN-067: El enlace de Mercado Pago solo se publica si pertenece a un dominio oficial.
    if not metodo:
        raise ErrorCobroViaje(409, "No hay un link de Mercado Pago configurado.")
    referencia = (
        _campo_metodo(metodo, "referencia")
        or _campo_metodo(metodo, "titular")
    )
    url = str(referencia or "").strip()
    if not es_enlace_mercado_pago_seguro(url):
        raise ErrorCobroViaje(
            409,
            "El link guardado no es válido. Actualizalo desde Perfil → Métodos de cobro.",
        )
    return url


def _adaptador_moneda_cobro(moneda_codigo: str):
    codigo = str(moneda_codigo or "ARS").strip().upper()
    try:
        return obtener_adaptador(codigo)
    except ValueError as error:
        raise ErrorCobroViaje(
            409,
            f"No está disponible el adapter de la moneda histórica {codigo} del viaje. Contactá a soporte.",
        ) from error


def _codigo_moneda_viaje(viaje) -> str:
    try:
        codigo = viaje["moneda_precio_codigo"]
    except (KeyError, IndexError, TypeError):
        codigo = None
    return str(codigo or "ARS").strip().upper()


def _presentar_qr(
    viaje_id: str, url: str | None, estados: dict[str, str],
    moneda_codigo: str = "ARS", *, alias_cobro: str | None = None,
    tipo_cobro: str | None = None,
) -> dict[str, Any]:
    adaptador = _adaptador_moneda_cobro(moneda_codigo)
    qr_svg = None
    qr_matriz = None
    if url:
        qr = qrcode.QRCode(
            version=None, error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=8, border=4,
        )
        qr.add_data(url)
        qr.make(fit=True)
        qr_svg = _svg_qr(qr)
        qr_matriz = [[bool(celda) for celda in fila] for fila in qr.get_matrix()]
    if alias_cobro:
        nota = (
            "Si no podés escanear el QR, transferí al alias, CBU o CVU mostrado. "
            "Antes de enviar, verificá que el destinatario coincida con el conductor. "
            "El conductor debe comprobar el ingreso antes de marcar el pago como confirmado."
        )
    elif tipo_cobro == "mercadopago_qr_dinamico":
        nota = (
            "Cada pasajero recibe un QR único por asiento. Se verifica automáticamente con Mercado Pago; "
            "el pasajero lo escanea desde su billetera virtual."
        )
    else:
        nota = (
            "El QR abre el link de Mercado Pago del conductor. "
            "Verificá el pago recibido antes de marcarlo como confirmado."
        )
    return {
        "viaje_id": viaje_id,
        "link_cobro": url,
        "qr_svg": qr_svg,
        "qr_matriz": qr_matriz,
        "alias_cobro": alias_cobro,
        "tipo_cobro": tipo_cobro or ("mercadopago" if url else "transferencia"),
        "destino_cobro": (
            "Mercado Pago · QR individual por pasajero"
            if tipo_cobro == "mercadopago_qr_dinamico"
            else "Cuenta Mercado Pago del conductor" if url else "Transferencia bancaria al conductor"
        ),
        "importe": None,
        "moneda_codigo": adaptador.codigo,
        "moneda_simbolo": adaptador.simbolo,
        "moneda_decimales": adaptador.decimales,
        "nota": nota,
        "estados_pago": estados,
    }


def _svg_qr(qr) -> str:
    imagen = qr.make_image(image_factory=SvgPathImage)
    buffer = BytesIO()
    imagen.save(buffer)
    return buffer.getvalue().decode("utf-8")


def confirmar_cobro_pasajero(
    viaje_id: str, pasajero_id: str, usuario: dict[str, Any]
) -> dict[str, Any]:
    """Fachada compatible del caso de uso de confirmación."""
    return GestorCobrosViaje().confirmar(viaje_id, pasajero_id, usuario)


def _parsear_asiento(pasajero_id: str) -> tuple[str, int]:
    try:
        return politicas.parsear_asiento(pasajero_id)
    except ValueError as error:
        raise ErrorCobroViaje(422, str(error)) from error


def _exigir_viaje_cobro(con, viaje_id: str, conductor_id: str, consultar_viaje=None):
    obtener_viaje = obtener_viaje_para_cobro if consultar_viaje is None else consultar_viaje
    viaje = obtener_viaje(con, viaje_id, conductor_id)
    if not viaje:
        raise ErrorCobroViaje(404, "No se encontró un viaje propio.")
    # RN-067: No se pueden confirmar cobros asociados a un viaje cancelado.
    if viaje["estado"] == "cancelado":
        raise ErrorCobroViaje(409, "No se puede confirmar un cobro de un viaje cancelado.")
    return viaje


def _exigir_reserva_cobro(con, solicitud_id: str, viaje_id: str, consultar_solicitud=None):
    obtener_solicitud = obtener_solicitud_aceptada_para_cobro if consultar_solicitud is None else consultar_solicitud
    solicitud = obtener_solicitud(con, solicitud_id, viaje_id)
    # RN-067: El cobro por asiento solo puede registrarse para una reserva aceptada del viaje indicado.
    if not solicitud:
        raise ErrorCobroViaje(404, "No se encontró una reserva aceptada para ese pasajero.")
    return solicitud


def _validar_asiento(asiento_numero: int, cantidad: int) -> None:
    detalle = politicas.validar_asiento(asiento_numero, cantidad)
    # RN-030: Cada asiento confirmado debe corresponder a una plaza individual de la reserva.
    if detalle:
        raise ErrorCobroViaje(422, detalle)


def _insertar_confirmacion(
    con, viaje, solicitud, solicitud_id: str, asiento: int, conductor_id: str,
    repositorio_cobros=None, crear_id=None, reloj=None,
):
    destino = repositorio if repositorio_cobros is None else repositorio_cobros
    # RN-031: El importe de cada cobro se obtiene del precio por asiento guardado en el viaje, nunca del valor enviado por el cliente.
    datos_viaje = dict(viaje)
    moneda_codigo = _codigo_moneda_viaje(datos_viaje)
    _adaptador_moneda_cobro(moneda_codigo)
    importe_centavos = centavos_o_legacy(
        datos_viaje.get("precio_por_asiento_centavos"),
        datos_viaje.get("precio_por_asiento", 0),
        codigo=moneda_codigo,
    )
    importe = desde_centavos(importe_centavos, codigo=moneda_codigo)
    confirmado = _confirmacion_nueva(
        viaje, solicitud, solicitud_id, asiento, conductor_id,
        importe, crear_id, reloj, moneda_codigo=moneda_codigo,
    )
    destino.insertar_confirmacion(con, confirmado)
    return destino.obtener_confirmacion_asiento(con, solicitud_id, asiento)


def _confirmacion_nueva(
    viaje, solicitud, solicitud_id, asiento, conductor_id, importe,
    crear_id=None, reloj=None, moneda_codigo: str = "ARS",
):
    identificador = crear_id or (lambda: uuid.uuid4().hex)
    ahora = reloj or ahora_iso
    return {
        "id": identificador(), "viaje_id": viaje["id"],
        "solicitud_id": solicitud_id, "pasajero_id": solicitud["pasajero_id"],
        "conductor_id": conductor_id, "asiento_numero": asiento,
        "importe": importe,
        "importe_centavos": a_centavos(importe, codigo=moneda_codigo),
        "moneda_codigo": moneda_codigo,
        "confirmado_en": ahora(),
    }


def _presentar_detalle_cobro(confirmacion, moneda_default: str) -> dict[str, Any]:
    fila = dict(confirmacion)
    moneda_codigo = str(fila.get("moneda_codigo") or moneda_default or "ARS").strip().upper()
    adaptador = _adaptador_moneda_cobro(moneda_codigo)
    importe_centavos = centavos_o_legacy(
        fila.get("importe_centavos"),
        fila.get("importe", 0),
        codigo=moneda_codigo,
    )
    return {
        "id": fila["id"],
        "solicitud_id": fila["solicitud_id"],
        "pasajero_id": fila["pasajero_id"],
        "asiento_numero": int(fila["asiento_numero"]),
        "importe": desde_centavos(importe_centavos, codigo=moneda_codigo),
        "moneda_codigo": adaptador.codigo,
        "moneda_simbolo": adaptador.simbolo,
        "moneda_decimales": adaptador.decimales,
        "confirmado_en": fila["confirmado_en"],
        "estado_pago": str(fila.get("estado_pago") or "pagado"),
        "estado_pago_actualizado_en": fila.get("estado_pago_actualizado_en"),
    }


def _presentar_confirmacion(pasajero_id: str, confirmacion, repetido: bool):
    try:
        importe_centavos = confirmacion["importe_centavos"]
    except (KeyError, IndexError):
        importe_centavos = None
    try:
        moneda_codigo = str(confirmacion["moneda_codigo"] or "ARS").strip().upper()
    except (KeyError, IndexError):
        moneda_codigo = "ARS"
    adaptador = _adaptador_moneda_cobro(moneda_codigo)
    importe_guardado = centavos_o_legacy(
        importe_centavos, confirmacion["importe"], codigo=moneda_codigo,
    )
    importe = desde_centavos(importe_guardado, codigo=moneda_codigo)
    return {
        "ok": True, "pasajero_id": pasajero_id, "estado": "pagado",
        "importe": importe,
        "moneda_codigo": moneda_codigo,
        "moneda_simbolo": adaptador.simbolo,
        "moneda_decimales": adaptador.decimales,
        "confirmado_en": confirmacion["confirmado_en"],
        "confirmado_por": confirmacion["conductor_id"],
        "id": confirmacion["id"], "repetido": repetido,
    }
