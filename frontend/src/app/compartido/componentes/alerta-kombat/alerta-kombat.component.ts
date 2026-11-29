import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { AlertaKombatService } from '../../../services/alerta-kombat.service';

@Component({
  selector: 'app-alerta-kombat',
  standalone: true,
  imports: [CommonModule],
  template: `
    <ng-container *ngIf="activo">
      <img src="/vidrio-roto.png" alt="" class="kombat-vidrio-grietas" />
      <img src="/vidrio-roto.png" alt="" class="kombat-vidrio-brillo" />
      <img src="/puno-mma.png" alt="" class="kombat-puno" />
    </ng-container>
  `,
  styles: [`
    .kombat-vidrio-grietas {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      object-fit: cover;
      z-index: 99997;
      pointer-events: none;
      mix-blend-mode: multiply;
      filter: invert(1) grayscale(1) contrast(2) brightness(1.1);
      opacity: 0;
      animation: kombatVidrioGrietas 2s ease-out forwards;
    }

    .kombat-vidrio-brillo {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      object-fit: cover;
      z-index: 99998;
      pointer-events: none;
      mix-blend-mode: screen;
      filter: contrast(1.25);
      opacity: 0;
      animation: kombatVidrioBrillo 2s ease-out forwards;
    }

    .kombat-puno {
      position: fixed;
      left: 50%;
      top: 50%;
      z-index: 99999;
      pointer-events: none;
      width: min(540px, 78vw);
      height: auto;
      opacity: 0;
      filter: drop-shadow(0 24px 36px rgba(0, 0, 0, 0.55));
      transform: translate(-50%, -50%) scale(0.12) translateY(90px) rotate(-14deg);
      animation: kombatPuno 2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes kombatPuno {
      0% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.12) translateY(100px) rotate(-16deg);
      }
      10% {
        opacity: 1;
      }
      18% {
        opacity: 1;
        transform: translate(-50%, -50%) scale(1.22) rotate(2deg);
      }
      26% {
        opacity: 1;
        transform: translate(-50%, -50%) scale(1.12) translateY(-4px) rotate(-1deg);
      }
      42% {
        opacity: 1;
        transform: translate(-50%, -50%) scale(1.06) rotate(0deg);
      }
      62% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.72) translateY(70px) rotate(-8deg);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -50%) scale(0.72) translateY(70px);
      }
    }

    @keyframes kombatVidrioGrietas {
      0%, 15% {
        opacity: 0;
        transform: scale(0.92);
      }
      18% {
        opacity: 0.92;
        transform: scale(1.05) translate(-8px, 6px);
      }
      20% {
        opacity: 0.92;
        transform: scale(1.04) translate(8px, -6px);
      }
      22% {
        opacity: 0.9;
        transform: scale(1.03) translate(-5px, -4px);
      }
      25% {
        opacity: 0.88;
        transform: scale(1.02) translate(0, 0);
      }
      78% {
        opacity: 0.82;
        transform: scale(1.02) translate(0, 0);
      }
      100% {
        opacity: 0;
        transform: scale(1.03) translate(0, 0);
      }
    }

    @keyframes kombatVidrioBrillo {
      0%, 15% {
        opacity: 0;
        transform: scale(0.92);
      }
      18% {
        opacity: 0.75;
        transform: scale(1.05) translate(-6px, 8px);
      }
      20% {
        opacity: 0.75;
        transform: scale(1.04) translate(10px, -4px);
      }
      22% {
        opacity: 0.7;
        transform: scale(1.03) translate(-3px, -2px);
      }
      25% {
        opacity: 0.65;
        transform: scale(1.02) translate(2px, 2px);
      }
      78% {
        opacity: 0.6;
        transform: scale(1.02) translate(2px, 2px);
      }
      100% {
        opacity: 0;
        transform: scale(1.03) translate(2px, 2px);
      }
    }
  `]
})
export class AlertaKombatComponent implements OnInit, OnDestroy {
  private alertaService = inject(AlertaKombatService);
  private sub?: Subscription;
  private timer?: ReturnType<typeof setTimeout>;
  activo = false;

  ngOnInit() {
    ['/puno-mma.png', '/vidrio-roto.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    this.sub = this.alertaService.disparo$.subscribe(() => {
      this.activo = false;
      if (this.timer) clearTimeout(this.timer);

      setTimeout(() => {
        this.activo = true;
        this.timer = setTimeout(() => {
          this.activo = false;
        }, 2050);
      }, 15);
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    if (this.timer) clearTimeout(this.timer);
  }
}
