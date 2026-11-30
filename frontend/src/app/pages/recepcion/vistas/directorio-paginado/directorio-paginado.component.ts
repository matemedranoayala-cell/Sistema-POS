import { Component, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaginacionComponent } from '../../../../compartido/componentes/paginacion/paginacion.component';
import { AlumnoService } from '../../../../services/alumno.service';

@Component({
  selector: 'app-directorio-paginado',
  standalone: true,
  imports: [CommonModule, PaginacionComponent],
  templateUrl: './directorio-paginado.component.html'
})
export class DirectorioPaginadoComponent implements OnInit {
  @Output() volver = new EventEmitter<void>();
  @Output() renovarAlumno = new EventEmitter<string>();

  private alumnoService = inject(AlumnoService);

  atletas: any[] = [];
  atletasPaginados: any[] = [];
  atletaSeleccionado: any = null;
  paginaActual = 1;
  itemsPorPagina = 4;

  private readonly nombresPlan: Record<number, string> = {
    1: '2 veces x semana (Bs. 240)',
    2: '3 veces x semana (Bs. 280)',
    3: '4 veces x semana (Bs. 330)',
    4: 'Todos los horarios - Ilimitado (Bs. 400)',
    5: 'Clase Suelta (Bs. 50)'
  };

  ngOnInit() {
    this.cargarDirectorio();
  }

  cargarDirectorio() {
    this.alumnoService.obtenerAlumnos().subscribe({
      next: (data) => {
        const lista = Array.isArray(data) ? data : [];
        this.atletas = lista.map(a => {
          const planId = Number(a.plan_id || 1);
          return {
            id: a.id,
            nombre: `${a.nombre || ''} ${a.apellidos || ''}`.trim().toUpperCase() || 'ATLETA KOMBAT',
            ci: a.dni || 'S/N',
            telefono: a.telefono || '',
            email: a.email || 'No registrado',
            disciplina: a.disciplina_id || a.disciplina || 'General',
            planId,
            plan: this.nombresPlan[planId] || `Plan ${planId}`,
            clasesRestantes: a.clases_restantes ?? 0,
            academia: a.academia_origen || 'Kombat',
            vencimiento: a.proximo_vencimiento || a.fecha || (a.fecha_inscripcion ? String(a.fecha_inscripcion).split('T')[0] : 'Activo'),
            estado: a.estado || 'Activo'
          };
        });
        this.actualizarPaginacion(1);
      },
      error: () => {
        this.atletas = [];
        this.actualizarPaginacion(1);
      }
    });
  }

  actualizarPaginacion(pagina: number) {
    this.paginaActual = pagina;
    const inicio = (pagina - 1) * this.itemsPorPagina;
    this.atletasPaginados = this.atletas.slice(inicio, inicio + this.itemsPorPagina);
  }

  verDetalle(atleta: any) {
    this.atletaSeleccionado = atleta;
  }

  cerrarDetalle() {
    this.atletaSeleccionado = null;
  }

  abrirRenovacion(atleta: any) {
    this.atletaSeleccionado = null;
    this.renovarAlumno.emit(String(atleta.ci));
  }

  enviarWhatsApp(atleta: any) {
    const telefono = String(atleta.telefono || '').replace(/\D/g, '');
    if (!telefono) {
      alert('Este atleta no tiene número de teléfono registrado.');
      return;
    }

    const prefijo = telefono.startsWith('591') ? telefono : `591${telefono}`;
    const linkQr = 'https://i.imgur.com/TuQrDePago.png';
    const clases = Number(atleta.clasesRestantes ?? 0);

    const detalleEstado = clases <= 0
      ? 'tu membresía ha *finalizado* (0 clases restantes)'
      : clases <= 2
        ? `te quedan menos de 2 clases (*${clases} clase(s) restante(s)*)`
        : `tu plan actual es *${atleta.plan}* (vence el ${atleta.vencimiento})`;

    const mensaje = `Hola *${atleta.nombre}*, te escribimos de *Altitud MMA*.\n\nTe informamos que ${detalleEstado}.\n\nSi deseas renovar tu membresía, puedes realizar el pago escaneando nuestro QR aquí: ${linkQr}\n\n¡Te esperamos en el tatami! 🥋`;

    window.open(`https://wa.me/${prefijo}?text=${encodeURIComponent(mensaje)}`, '_blank');
  }
}
