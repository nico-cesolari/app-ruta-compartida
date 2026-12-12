# Archivo: backend/test_persistencia_despues_commit.py
"""Pruebas de efectos diferidos hasta confirmar la transacción."""
from __future__ import annotations

from contextlib import contextmanager

import pytest

from compartido import persistencia


class AdaptadorFalso:
    integridad_error = RuntimeError

    def __init__(self, fallar: bool = False):
        self.con = object()
        self.fallar = fallar

    @contextmanager
    def conexion(self):
        yield self.con
        if self.fallar:
            raise RuntimeError("falló el commit simulado")

    def inicializar(self):
        return None


def test_efectos_se_ejecutan_despues_del_commit(monkeypatch):
    adaptador = AdaptadorFalso()
    ejecutados = []
    monkeypatch.setattr(persistencia, "ADAPTADOR", adaptador)

    with persistencia.conexion() as con:
        persistencia.despues_del_commit(con, lambda: ejecutados.append("confirmado"))
        assert ejecutados == []

    assert ejecutados == ["confirmado"]


def test_efectos_no_se_ejecutan_si_hay_rollback(monkeypatch):
    adaptador = AdaptadorFalso(fallar=True)
    ejecutados = []
    monkeypatch.setattr(persistencia, "ADAPTADOR", adaptador)

    with pytest.raises(RuntimeError, match="falló el commit simulado"):
        with persistencia.conexion() as con:
            persistencia.despues_del_commit(con, lambda: ejecutados.append("confirmado"))
            raise RuntimeError("falló el commit simulado")

    assert ejecutados == []



def test_fallo_de_callback_no_impide_ejecutar_los_siguientes(monkeypatch, caplog):
    adaptador = AdaptadorFalso()
    ejecutados = []
    monkeypatch.setattr(persistencia, "ADAPTADOR", adaptador)

    def fallar():
        raise ValueError("fallo externo")

    with persistencia.conexion() as con:
        persistencia.despues_del_commit(con, fallar)
        persistencia.despues_del_commit(con, lambda: ejecutados.append("segundo"))

    assert ejecutados == ["segundo"]
    assert "Falló un efecto posterior al commit" in caplog.text
