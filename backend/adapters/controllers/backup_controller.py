import os
import threading
import time
from datetime import datetime, timedelta
from io import StringIO
from django.conf import settings
from django.core.management import call_command
from django.http import HttpResponse
from rest_framework.views import APIView
from infrastructure.django_apps.core_db.models import Bitacora

BACKUP_DIR = os.path.join(settings.BASE_DIR, 'backups')
DIAS_INTERVALO = 30
_hilo_iniciado = False


def ejecutar_respaldo_global(usuario='sistema', origen='Automatico Mensual'):
    os.makedirs(BACKUP_DIR, exist_ok=True)
    marca = datetime.now().strftime('%Y%m%d_%H%M%S')
    nombre_archivo = f'backup_kombat_{marca}.json'
    ruta_archivo = os.path.join(BACKUP_DIR, nombre_archivo)

    salida = StringIO()
    call_command('dumpdata', 'core_db', indent=2, stdout=salida)
    contenido = salida.getvalue()

    with open(ruta_archivo, 'w', encoding='utf-8') as f:
        f.write(contenido)

    Bitacora.objects.create(
        usuario=usuario,
        operacion=f'Backup Global ({origen})',
        modulo='Administracion',
        detalle=f'Respaldo generado: {nombre_archivo}',
        estado='Registrado',
        color='blue'
    )
    return nombre_archivo, contenido


def verificar_y_ejecutar_backup_mensual():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    archivos = [
        os.path.join(BACKUP_DIR, f)
        for f in os.listdir(BACKUP_DIR)
        if f.startswith('backup_kombat_') and f.endswith('.json')
    ]
    if not archivos:
        ejecutar_respaldo_global(usuario='sistema', origen='Automatico Mensual')
        return

    ultimo = max(archivos, key=os.path.getmtime)
    fecha_ultimo = datetime.fromtimestamp(os.path.getmtime(ultimo))
    if datetime.now() - fecha_ultimo >= timedelta(days=DIAS_INTERVALO):
        ejecutar_respaldo_global(usuario='sistema', origen='Automatico Mensual')


def iniciar_programador_backup_mensual():
    global _hilo_iniciado
    if _hilo_iniciado:
        return
    _hilo_iniciado = True

    def ciclo():
        while True:
            try:
                verificar_y_ejecutar_backup_mensual()
            except Exception:
                pass
            time.sleep(86400)

    hilo = threading.Thread(target=ciclo, daemon=True)
    hilo.start()


class BackupController(APIView):
    def get(self, request):
        usr = str(request.query_params.get('usuario', 'admin') or 'admin')
        nombre_archivo, contenido = ejecutar_respaldo_global(
            usuario=usr,
            origen='Descarga Manual'
        )
        respuesta = HttpResponse(contenido, content_type='application/json; charset=utf-8')
        respuesta['Content-Disposition'] = f'attachment; filename="{nombre_archivo}"'
        return respuesta