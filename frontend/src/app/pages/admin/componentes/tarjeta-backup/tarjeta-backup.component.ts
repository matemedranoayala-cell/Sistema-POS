import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastrService } from 'ngx-toastr';
import { BackupService } from '../../../../services/backup.service';
import { BotonBackupComponent } from '../boton-backup/boton-backup.component';

@Component({
  selector: 'app-tarjeta-backup',
  standalone: true,
  imports: [CommonModule, BotonBackupComponent],
  templateUrl: './tarjeta-backup.component.html',
  styleUrls: ['./tarjeta-backup.component.css']
})
export class TarjetaBackupComponent {
  private backupService = inject(BackupService);
  private toastr = inject(ToastrService);

  generandoBackup = false;
  ultimoRespaldo = '';

  descargarBackup() {
    this.generandoBackup = true;
    this.backupService.descargarBackupGlobal().subscribe({
      next: (blob) => {
        const ahora = new Date();
        const fecha = ahora.toISOString().slice(0, 10);
        const url = window.URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `backup_kombat_${fecha}.json`;
        enlace.click();
        window.URL.revokeObjectURL(url);

        this.ultimoRespaldo = ahora.toLocaleString('es-BO');
        this.toastr.success('Backup global guardado y descargado correctamente.', 'Respaldo Listo');
        this.generandoBackup = false;
      },
      error: () => {
        this.toastr.error('No se pudo generar el backup global.', 'Error');
        this.generandoBackup = false;
      }
    });
  }
}
