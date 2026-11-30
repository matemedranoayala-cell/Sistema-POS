import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AlertaKombatService {
  private disparoSubject = new Subject<void>();
  disparo$ = this.disparoSubject.asObservable();

  mostrarInscrito() {
    this.disparoSubject.next();
  }
}
