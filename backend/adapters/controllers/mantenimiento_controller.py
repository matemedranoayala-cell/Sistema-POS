import re
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from infrastructure.django_apps.core_db.models import ReporteEquipo, Bitacora


class ResolverReporteEquipoController(APIView):
    def post(self, request):
        detalle_original = str(request.data.get('detalle_original', '') or '').strip()
        descontar = bool(request.data.get('descontar', False))
        usuario = str(request.data.get('usuario', 'admin') or 'admin').strip()
        usuario_origen = str(request.data.get('usuario_origen', '') or '').strip()
        desc_revision = str(request.data.get('desc_revision', '') or '').strip()
        aplicar_firma = bool(request.data.get('aplicar_firma', False))
        nombre_firma = str(request.data.get('nombre_firma', '') or '').strip()
        desc_firma = str(request.data.get('desc_firma', '') or '').strip()

        descontado = False
        if descontar:
            reporte = self._buscar_reporte(detalle_original)
            if reporte:
                reporte.delete()
                descontado = True

        partes = []
        if descontar:
            partes.append(f"REVISADO: {desc_revision}")
        if aplicar_firma:
            partes.append(f"FIRMA DIGITAL ({nombre_firma}): {desc_firma}")

        Bitacora.objects.create(
            usuario=usuario,
            operacion='Resolución Reporte de Daño (ADMIN)',
            modulo='Mantenimiento',
            detalle=f"Ref [{usuario_origen}]: {detalle_original} | {' | '.join(partes)}",
            estado='Firmado' if aplicar_firma else 'Revisado',
            color='green'
        )

        return Response(
            {
                'descontado': descontado,
                'pendientes': ReporteEquipo.objects.count()
            },
            status=status.HTTP_200_OK
        )

    def _buscar_reporte(self, detalle):
        if not detalle:
            return None

        coincidencia = re.match(r'^\s*(.*?)\s*\((.*?)\)\s*:\s*(.*)\s*$', detalle)
        if coincidencia:
            equipo = coincidencia.group(1).strip()
            estado_danio = coincidencia.group(2).strip()
            descripcion = coincidencia.group(3).strip()

            reporte = ReporteEquipo.objects.filter(
                equipo__iexact=equipo,
                estado_danio__iexact=estado_danio,
                descripcion__iexact=descripcion
            ).order_by('-fecha_reporte').first()
            if reporte:
                return reporte

            reporte = ReporteEquipo.objects.filter(
                equipo__iexact=equipo,
                descripcion__iexact=descripcion
            ).order_by('-fecha_reporte').first()
            if reporte:
                return reporte

            reporte = ReporteEquipo.objects.filter(
                descripcion__iexact=descripcion
            ).order_by('-fecha_reporte').first()
            if reporte:
                return reporte

            return ReporteEquipo.objects.filter(
                equipo__icontains=equipo
            ).order_by('-fecha_reporte').first()

        return ReporteEquipo.objects.filter(
            descripcion__icontains=detalle
        ).order_by('-fecha_reporte').first()