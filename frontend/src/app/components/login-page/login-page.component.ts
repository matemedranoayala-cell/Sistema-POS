import { Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { EntradaTextoComponent } from '../../compartido/componentes/entrada-texto/entrada-texto.component';
import { BotonPrimarioComponent } from '../../compartido/componentes/boton-primario/boton-primario.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, EntradaTextoComponent, BotonPrimarioComponent],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.css']
})
export class LoginPageComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('seccionImagen') seccionImagen?: ElementRef<HTMLDivElement>;

  usuario = '';
  contrasena = '';
  cargando = false;
  mensajeError = '';

  introActiva = true;
  faseIntro: 'saliendo' | 'golpeando' | 'retrocediendo' | 'terminada' = 'saliendo';
  frameActual: 'guardia' | 'golpe1' | 'golpe2' = 'guardia';
  poseGolpe = 'reposo';
  etapaGrieta = 0;
  impactoActual = 0;
  estiloMoe: Record<string, string> = {};

  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private readonly authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    ['/moe-guardia.png', '/moe-golpe-1.png', '/moe-golpe-2.png', '/vidrio-roto.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  ngAfterViewInit(): void {
    // 1. Posición inicial: Moe nace exactamente en su sitio dentro de moess.jpg
    this.posicionarEnPoster(true);

    // 2. Sale desde el lado derecho hacia el centro de la pantalla negra
    this.programar(60, () => {
      this.posicionarEnCentro();
    });

    // 3. Golpe 1 (derecha -> grieta inicial izquierda)
    this.programar(480, () => {
      this.faseIntro = 'golpeando';
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-1';
      this.etapaGrieta = 1;
      this.impactoActual = 1;
    });
    this.programar(740, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });

    // 4. Golpe 2 (izquierda -> grieta se expande a la derecha)
    this.programar(920, () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-2';
      this.etapaGrieta = 2;
      this.impactoActual = 2;
    });
    this.programar(1180, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });

    // 5. Golpe 3 (derecha fuerte -> grieta profunda por toda la pantalla)
    this.programar(1360, () => {
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-3';
      this.etapaGrieta = 3;
      this.impactoActual = 3;
    });
    this.programar(1640, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'impulso-final';
    });

    // 6. Golpe 4 (remate final -> rompe completamente la pantalla con vidrio-roto.png)
    this.programar(1860, () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-4';
      this.etapaGrieta = 4;
      this.impactoActual = 4;
    });

    // 7. Retrocede en guardia de vuelta a su lugar exacto dentro de moess.jpg
    this.programar(2380, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'reposo';
      this.faseIntro = 'retrocediendo';
      this.posicionarEnPoster(false);
    });

    // 8. Termina la intro y deja el login limpio
    this.programar(3120, () => {
      this.faseIntro = 'terminada';
      this.introActiva = false;
    });
  }

  private programar(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, ms));
  }

  private posicionarEnPoster(sinTransicion: boolean): void {
    const rect = this.seccionImagen?.nativeElement.getBoundingClientRect();

    if (rect && rect.width > 0 && rect.height > 0) {
      const ancho = rect.width * 0.92;
      const alto = rect.height * 0.66;
      this.estiloMoe = {
        left: `${rect.left + rect.width * 0.04}px`,
        top: `${rect.top + rect.height * 0.36}px`,
        width: `${ancho}px`,
        height: `${alto}px`,
        opacity: '1',
        transition: sinTransicion ? 'none' : ''
      };
    } else {
      const anchoVentana = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const altoVentana = typeof window !== 'undefined' ? window.innerHeight : 720;
      this.estiloMoe = {
        left: `${anchoVentana * 0.65}px`,
        top: `${altoVentana * 0.25}px`,
        width: '280px',
        height: '380px',
        opacity: sinTransicion ? '1' : '0',
        transition: sinTransicion ? 'none' : ''
      };
    }
  }

  private posicionarEnCentro(): void {
    const anchoVentana = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const altoVentana = typeof window !== 'undefined' ? window.innerHeight : 720;

    const anchoCentro = Math.min(520, anchoVentana * 0.78);
    const altoCentro = Math.min(660, altoVentana * 0.86);

    this.estiloMoe = {
      left: `${(anchoVentana - anchoCentro) / 2}px`,
      top: `${(altoVentana - altoCentro) / 2 + 16}px`,
      width: `${anchoCentro}px`,
      height: `${altoCentro}px`,
      opacity: '1'
    };
  }

  ngOnDestroy(): void {
    this.timers.forEach((t) => clearTimeout(t));
  }

  async iniciarSesion(): Promise<void> {
    if (!this.usuario || !this.contrasena) {
      this.mensajeError = 'Por favor, completa ambos campos.';
      return;
    }

    this.cargando = true;
    this.mensajeError = '';

    const response = await this.authService.login(this.usuario, this.contrasena);

    if (response.success) {
      const rol = response.rol?.trim().toLowerCase();
      const rutasPorRol: Record<string, string> = {
        superadmin: '/superadmin',
        admin: '/admin',
        administrador: '/admin',
        encargado_general: '/admin',
        recepcion: '/recepcion',
        recepcionista: '/recepcion',
        caja: '/recepcion',
        coach: '/coach',
        entrenador: '/coach',
        tienda: '/tienda',
        encargado_tienda: '/tienda'
      };
      const ruta = rol ? rutasPorRol[rol] : undefined;

      if (ruta) {
        await this.router.navigate([ruta]);
      } else {
        this.mensajeError = 'Rol no reconocido. Contacta al administrador.';
        this.cargando = false;
      }
    } else {
      this.mensajeError = 'Credenciales incorrectas. Intenta nuevamente.';
      this.cargando = false;
    }
  }
}
