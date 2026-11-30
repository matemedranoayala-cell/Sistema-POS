import { Component, Output, EventEmitter, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import Swal from 'sweetalert2';
import { AsistenciaService } from '../../../../services/asistencia.service';
import { BitacoraService } from '../../../../services/bitacora.service';
import { TorniqueteService } from '../../../../services/torniquete.service';
import { AlumnoService } from '../../../../services/alumno.service';
import {
  AlumnoEncontrado,
  BusquedaAlumnosService,
  CriterioBusqueda
} from '../../../../services/busqueda-alumnos.service';
import { BuscadorAccesoComponent } from '../buscador-acceso/buscador-acceso.component';
import { FilaAcceso, FilaAccesoComponent } from '../fila-acceso/fila-acceso.component';
import { ModalResultadosAccesoComponent } from '../modal-resultados-acceso/modal-resultados-acceso.component';

const RESULTADOS_EN_TARJETA = 2;

@Component({
  selector: 'app-torniquete-mini',
  standalone: true,
  imports: [CommonModule, FormsModule, BuscadorAccesoComponent, FilaAccesoComponent, ModalResultadosAccesoComponent],
  templateUrl: './torniquete-mini.component.html',
  styleUrls: ['./torniquete-mini.component.css']
})
export class TorniqueteMiniComponent implements OnInit {
  @Output() verTodos = new EventEmitter<void>();
  @Output() renovarAlumno = new EventEmitter<string>();
  @ViewChild(BuscadorAccesoComponent) buscador?: BuscadorAccesoComponent;

  private asistenciaService = inject(AsistenciaService);
  private busquedaService = inject(BusquedaAlumnosService);
  private bitacoraService = inject(BitacoraService);
  private torniqueteService = inject(TorniqueteService);
  private alumnoService = inject(AlumnoService);
  private toastr = inject(ToastrService);

  ultimoIngreso: FilaAcceso | null = null;
  resultados: FilaAcceso[] | null = null;
  ultimaBusqueda: { criterio: CriterioBusqueda; termino: string } | null = null;
  buscando = false;
  registrandoId: number | null = null;
  mostrarModalResultados = false;

  criterioFiltro: 'dni' | 'nombre' | 'vencerse' | null = null;
  terminoBusqueda = '';
  todasLasAsistencias: any[] = [];
  asistenciasMostradas: any[] = [];
  alumnos: any[] = [];
  perfilSeleccionado: any = null;

  private readonly nombresPlan: Record<number, string> = {
    1: '2 veces x semana (Bs. 240)',
    2: '3 veces x semana (Bs. 280)',
    3: '4 veces x semana (Bs. 330)',
    4: 'Todos los horarios - Ilimitado (Bs. 400)',
    5: 'Clase Suelta (Bs. 50)'
  };

  get resultadosEnTarjeta(): FilaAcceso[] {
    return (this.resultados ?? []).slice(0, RESULTADOS_EN_TARJETA);
  }

  get resultadosOcultos(): number {
    return Math.max(0, (this.resultados?.length ?? 0) - RESULTADOS_EN_TARJETA);
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.asistenciaService.obtenerAsistenciasHoy().subscribe({
      next: (data) => {
        const item = Array.isArray(data) ? data[0] : null;
        this.ultimoIngreso = item
          ? {
              id: item.id,
              alumnoId: item.alumno,
              hora: item.hora || this.formatearHora(item.fecha_hora),
              nombre: String(item.nombre || 'ATLETA KOMBAT').toUpperCase(),
              dni: String(item.dni || ''),
              plan: String(item.plan || '1'),
              academia: item.academia || 'Kombat',
              estado: item.estado_acceso || item.estado || 'Permitido'
            }
          : null;
      },
      error: () => {
        this.ultimoIngreso = null;
      }
    });

    this.torniqueteService.obtenerAsistencias().subscribe({
      next: (res) => {
        this.todasLasAsistencias = Array.isArray(res) ? res : [];
        this.actualizarVista();
      },
      error: (err) => console.error(err)
    });
    this.alumnoService.obtenerAlumnos().subscribe({
      next: (data) => {
        this.alumnos = Array.isArray(data) ? data : [];
      },
      error: (err) => console.error(err)
    });
  }

  buscar(evento: { criterio: CriterioBusqueda; termino: string }): void {
    if (!evento.termino) {
      this.toastr.warning(
        evento.criterio === 'ci' ? 'Escribe o escanea el CI del atleta.' : 'Escribe el nombre del atleta.',
        'Torniquete'
      );
      return;
    }

    this.buscando = true;
    this.busquedaService.buscar(evento.criterio, evento.termino).subscribe({
      next: (alumnos) => {
        this.buscando = false;
        this.ultimaBusqueda = evento;
        this.resultados = alumnos.map(a => this.aFila(a));
        this.mostrarModalResultados = false;
      },
      error: (err) => {
        this.buscando = false;
        this.toastr.error(err?.error?.error ?? 'No se pudo realizar la búsqueda.', 'Error');
      }
    });
  }

  limpiarBusqueda(): void {
    this.resultados = null;
    this.ultimaBusqueda = null;
    this.mostrarModalResultados = false;
  }

  abrirModalResultados(): void {
    if (this.resultados?.length) this.mostrarModalResultados = true;
  }

  async marcarIngreso(fila: FilaAcceso): Promise<void> {
    if (this.registrandoId !== null) return;

    if (fila.membresiaVigente === false) {
      const confirmacion = await Swal.fire({
        title: 'Membresía no vigente',
        text: fila.vencimientoMembresia
          ? `La membresía de ${fila.nombre} venció el ${fila.vencimientoMembresia}. ¿Registrar el ingreso igual?`
          : `${fila.nombre} no tiene pagos registrados. ¿Registrar el ingreso igual?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, registrar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#111827'
      });
      if (!confirmacion.isConfirmed) return;
    }

    this.registrandoId = fila.alumnoId;
    this.asistenciaService.marcarIngreso({
      alumno: fila.alumnoId,
      estado_acceso: 'Permitido'
    }).subscribe({
      next: () => {
        this.registrandoId = null;
        this.bitacoraService.registrarEvento(
          'Ingreso Torniquete',
          'Control de Acceso',
          `Acceso permitido a ${fila.nombre} (CI: ${fila.dni || 'S/N'})`
        ).subscribe();

        this.toastr.success(`Bienvenido ${fila.nombre}`, 'Acceso Permitido');
        this.buscador?.limpiar();
        this.limpiarBusqueda();
        this.cargarDatos();
      },
      error: () => {
        this.registrandoId = null;
        this.toastr.error('No se pudo registrar la asistencia.', 'Error');
      }
    });
  }

  verPerfil(fila: FilaAcceso): void {
    const vigencia = fila.membresiaVigente === undefined
      ? ''
      : `<p style="margin: 8px 0;"><strong>Membresía:</strong> ${
          fila.membresiaVigente
            ? `Vigente hasta ${fila.vencimientoMembresia}`
            : (fila.vencimientoMembresia ? `Vencida el ${fila.vencimientoMembresia}` : 'Sin pagos registrados')
        }</p>`;

    Swal.fire({
      title: this.escaparHtml(fila.nombre),
      html: `
        <div style="text-align: left; padding: 10px; font-family: Inter, sans-serif; color: #1e293b;">
          <p style="margin: 8px 0;"><strong>CI / Documento:</strong> ${this.escaparHtml(fila.dni || 'Registrado')}</p>
          <p style="margin: 8px 0;"><strong>Plan Activo:</strong> Plan ID ${this.escaparHtml(fila.plan)}</p>
          <p style="margin: 8px 0;"><strong>Academia:</strong> ${this.escaparHtml(fila.academia)}</p>
          <p style="margin: 8px 0;"><strong>Registro:</strong> ${this.escaparHtml(fila.hora)}</p>
          ${vigencia}
          <p style="margin: 8px 0;"><strong>Estado:</strong> <span style="color: #16a34a; font-weight: 700;">${this.escaparHtml(fila.estado)}</span></p>
        </div>
      `,
      icon: 'info',
      confirmButtonText: 'Cerrar',
      confirmButtonColor: '#2563eb'
    });
  }

  verHistorialCompleto(): void {
    this.verTodos.emit();
  }

  seleccionarFiltro(filtro: 'dni' | 'nombre' | 'vencerse'): void {
    this.criterioFiltro = filtro;
    this.actualizarVista();
  }

  ejecutarFiltro(): void {
    this.actualizarVista();
  }

  actualizarVista(): void {
    if (!this.criterioFiltro) {
      this.asistenciasMostradas = this.todasLasAsistencias.slice(0, 3);
      return;
    }
    this.asistenciasMostradas = this.torniqueteService.filtrarAlumnos(
      this.todasLasAsistencias,
      this.criterioFiltro,
      this.terminoBusqueda
    );
  }

  marcarIngresoFiltrado(ingreso: any): void {
    if (!ingreso?.alumno) return;
    this.asistenciaService.marcarIngreso({ alumno: ingreso.alumno, estado_acceso: 'Permitido' }).subscribe({
      next: () => {
        this.toastr.success(`Bienvenido ${ingreso.nombre}`, 'Acceso Permitido');
        this.cargarDatos();
      },
      error: (err) => this.toastr.error(err?.error?.error ?? 'No se pudo registrar la asistencia.', 'Error')
    });
  }

  verPerfilFiltrado(ingreso: any): void {
    const alumno = this.alumnos.find(
      a =>
        (ingreso.alumno && Number(a.id) === Number(ingreso.alumno)) ||
        (ingreso.dni && String(a.dni || '').trim() === String(ingreso.dni).trim())
    );
    const planId = Number(alumno?.plan_id || ingreso.plan || 1);
    this.perfilSeleccionado = {
      nombre: alumno
        ? `${alumno.nombre || ''} ${alumno.apellidos || ''}`.trim().toUpperCase()
        : String(ingreso.nombre || 'ATLETA KOMBAT').toUpperCase(),
      dni: alumno?.dni || ingreso.dni || 'S/N',
      telefono: alumno?.telefono || ingreso.telefono || '',
      email: alumno?.email || 'No registrado',
      disciplina: alumno?.disciplina_id || alumno?.disciplina || 'General',
      planId,
      planNombre: this.nombresPlan[planId] || `Plan ${planId}`,
      clases_restantes: alumno?.clases_restantes ?? ingreso.clases_restantes ?? 0,
      vencimiento: alumno?.proximo_vencimiento || alumno?.fecha || 'Activo',
      academia: alumno?.academia_origen || ingreso.academia || 'Kombat (Local)',
      estado: ingreso.estado || alumno?.estado || 'Permitido'
    };
  }

  cerrarPerfil(): void {
    this.perfilSeleccionado = null;
  }

  abrirRenovacionDesdePerfil(): void {
    if (!this.perfilSeleccionado) return;
    const ci = String(this.perfilSeleccionado.dni || '');
    this.perfilSeleccionado = null;
    this.renovarAlumno.emit(ci);
  }

  enviarRecordatorioRenovacion(alumno: any): void {
    const telefono = String(alumno.telefono || '').replace(/\D/g, '');
    if (!telefono) {
      this.toastr.warning('El alumno no tiene número de teléfono registrado.');
      return;
    }

    const prefijo = telefono.startsWith('591') ? telefono : `591${telefono}`;
    const linkQr = 'https://i.imgur.com/TuQrDePago.png';
    const clases = Number(alumno.clases_restantes ?? 0);
    const estadoTexto = clases <= 0
      ? 'tu membresía ha *finalizado* (0 clases disponibles) y ya no podrás ingresar por el torniquete hasta renovar'
      : `tu membresía está por agotarse (te quedan solo *${clases} clase(s)*)`;
    const mensaje = `Hola *${alumno.nombre}*, te escribimos de *Altitud MMA*.\n\nTe avisamos que ${estadoTexto}.\n\nSi deseas renovar tu plan, puedes pagar escaneando nuestro QR aquí: ${linkQr}\n\n¡Nos vemos en el tatami! 🥋`;

    window.open(`https://wa.me/${prefijo}?text=${encodeURIComponent(mensaje)}`, '_blank');
  }

  obtenerPlaceholder(): string {
    if (!this.criterioFiltro) return 'Elige un filtro para ver asistencias o alumnos próximos a vencer.';
    if (this.criterioFiltro === 'dni') return 'Filtrar asistencias por CI...';
    if (this.criterioFiltro === 'nombre') return 'Filtrar asistencias por nombre...';
    return 'Alumnos con 2 clases o menos...';
  }

  private aFila(a: AlumnoEncontrado): FilaAcceso {
    return {
      id: a.id,
      alumnoId: a.id,
      hora: 'Listo para ingreso',
      nombre: a.nombre,
      dni: a.dni,
      plan: String(a.plan_id ?? '1'),
      academia: a.academia,
      estado: a.estado,
      membresiaVigente: a.membresia_vigente,
      vencimientoMembresia: a.vencimiento_membresia
    };
  }

  private formatearHora(fechaIso: string): string {
    const d = fechaIso ? new Date(fechaIso) : new Date();
    if (isNaN(d.getTime())) return String(fechaIso);
    return d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  private escaparHtml(texto: string): string {
    return String(texto ?? '').replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string
    ));
  }
}
