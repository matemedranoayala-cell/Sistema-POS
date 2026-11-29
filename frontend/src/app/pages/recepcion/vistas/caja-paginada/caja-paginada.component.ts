import { Component, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PaginacionComponent } from '../../../../compartido/componentes/paginacion/paginacion.component';
import { VentaService } from '../../../../services/venta.service';
import { AlumnoService } from '../../../../services/alumno.service';
import { RenovacionService } from '../../../../services/renovacion.service';

@Component({
  selector: 'app-caja-paginada',
  standalone: true,
  imports: [CommonModule, PaginacionComponent],
  templateUrl: './caja-paginada.component.html'
})
export class CajaPaginadaComponent implements OnInit {
  @Output() volver = new EventEmitter<void>();

  private ventaService = inject(VentaService);
  private alumnoService = inject(AlumnoService);
  private renovacionService = inject(RenovacionService);

  todasLasTransacciones: any[] = [];
  transacciones: any[] = [];
  transaccionesPaginadas: any[] = [];
  filtroTipo: 'todos' | 'inscripcion' | 'renovacion' | 'venta' = 'todos';
  totalDelDia = 0;
  paginaActual = 1;
  itemsPorPagina = 4;

  private readonly infoPlanes: Record<number, { nombre: string; precio: number }> = {
    1: { nombre: '2 veces x semana', precio: 240 },
    2: { nombre: '3 veces x semana', precio: 280 },
    3: { nombre: '4 veces x semana', precio: 330 },
    4: { nombre: 'Todos los horarios (Ilimitado)', precio: 400 },
    5: { nombre: 'Clase Suelta', precio: 50 }
  };

  ngOnInit() {
    forkJoin({
      ventas: this.ventaService.obtenerVentas().pipe(catchError(() => of([]))),
      alumnos: this.alumnoService.obtenerAlumnos().pipe(catchError(() => of([]))),
      pagos: this.renovacionService.obtenerPagos().pipe(catchError(() => of([])))
    }).subscribe(({ ventas, alumnos, pagos }) => {
      const listaAlumnos = Array.isArray(alumnos) ? alumnos : [];
      const listaPagos = Array.isArray(pagos) ? pagos : [];
      const listaVentas = Array.isArray(ventas) ? ventas : [];

      const mapaAlumnos = new Map<number, any>();
      listaAlumnos.forEach(a => mapaAlumnos.set(Number(a.id), a));

      const movimientos: any[] = [];

      const inscripcionesHoy = listaAlumnos.filter(a => this.esDeHoy(a.fecha_inscripcion || a.fecha));
      inscripcionesHoy.forEach(a => {
        const planId = Number(a.plan_id || 1);
        const info = this.infoPlanes[planId] || { nombre: `Plan ${planId}`, precio: 240 };
        const nombre = `${a.nombre || ''} ${a.apellidos || ''}`.trim().toUpperCase() || 'ATLETA';
        const fechaRaw = a.fecha_inscripcion || a.fecha;

        movimientos.push({
          tipo: 'inscripcion',
          etiqueta: 'Inscripción',
          concepto: nombre,
          detalle: `CI: ${a.dni || 'S/N'} · ${info.nombre}`,
          metodo: a.metodo_pago || 'Efectivo',
          hora: this.formatearHora(fechaRaw),
          montoNumero: info.precio,
          monto: `Bs ${info.precio}`,
          timestamp: this.obtenerTimestamp(fechaRaw)
        });
      });

      const pagosHoy = listaPagos.filter(p => this.esDeHoy(p.fecha_pago || p.fecha));
      pagosHoy.forEach(p => {
        const alumno = mapaAlumnos.get(Number(p.alumno || p.alumno_id));
        const nombre = alumno
          ? `${alumno.nombre || ''} ${alumno.apellidos || ''}`.trim().toUpperCase()
          : `Alumno #${p.alumno || p.alumno_id || p.id}`;
        const ci = alumno?.dni ? `CI: ${alumno.dni}` : `Pago #${p.id}`;
        const montoNum = Number(p.monto || 0);
        const fechaRaw = p.fecha_pago || p.fecha;

        movimientos.push({
          tipo: 'renovacion',
          etiqueta: 'Renovación',
          concepto: nombre,
          detalle: `${ci} · Vence: ${p.proximo_vencimiento || '30 días'}`,
          metodo: p.metodo_pago || 'Efectivo',
          hora: this.formatearHora(fechaRaw),
          montoNumero: montoNum,
          monto: `Bs ${montoNum}`,
          timestamp: this.obtenerTimestamp(fechaRaw)
        });
      });

      const ventasHoy = listaVentas.filter(v => this.esDeHoy(v.fecha));
      ventasHoy.forEach(v => {
        const rol = String(v.rol_cliente || '').toLowerCase();
        if (rol.includes('inscripci') || rol.includes('renovaci')) {
          return;
        }

        const esDuplicadoDePago = !v.cliente_nombre && pagosHoy.some(p => {
          const mismoMonto = Number(p.monto) === Number(v.total);
          const mismoMetodo = (p.metodo_pago || 'Efectivo') === (v.metodo_pago || 'Efectivo');
          const diffMs = Math.abs(this.obtenerTimestamp(p.fecha_pago) - this.obtenerTimestamp(v.fecha));
          return mismoMonto && mismoMetodo && diffMs <= 15000;
        });

        if (esDuplicadoDePago) {
          return;
        }

        const montoNum = Number(v.total || 0);
        const nombreCliente = String(v.cliente_nombre || '').trim();
        const fechaRaw = v.fecha;

        movimientos.push({
          tipo: 'venta',
          etiqueta: v.rol_cliente || 'Venta',
          concepto: nombreCliente ? nombreCliente.toUpperCase() : `Transacción #${v.id} - Recepción`,
          detalle: v.vendedor ? `Registrado por: ${v.vendedor}` : `Venta #${v.id}`,
          metodo: v.metodo_pago || 'Efectivo',
          hora: v.hora || this.formatearHora(fechaRaw),
          montoNumero: montoNum,
          monto: `Bs ${montoNum}`,
          timestamp: this.obtenerTimestamp(fechaRaw)
        });
      });

      movimientos.sort((a, b) => b.timestamp - a.timestamp);
      this.todasLasTransacciones = movimientos;
      this.aplicarFiltro('todos');
    });
  }

  aplicarFiltro(tipo: 'todos' | 'inscripcion' | 'renovacion' | 'venta') {
    this.filtroTipo = tipo;
    this.transacciones =
      tipo === 'todos'
        ? this.todasLasTransacciones
        : this.todasLasTransacciones.filter(t => t.tipo === tipo);
    this.totalDelDia = this.transacciones.reduce((acc, item) => acc + Number(item.montoNumero || 0), 0);
    this.actualizarPaginacion(1);
  }

  actualizarPaginacion(pagina: number) {
    this.paginaActual = pagina;
    const inicio = (pagina - 1) * this.itemsPorPagina;
    this.transaccionesPaginadas = this.transacciones.slice(inicio, inicio + this.itemsPorPagina);
  }

  private esDeHoy(fechaRaw: any): boolean {
    if (!fechaRaw) return true;
    const fecha = new Date(fechaRaw);
    if (isNaN(fecha.getTime())) return true;
    const hoy = new Date();
    return (
      fecha.getFullYear() === hoy.getFullYear() &&
      fecha.getMonth() === hoy.getMonth() &&
      fecha.getDate() === hoy.getDate()
    );
  }

  private formatearHora(fechaRaw: any): string {
    if (!fechaRaw) return 'Hoy';
    const fecha = new Date(fechaRaw);
    if (isNaN(fecha.getTime())) return 'Hoy';
    return fecha.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  }

  private obtenerTimestamp(fechaRaw: any): number {
    if (!fechaRaw) return 0;
    const fecha = new Date(fechaRaw);
    return isNaN(fecha.getTime()) ? 0 : fecha.getTime();
  }
}
