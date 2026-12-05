import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-boton-backup',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './boton-backup.component.html',
  styleUrls: ['./boton-backup.component.css']
})
export class BotonBackupComponent {
  @Input() texto = 'Descargar Backup Global';
  @Input() cargando = false;
  @Output() clickBackup = new EventEmitter<void>();

  ejecutarClick() {
    if (!this.cargando) {
      this.clickBackup.emit();
    }
  }
}
