import { Component, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { AlumnoService } from '../../../../services/alumno.service';
import { BitacoraService } from '../../../../services/bitacora.service';

@Component({
  selector: 'app-modal-nuevo-alumno',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './modal-nuevo-alumno.component.html',
  styleUrls: ['./modal-nuevo-alumno.component.css']
})
export class ModalNuevoAlumnoComponent {
  @Output() cerrar = new EventEmitter<void>();
  @Output() guardar = new EventEmitter<any>();

  private alumnoService = inject(AlumnoService);
  private bitacoraService = inject(BitacoraService);
  private toastr = inject(ToastrService);

  alumno = {
    nombres: '',
    apellidos: '',
    dni: '',
    telefono: '',
    email: '',
    disciplina: '',
    plan: '',
    metodoPago: 'Efectivo',
    esCompetidor: false,
    academiaOrigen: 'Kombat (Local)',
    asociacion: ''
  };

  cerrarModal() {
    this.cerrar.emit();
  }

  filtrarSoloLetras(event: Event, campo: 'nombres' | 'apellidos') {
    const input = event.target as HTMLInputElement;
    const limpio = input.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '');
    input.value = limpio;
    this.alumno[campo] = limpio;
  }

  filtrarSoloNumerosCI(event: Event) {
    const input = event.target as HTMLInputElement;
    const limpio = input.value.replace(/\D/g, '');
    input.value = limpio;
    this.alumno.dni = limpio;
  }

  filtrarTelefonoBolivia(event: Event) {
    const input = event.target as HTMLInputElement;
    let limpio = input.value.replace(/\D/g, '');
    limpio = limpio.replace(/^[^67]+/, '');
    limpio = limpio.slice(0, 8);
    input.value = limpio;
    this.alumno.telefono = limpio;
  }

  private obtenerClasesPorPlan(planId: string): number {
    const mapa: Record<string, number> = {
      '1': 8,
      '2': 12,
      '3': 16,
      '4': 999,
      '5': 1
    };
    return mapa[planId] ?? 8;
  }

  registrarAlumno() {
    const regexLetras = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    const regexSoloNumeros = /^\d+$/;
    const regexCelularBolivia = /^[67]\d{7}$/;

    const nombres = this.alumno.nombres.trim();
    const apellidos = this.alumno.apellidos.trim();
    const dni = this.alumno.dni.trim();
    const telefono = this.alumno.telefono.trim();

    if (!nombres || !apellidos || !dni || !telefono || !this.alumno.disciplina || !this.alumno.plan) {
      this.toastr.warning('Completa Nombres, Apellidos, CI, Teléfono, Disciplina y Plan.', 'Datos Incompletos');
      return;
    }

    if (!regexLetras.test(nombres) || !regexLetras.test(apellidos)) {
      this.toastr.warning('Nombres y Apellidos solo deben contener letras.', 'Formato Inválido');
      return;
    }

    if (!regexSoloNumeros.test(dni)) {
      this.toastr.warning('El CI debe contener únicamente números.', 'CI Inválido');
      return;
    }

    if (!regexCelularBolivia.test(telefono)) {
      this.toastr.warning('El teléfono boliviano debe tener 8 dígitos e iniciar con 6 o 7.', 'Teléfono Inválido');
      return;
    }

    const payload = {
      ...this.alumno,
      nombres,
      apellidos,
      dni,
      telefono,
      clases_restantes: this.obtenerClasesPorPlan(this.alumno.plan)
    };

    this.alumnoService.inscribirAlumno(payload).subscribe({
      next: (respuesta) => {
        this.bitacoraService.registrarEvento(
          'Inscripcion Alumno',
          'Recepcion',
          `Nuevo atleta inscrito: ${nombres} ${apellidos} (CI: ${dni}) - ${this.alumno.disciplina}`
        ).subscribe();

        this.toastr.success(`Atleta ${nombres} inscrito en la base de datos.`, 'Inscripcion Exitosa');
        this.guardar.emit(respuesta);
        this.cerrar.emit();
      },
      error: (error) => {
        const mensaje = error?.status === 0
          ? 'No se pudo conectar con el servidor. Verifica que el backend esté iniciado.'
          : error?.error?.error || 'No se pudo guardar el alumno en el servidor.';
        this.toastr.error(mensaje, 'Error al Inscribir');
      }
    });
  }
}
