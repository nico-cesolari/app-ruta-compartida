# Archivo: backend/test_cancelacion_conductor_reserva.py
from contextlib import contextmanager

import pytest

from modulos.viajes.casos_uso import solicitudes
from modulos.viajes.modelos import CancelacionSolicitudConductorBody


FILA = {
    "id": "reserva-1",
    "viaje_id": "viaje-1",
    "pasajero_id": "pasajero-1",
    "conductor_id": "conductor-1",
    "estado": "aceptada",
    "cantidad_asientos": 2,
}


class RepositorioFalso:
    def __init__(self, fila=None):
        self.fila = dict(FILA if fila is None else fila)
        self.cancelaciones = []
        self.asientos_liberados = []

    def obtener_para_cancelacion(self, _con, _solicitud_id):
        return self.fila

    def marcar_cancelada_por_conductor(
        self, _con, solicitud_id, conductor_id, actualizado, motivo,
    ):
        self.cancelaciones.append(
            (solicitud_id, conductor_id, actualizado, motivo)
        )
        self.fila["estado"] = "cancelada"
        return True

    def liberar_asientos_activos(self, _con, solicitud_id):
        self.asientos_liberados.append(solicitud_id)
        return 2


def crear_gestor(repo, eventos):
    @contextmanager
    def abrir_conexion():
        yield object()

    return solicitudes.GestorCancelacionSolicitud(
        abrir_conexion=abrir_conexion,
        bloquear=lambda _con, recurso: eventos.append(("bloqueo", recurso)),
        repositorio_solicitudes=repo,
        notificar_usuario=lambda *args: eventos.append(("notificacion", args)),
        registrar=lambda *args: eventos.append(("actividad", args)),
        reloj=lambda: "2026-12-19T12:00:00Z",
    )


def test_conductor_cancela_reserva_confirmada_y_libera_asientos(monkeypatch):
    repo = RepositorioFalso()
    eventos = []

    sincronizaciones = []
    monkeypatch.setattr(
        solicitudes,
        "sincronizar_disponibilidad_viaje",
        lambda _con, viaje_id: sincronizaciones.append(viaje_id),
    )

    gestor = crear_gestor(repo, eventos)

    resultado = gestor.ejecutar_conductor(
        "reserva-1",
        CancelacionSolicitudConductorBody(motivo="Cambio de planes"),
        {"google_id": "conductor-1", "nombre": "Conductor"},
    )

    assert resultado == {"ok": True, "estado": "cancelada"}
    assert repo.cancelaciones == [
        (
            "reserva-1",
            "conductor-1",
            "2026-12-19T12:00:00Z",
            "Cambio de planes",
        )
    ]
    assert repo.asientos_liberados == ["reserva-1"]
    assert sincronizaciones == ["viaje-1"]

    notificaciones = [
        evento for evento in eventos if evento[0] == "notificacion"
    ]
    assert len(notificaciones) == 1
    assert notificaciones[0][1][1] == "pasajero-1"
    assert notificaciones[0][1][2] == "reserva_cancelada"
    assert "Cambio de planes" in notificaciones[0][1][4]


def test_conductor_no_puede_cancelar_reserva_de_otro_conductor():
    repo = RepositorioFalso()
    eventos = []
    gestor = crear_gestor(repo, eventos)

    with pytest.raises(solicitudes.ErrorSolicitud) as error:
        gestor.ejecutar_conductor(
            "reserva-1",
            CancelacionSolicitudConductorBody(),
            {"google_id": "otro-conductor"},
        )

    assert error.value.codigo == "sin_permiso"
    assert repo.cancelaciones == []
    assert repo.asientos_liberados == []


def test_conductor_no_puede_cancelar_solicitud_pendiente():
    fila = {**FILA, "estado": "pendiente"}
    repo = RepositorioFalso(fila)
    eventos = []
    gestor = crear_gestor(repo, eventos)

    with pytest.raises(solicitudes.ErrorSolicitud) as error:
        gestor.ejecutar_conductor(
            "reserva-1",
            CancelacionSolicitudConductorBody(),
            {"google_id": "conductor-1"},
        )

    assert error.value.codigo == "conflicto"
    assert repo.cancelaciones == []
    assert repo.asientos_liberados == []