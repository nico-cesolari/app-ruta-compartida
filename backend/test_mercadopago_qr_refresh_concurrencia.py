# Archivo: backend/test_mercadopago_qr_refresh_concurrencia.py
"""Regresiones de concurrencia al rotar credenciales OAuth de Mercado Pago."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager

from modulos.pagos.persistencia import mercadopago_qr as repositorio_qr


def test_actualizar_tokens_no_sobrescribe_una_rotacion_mas_reciente(monkeypatch):
    con = sqlite3.connect(":memory:")
    con.row_factory = sqlite3.Row
    con.execute(
        """CREATE TABLE mercadopago_cuentas (
            usuario_id TEXT PRIMARY KEY,
            access_token_cifrado TEXT NOT NULL,
            refresh_token_cifrado TEXT NOT NULL,
            expira_en INTEGER NOT NULL,
            actualizado_en TEXT NOT NULL
        )"""
    )
    con.execute(
        """INSERT INTO mercadopago_cuentas
           VALUES ('conductor-1', 'access-original', 'refresh-original', 100, 'inicio')"""
    )

    @contextmanager
    def conexion_prueba():
        yield con

    monkeypatch.setattr(repositorio_qr, "conexion", conexion_prueba)
    monkeypatch.setattr(repositorio_qr, "bloquear_recurso", lambda *_: None)

    primera_rotacion = repositorio_qr.actualizar_tokens(
        "conductor-1",
        "access-vigente",
        "refresh-vigente",
        5000,
        "primera-rotacion",
        refresh_token_cifrado_esperado="refresh-original",
    )
    segunda_rotacion_obsoleta = repositorio_qr.actualizar_tokens(
        "conductor-1",
        "access-obsoleto",
        "refresh-obsoleto",
        6000,
        "segunda-rotacion",
        refresh_token_cifrado_esperado="refresh-original",
    )

    fila = con.execute(
        """SELECT access_token_cifrado, refresh_token_cifrado, expira_en
           FROM mercadopago_cuentas WHERE usuario_id = 'conductor-1'"""
    ).fetchone()

    assert primera_rotacion is True
    assert segunda_rotacion_obsoleta is False
    assert tuple(fila) == ("access-vigente", "refresh-vigente", 5000)
    con.close()


def _gestor_con_rotacion_concurrente(monkeypatch, error_proveedor=None):
    from modulos.pagos.casos_uso import mercadopago_qr as casos_qr
    from modulos.pagos.proveedores.mercadopago_qr import MercadoPagoQrError

    monkeypatch.setenv("MERCADOPAGO_CLIENT_ID", "cliente-prueba")
    monkeypatch.setenv("MERCADOPAGO_CLIENT_SECRET", "secreto-prueba")
    monkeypatch.setenv(
        "MERCADOPAGO_OAUTH_REDIRECT_URI",
        "https://ruta.example/pagos/mercadopago/callback",
    )
    monkeypatch.setattr(casos_qr, "cifrar", lambda valor: valor)
    monkeypatch.setattr(casos_qr, "descifrar", lambda valor: valor)

    class Repositorio:
        cuenta = {
            "usuario_id": "conductor-1",
            "usuario_mp_id": "vendedor-1",
            "access_token_cifrado": "access-vencido",
            "refresh_token_cifrado": "refresh-original",
            "expira_en": 900,
        }

        def obtener_cuenta(self, _usuario_id):
            return dict(self.cuenta)

        def actualizar_tokens(
            self,
            usuario_id,
            access_token_cifrado,
            refresh_token_cifrado,
            expira_en,
            ahora_iso,
            *,
            refresh_token_cifrado_esperado,
        ):
            if self.cuenta["refresh_token_cifrado"] != refresh_token_cifrado_esperado:
                return False
            self.cuenta.update(
                access_token_cifrado=access_token_cifrado,
                refresh_token_cifrado=refresh_token_cifrado,
                expira_en=expira_en,
            )
            return True

    repositorio = Repositorio()

    def renovar(_parametros):
        # Simula que otro worker completó y persistió la rotación primero.
        repositorio.cuenta.update(
            access_token_cifrado="access-mas-reciente",
            refresh_token_cifrado="refresh-mas-reciente",
            expira_en=8000,
        )
        if error_proveedor:
            raise MercadoPagoQrError(400, "refresh token ya utilizado")
        return {
            "access_token": "access-obsoleto",
            "refresh_token": "refresh-obsoleto",
            "expires_in": 3600,
        }

    gestor = casos_qr.GestorMercadoPagoQr(
        repositorio=repositorio,
        proveedor_oauth=renovar,
        reloj=lambda: 1000,
    )
    return gestor, repositorio


def test_renovacion_concurrente_prefiere_tokens_ya_rotados(monkeypatch):
    gestor, repositorio = _gestor_con_rotacion_concurrente(monkeypatch)

    token, vendedor = gestor._obtener_token_vendedor("conductor-1")

    assert token == "access-mas-reciente"
    assert vendedor == "vendedor-1"
    assert repositorio.cuenta["refresh_token_cifrado"] == "refresh-mas-reciente"


def test_error_por_refresh_reutilizado_recupera_la_rotacion_confirmada(monkeypatch):
    from modulos.pagos.proveedores.mercadopago_qr import MercadoPagoQrError

    gestor, repositorio = _gestor_con_rotacion_concurrente(
        monkeypatch,
        error_proveedor=MercadoPagoQrError(400, "refresh token ya utilizado"),
    )

    token, vendedor = gestor._obtener_token_vendedor("conductor-1")

    assert token == "access-mas-reciente"
    assert vendedor == "vendedor-1"
    assert repositorio.cuenta["refresh_token_cifrado"] == "refresh-mas-reciente"
