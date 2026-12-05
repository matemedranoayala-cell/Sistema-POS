import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class BackupService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private apiUrl = 'http://127.0.0.1:8000/api/backup/';

  descargarBackupGlobal() {
    const sesion = this.auth.obtenerSesion();
    const usuario = encodeURIComponent(sesion.username || 'admin');
    return this.http.get(`${this.apiUrl}?usuario=${usuario}`, {
      responseType: 'blob'
    });
  }
}
