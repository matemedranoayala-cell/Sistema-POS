import { Component, OnInit, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TorniqueteService } from '../../../../services/torniquete.service';
import { AlumnoService } from '../../../../services/alumno.service';

@Component({
  selector: 'app-torniquete-mini',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './torniquete-mini.component.html'
})
export class TorniqueteMiniComponent implements OnInit {
  @Output() verTodos = new EventEmitter<void>();
  @Output() renovarAlumno = new EventEmitter<string>();

  private torniqueteService = inject(TorniqueteService);
  private alumnoService = inject(AlumnoService);

  criterioFiltro: 'dni' | 'nombre' | 'vencerse' | null = null;
  terminoBusqueda = '';
  todasLasAsistencias: any[] = [];
  asistenciasMostradas: any[] = [];
  alumnos: any[] = [];
  perfilSeleccionado: any = null;
  busquedaActiva = false;

  private readonly nombresPlan: Record<number, string> = {
    1: '2 veces x semana (Bs. 240)',
    2: '3 veces x semana (Bs. 280)',
    3: '4 veces x semana (Bs. 330)',
    4: 'Todos los horarios - Ilimitado (Bs. 400)',
    5: 'Clase Suelta (Bs. 50)'
  };

  ngOnInit() {
    this.cargarDatos();
  }

  cargarDatos() {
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
      error: () => {
        this.alumnos = [];
      }
    });
  }

  seleccionarFiltro(filtro: 'dni' | 'nombre' | 'vencerse') {
    this.criterioFiltro = filtro;
    this.actualizarVista();
  }

  ejecutarFiltro() {
    this.actualizarVista();
  }

  actualizarVista() {
    if (!this.criterioFiltro) {
      this.busquedaActiva = false;
      this.asistenciasMostradas = this.todasLasAsistencias.slice(0, 3);
      return;
    }

    this.busquedaActiva = this.criterioFiltro === 'vencerse' || this.terminoBusqueda.trim().length > 0;
    this.asistenciasMostradas = this.torniqueteService.filtrarAlumnos(
      this.todasLasAsistencias,
      this.criterioFiltro,
      this.terminoBusqueda
    );
  }

  marcarIngreso() {
    if (!this.criterioFiltro || !this.terminoBusqueda.trim()) return;

    const texto = this.terminoBusqueda.trim();
    let payload: any = {};

    if (this.criterioFiltro === 'dni') {
      payload = { dni: texto };
    } else if (this.criterioFiltro === 'nombre') {
      payload = { nombre: texto };
    } else {
      payload = { dni: texto, nombre: texto };
    }

    if (this.asistenciasMostradas.length === 1 && this.asistenciasMostradas[0].alumno) {
      payload.alumno_id = this.asistenciasMostradas[0].alumno;
    }

    this.torniqueteService.registrarIngreso(payload).subscribe({
      next: (res: any) => {
        this.todasLasAsistencias.unshift(res);
        this.terminoBusqueda = '';
        this.actualizarVista();

        if (res.estado !== 'Permitido' || res.clases_restantes <= 0) {
          alert(`ACCESO DENEGADO: ${res.nombre} ya no tiene clases disponibles (0 clases).`);
          return;
        }

        if (res.clases_restantes <= 2 && res.clases_restantes > 0) {
          alert(`Atención: A ${res.nombre} le quedan solo ${res.clases_restantes} clase(s).`);
        }
      },
      error: (err) => {
        const msg = err?.error?.error || 'Alumno no encontrado o sin clases disponibles (0 clases).';
        alert(msg);
      }
    });
  }

  verPerfil(ingreso: any) {
    const alumno = this.alumnos.find(
      a =>
        (ingreso.alumno && Number(a.id) === Number(ingreso.alumno)) ||
        (ingreso.dni && String(a.dni || '').trim() === String(ingreso.dni).trim())
    );

    const planId = Number(alumno?.plan_id || ingreso.plan || 1);
    const clasesRestantes = alumno?.clases_restantes ?? ingreso.clases_restantes ?? 0;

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
      clases_restantes: clasesRestantes,
      vencimiento:
        alumno?.proximo_vencimiento ||
        alumno?.fecha ||
        (alumno?.fecha_inscripcion ? String(alumno.fecha_inscripcion).split('T')[0] : 'Activo'),
      academia: alumno?.academia_origen || ingreso.academia || 'Kombat (Local)',
      estado: ingreso.estado || alumno?.estado || 'Permitido'
    };
  }

  cerrarPerfil() {
    this.perfilSeleccionado = null;
  }

  abrirRenovacionDesdePerfil() {
    if (!this.perfilSeleccionado) return;
    const ci = String(this.perfilSeleccionado.dni || '');
    this.perfilSeleccionado = null;
    this.renovarAlumno.emit(ci);
  }

  obtenerPlaceholder(): string {
    if (!this.criterioFiltro) {
      return 'Primero presiona un botón de filtro arriba para habilitar el buscador...';
    }
    if (this.criterioFiltro === 'dni') {
      return 'Escribe el DNI / CI del alumno y presiona Marcar Ingreso...';
    }
    if (this.criterioFiltro === 'nombre') {
      return 'Escribe el nombre del alumno y presiona Marcar Ingreso...';
    }
    return 'Filtra por nombre o DNI dentro de los próximos a vencer...';
  }

  enviarRecordatorioRenovacion(alumno: any) {
    const telefono = String(alumno.telefono || '').replace(/\D/g, '');
    if (!telefono) {
      alert('El alumno no tiene número de teléfono registrado.');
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
}
