import { Component, OnInit, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { PaginacionComponent } from '../../../../compartido/componentes/paginacion/paginacion.component';
import { AuthService } from '../../../../services/auth.service';
import Swal from 'sweetalert2';

interface ResolucionDano {
  equipoRevisado: boolean;
  descRevision: string;
  aplicarFirma: boolean;
  nombreFirma: string;
  descFirma: string;
  yaDescontado: boolean;
  fechaResolucion: string;
}

@Component({
  selector: 'app-logs-paginados',
  standalone: true,
  imports: [CommonModule, PaginacionComponent],
  templateUrl: './logs-paginados.component.html',
  styleUrls: ['./logs-paginados.component.css']
})
export class LogsPaginadosComponent implements OnInit {
  @Output() reporteResuelto = new EventEmitter<void>();

  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private readonly storageKey = 'kombat_resoluciones_dano';

  filtroActivo = 'todos';
  paginaActual = 1;
  itemsPorPagina = 3;

  logsBase: any[] = [];
  logsFiltrados: any[] = [];
  logsPaginados: any[] = [];

  ngOnInit() {
    this.cargarLogs();
  }

  cargarLogs() {
    const mapaResoluciones = this.obtenerMapaResoluciones();
    this.http.get<any[]>('http://127.0.0.1:8000/api/bitacora/').subscribe({
      next: (data) => {
        this.logsBase = (data || []).map(log => {
          const clave = this.obtenerClaveLog(log);
          return {
            ...log,
            rolSesion: this.detectarRolSesion(log),
            resolucion: mapaResoluciones[clave] || null
          };
        });
        this.aplicarFiltro(this.filtroActivo);
      },
      error: (err) => console.error('Error al cargar bitácora:', err)
    });
  }

  detectarRolSesion(log: any): 'COACH' | 'RECEPCION' | 'ADMIN' {
    const rolExplicito = (log.rol || log.rol_usuario || '').toUpperCase();
    if (rolExplicito === 'COACH' || rolExplicito === 'ENTRENADOR') return 'COACH';
    if (rolExplicito === 'RECEPCION' || rolExplicito === 'CAJA') return 'RECEPCION';
    if (rolExplicito === 'ADMIN' || rolExplicito === 'SUPERADMIN') return 'ADMIN';

    const operacion = (log.operacion || '').toLowerCase();
    if (operacion.includes('(admin)') || operacion.includes('(superadmin)')) {
      return 'ADMIN';
    }
    if (operacion.includes('firma de clase') || operacion.includes('asistencia')) {
      return 'COACH';
    }

    const usuario = (log.usuario || '').toLowerCase();
    if (usuario.includes('admin') || usuario.includes('encargado')) {
      return 'ADMIN';
    }
    if (usuario.includes('recepcion') || usuario.includes('caja')) {
      return 'RECEPCION';
    }
    if (usuario.includes('coach') || usuario.includes('@')) {
      return 'COACH';
    }

    return 'ADMIN';
  }

  esReporteDano(log: any): boolean {
    const operacion = (log.operacion || '').toLowerCase();
    const modulo = (log.modulo || '').toLowerCase();
    if (operacion.includes('resolucion') || operacion.includes('resolución')) {
      return false;
    }
    return (
      operacion.includes('dano') ||
      operacion.includes('daño') ||
      modulo.includes('mantenimiento')
    );
  }

  aplicarFiltro(tipo: string) {
    this.filtroActivo = tipo;
    this.paginaActual = 1;

    if (tipo === 'todos') {
      this.logsFiltrados = [...this.logsBase];
    } else if (tipo === 'recepcion') {
      this.logsFiltrados = this.logsBase.filter(log => log.rolSesion === 'RECEPCION');
    } else if (tipo === 'coaches') {
      this.logsFiltrados = this.logsBase.filter(log => log.rolSesion === 'COACH');
    }

    this.actualizarPaginacion(1);
  }

  actualizarPaginacion(pagina: number) {
    this.paginaActual = pagina;
    const inicio = (pagina - 1) * this.itemsPorPagina;
    this.logsPaginados = this.logsFiltrados.slice(inicio, inicio + this.itemsPorPagina);
  }

  revisarDetalle(log: any) {
    if (!this.esReporteDano(log)) {
      Swal.fire({
        title: 'Detalle del Movimiento',
        html: `
          <div style="text-align: left; padding: 10px; font-family: Inter, sans-serif;">
            <p style="margin-bottom: 8px;"><strong>Usuario (Sesión):</strong> ${this.escaparHtml(log.usuario)}</p>
            <p style="margin-bottom: 8px;"><strong>Rol de Sesión:</strong> <span style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 700;">${this.escaparHtml(log.rolSesion)}</span></p>
            <p style="margin-bottom: 8px;"><strong>Operación:</strong> <span style="color: #2563eb; font-weight: bold;">${this.escaparHtml(log.operacion)}</span></p>
            <p style="margin-bottom: 8px;"><strong>Módulo:</strong> ${this.escaparHtml(log.modulo)}</p>
            <hr style="margin: 15px 0; border: 1px solid #e5e7eb;">
            <p style="margin-bottom: 4px;"><strong>Descripción Detallada:</strong></p>
            <p style="color: #4b5563; font-size: 0.95rem; background: #f9fafb; padding: 10px; border-radius: 6px;">
              ${this.escaparHtml(log.detalle || 'Registro de actividad procesado en el sistema.')}
            </p>
          </div>
        `,
        icon: 'info',
        confirmButtonText: 'Cerrar',
        confirmButtonColor: '#3b82f6'
      });
      return;
    }

    const res: ResolucionDano | null = log.resolucion || null;
    const usuarioActual = this.auth.obtenerSesion()?.username || 'admin';
    const firmaInicial = res?.nombreFirma || usuarioActual;
    const chkRevAttr = res?.equipoRevisado ? 'checked' : '';
    const chkFirmaAttr = res?.aplicarFirma ? 'checked' : '';
    const displayRev = res?.equipoRevisado ? 'block' : 'none';
    const displayFirma = res?.aplicarFirma ? 'block' : 'none';

    Swal.fire({
      title: 'Detalle del Reporte de Daño',
      width: '560px',
      html: `
        <div style="text-align: left; padding: 6px 4px; font-family: Inter, sans-serif;">
          <p style="margin-bottom: 6px;"><strong>Usuario (Sesión):</strong> ${this.escaparHtml(log.usuario)}</p>
          <p style="margin-bottom: 6px;"><strong>Rol de Sesión:</strong> <span style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: 700;">${this.escaparHtml(log.rolSesion)}</span></p>
          <p style="margin-bottom: 6px;"><strong>Operación:</strong> <span style="color: #2563eb; font-weight: bold;">${this.escaparHtml(log.operacion)}</span></p>
          <p style="margin-bottom: 8px;"><strong>Módulo:</strong> ${this.escaparHtml(log.modulo)}</p>
          <p style="margin-bottom: 4px;"><strong>Descripción del Daño:</strong></p>
          <p style="color: #4b5563; font-size: 0.92rem; background: #f9fafb; padding: 10px; border-radius: 6px; margin-bottom: 14px;">
            ${this.escaparHtml(log.detalle || 'Sin descripción registrada.')}
          </p>

          <hr style="margin: 12px 0; border: 1px solid #e5e7eb;">

          <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 12px; background: #f8fafc;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer;">
              <input id="chk-revisado" type="checkbox" ${chkRevAttr} style="margin-top: 3px; width: 17px; height: 17px; cursor: pointer; accent-color: #16a34a;">
              <div>
                <div style="font-weight: 700; color: #0f172a; font-size: 0.95rem;">Equipo Revisado (Descontar de Pendientes)</div>
                <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">
                  Marca el reporte como atendido y lo descuenta del apartado de Daños por Firmar y del Reporte de Daños.
                </div>
              </div>
            </label>

            <div id="box-revisado" style="display: ${displayRev}; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #cbd5e1;">
              <label style="display: block; font-size: 0.8rem; font-weight: 600; color: #334155; margin-bottom: 4px;">Descripción de la revisión</label>
              <textarea id="desc-revisado" rows="2" placeholder="Ej: Saco de boxeo reparado y vuelto a colgar"
                style="width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.88rem; resize: vertical;">${this.escaparHtml(res?.descRevision || '')}</textarea>
            </div>
          </div>

          <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; background: #f8fafc;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer;">
              <input id="chk-firma" type="checkbox" ${chkFirmaAttr} style="margin-top: 3px; width: 17px; height: 17px; cursor: pointer; accent-color: #2563eb;">
              <div>
                <div style="font-weight: 700; color: #0f172a; font-size: 0.95rem;">Firma Digital</div>
                <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">
                  Valida y aprueba digitalmente el reporte de daño dejando constancia administrativa.
                </div>
              </div>
            </label>

            <div id="box-firma" style="display: ${displayFirma}; margin-top: 10px; padding-top: 10px; border-top: 1px dashed #cbd5e1;">
              <label style="display: block; font-size: 0.8rem; font-weight: 600; color: #334155; margin-bottom: 4px;">Nombre o Código de Firma Digital</label>
              <input id="nombre-firma" type="text" value="${this.escaparHtml(firmaInicial)}" placeholder="Ej: Admin General / Firma #01"
                style="width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.88rem; margin-bottom: 8px;">
              <label style="display: block; font-size: 0.8rem; font-weight: 600; color: #334155; margin-bottom: 4px;">Descripción de la firma</label>
              <textarea id="desc-firma" rows="2" placeholder="Ej: Aprobado en revisión de mantenimiento"
                style="width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.88rem; resize: vertical;">${this.escaparHtml(res?.descFirma || '')}</textarea>
            </div>
          </div>
        </div>
      `,
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: 'Guardar Validación',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      didOpen: () => {
        const chkRev = document.getElementById('chk-revisado') as HTMLInputElement | null;
        const boxRev = document.getElementById('box-revisado') as HTMLElement | null;
        const chkFirma = document.getElementById('chk-firma') as HTMLInputElement | null;
        const boxFirma = document.getElementById('box-firma') as HTMLElement | null;

        chkRev?.addEventListener('change', () => {
          if (boxRev) boxRev.style.display = chkRev.checked ? 'block' : 'none';
        });
        chkFirma?.addEventListener('change', () => {
          if (boxFirma) boxFirma.style.display = chkFirma.checked ? 'block' : 'none';
        });
      },
      preConfirm: () => {
        const chkRev = document.getElementById('chk-revisado') as HTMLInputElement | null;
        const descRev = (document.getElementById('desc-revisado') as HTMLTextAreaElement | null)?.value.trim() || '';
        const chkFirma = document.getElementById('chk-firma') as HTMLInputElement | null;
        const nombreFirma = (document.getElementById('nombre-firma') as HTMLInputElement | null)?.value.trim() || '';
        const descFirma = (document.getElementById('desc-firma') as HTMLTextAreaElement | null)?.value.trim() || '';

        const equipoRevisado = Boolean(chkRev?.checked);
        const aplicarFirma = Boolean(chkFirma?.checked);

        if (!equipoRevisado && !aplicarFirma) {
          Swal.showValidationMessage('Marca al menos un check (Equipo Revisado o Firma Digital).');
          return false;
        }

        if (equipoRevisado && !descRev) {
          Swal.showValidationMessage('Agrega una descripción para el check de revisión.');
          return false;
        }

        if (aplicarFirma && (!nombreFirma || !descFirma)) {
          Swal.showValidationMessage('Completa la firma digital y su descripción.');
          return false;
        }

        return {
          equipoRevisado,
          descRevision: descRev,
          aplicarFirma,
          nombreFirma,
          descFirma,
          yaDescontado: Boolean(res?.yaDescontado),
          fechaResolucion: new Date().toISOString()
        } as ResolucionDano;
      }
    }).then((result) => {
      if (result.isConfirmed && result.value) {
        this.guardarResolucionReporte(log, result.value);
      }
    });
  }

  private guardarResolucionReporte(log: any, resolucion: ResolucionDano) {
    const debeDescontar = resolucion.equipoRevisado && !resolucion.yaDescontado;
    const usuarioAdmin = this.auth.obtenerSesion()?.username || 'admin';

    const payload = {
      detalle_original: log.detalle || '',
      usuario: usuarioAdmin,
      usuario_origen: log.usuario || '',
      descontar: debeDescontar,
      desc_revision: resolucion.descRevision,
      aplicar_firma: resolucion.aplicarFirma,
      nombre_firma: resolucion.nombreFirma,
      desc_firma: resolucion.descFirma
    };

    this.http.post<any>('http://127.0.0.1:8000/api/reportes-equipo/resolver/', payload).subscribe({
      next: (resp) => {
        const clave = this.obtenerClaveLog(log);
        const mapa = this.obtenerMapaResoluciones();
        const resolucionFinal: ResolucionDano = {
          ...resolucion,
          yaDescontado: resolucion.yaDescontado || Boolean(resp?.descontado)
        };
        mapa[clave] = resolucionFinal;
        localStorage.setItem(this.storageKey, JSON.stringify(mapa));
        log.resolucion = resolucionFinal;

        this.reporteResuelto.emit();
        this.cargarLogs();

        const mensaje = resp?.descontado
          ? `Equipo descontado. Pendientes actuales: ${resp.pendientes}.`
          : 'La validación quedó registrada en la bitácora.';

        Swal.fire({
          title: 'Validación Registrada',
          text: mensaje,
          icon: 'success',
          confirmButtonColor: '#2563eb'
        });
      },
      error: () => {
        Swal.fire({
          title: 'Error',
          text: 'No se pudo descontar ni registrar la validación en el servidor.',
          icon: 'error',
          confirmButtonColor: '#2563eb'
        });
      }
    });
  }

  private obtenerClaveLog(log: any): string {
    return String(log.id || `${log.fecha_hora}_${log.usuario}_${log.operacion}`);
  }

  private obtenerMapaResoluciones(): Record<string, ResolucionDano> {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private escaparHtml(valor: any): string {
    return String(valor ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
