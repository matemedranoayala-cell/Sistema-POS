from dataclasses import dataclass

DURACION_MENSUALIDAD_DIAS = 30


@dataclass(frozen=True)
class PlanMensual:
    id: int
    nombre: str
    precio: float
    clases: int


# Mismos planes y precios que ofrece recepción al inscribir y renovar.
CATALOGO_PLANES = {
    1: PlanMensual(id=1, nombre="Plan 2 veces por semana", precio=240.0, clases=8),
    2: PlanMensual(id=2, nombre="Plan 3 veces por semana", precio=280.0, clases=12),
    3: PlanMensual(id=3, nombre="Plan 4 veces por semana", precio=330.0, clases=16),
    4: PlanMensual(id=4, nombre="Plan ilimitado", precio=400.0, clases=999),
    5: PlanMensual(id=5, nombre="Clase suelta", precio=50.0, clases=1),
}

METODOS_PAGO = ("Efectivo", "QR / Transferencia")


def obtener_plan(plan_id) -> PlanMensual | None:
    try:
        return CATALOGO_PLANES.get(int(plan_id))
    except (TypeError, ValueError):
        return None
