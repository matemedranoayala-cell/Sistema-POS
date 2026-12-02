import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { EntradaTextoComponent } from '../../compartido/componentes/entrada-texto/entrada-texto.component';
import { BotonPrimarioComponent } from '../../compartido/componentes/boton-primario/boton-primario.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule, EntradaTextoComponent, BotonPrimarioComponent],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.css']
})
export class LoginPageComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('seccionImagen') seccionImagen?: ElementRef<HTMLDivElement>;
  @ViewChild('audioIntro') audioIntro?: ElementRef<HTMLAudioElement>;

  usuario = '';
  contrasena = '';
  cargando = false;
  mensajeError = '';

  private readonly whatsappAdministrador = '59175282454';
  readonly rolesDisponibles = [
    'Administrador',
    'Recepción / Caja',
    'Coach / Entrenador',
    'Encargado de Tienda'
  ];
  mostrarRecuperacion = false;
  usuarioRecuperacion = '';
  rolRecuperacion = '';
  errorRecuperacion = '';

  introActiva = true;
  faseIntro: 'saliendo' | 'golpeando' | 'retrocediendo' | 'terminada' = 'saliendo';
  frameActual: 'guardia' | 'golpe1' | 'golpe2' = 'guardia';
  poseGolpe = 'reposo';
  etapaGrieta = 0;
  impactoActual = 0;
  estiloMoe: Record<string, string> = {};

  private timers: ReturnType<typeof setTimeout>[] = [];
  private animacionIniciada = false;

  constructor(
    private readonly authService: AuthService,
    private router: Router
  ) {}

  abrirRecuperacion(): void {
    this.usuarioRecuperacion = this.usuario.trim();
    this.rolRecuperacion = '';
    this.errorRecuperacion = '';
    this.mostrarRecuperacion = true;
  }

  @HostListener('document:keydown.escape')
  cerrarRecuperacion(): void {
    this.mostrarRecuperacion = false;
  }

  enviarRecuperacionWhatsApp(): void {
    const usuario = this.usuarioRecuperacion.trim();
    if (!usuario || !this.rolRecuperacion) {
      this.errorRecuperacion = 'Escribe tu usuario y selecciona tu rol.';
      return;
    }

    const mensaje =
      `Hola, soy *${usuario}* (${this.rolRecuperacion}). ` +
      'Olvidé mi contraseña de Kombat Manager. ¿Me ayudas a restablecerla, por favor?';
    const url = `https://wa.me/${this.whatsappAdministrador}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
    this.cerrarRecuperacion();
  }

  ngOnInit(): void {
    ['/moe-guardia.png', '/moe-golpe-1.png', '/moe-golpe-2.png', '/vidrio-roto.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  ngAfterViewInit(): void {
    this.posicionarEnPoster(true);
    this.iniciarAnimacionSincronizada();
  }

  iniciarAnimacionSincronizada(): void {
    if (this.animacionIniciada) {
      return;
    }

    const audio = this.audioIntro?.nativeElement;
    if (!audio || audio.readyState < 2) {
      return;
    }

    this.animacionIniciada = true;
    audio.volume = 0.75;
    audio.currentTime = 0;
    void audio.play()
      .then(() => this.programarInicioAnimacion(audio, 710))
      .catch(() => this.programarAnimacion(audio));
  }

  private programarInicioAnimacion(audio: HTMLAudioElement, esperaMs: number): void {
    this.timers.push(setTimeout(() => this.programarAnimacion(audio), esperaMs));
  }

  private programarAnimacion(audio: HTMLAudioElement): void {
    this.posicionarEnPoster(true);

    const duracionReferencia = 3120;
    const duracionAudio = Number.isFinite(audio.duration)
      ? audio.duration * 1000
      : duracionReferencia;
    const escala = duracionAudio / duracionReferencia;
    const tiempo = (ms: number): number => Math.round(ms * escala);

    this.programar(tiempo(60), () => this.posicionarEnCentro());

    this.programar(tiempo(480), () => {
      this.faseIntro = 'golpeando';
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-1';
      this.etapaGrieta = 1;
      this.impactoActual = 1;
    });
    this.programar(tiempo(740), () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });
    this.programar(tiempo(920), () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-2';
      this.etapaGrieta = 2;
      this.impactoActual = 2;
    });
    this.programar(tiempo(1180), () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });
    this.programar(tiempo(1360), () => {
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-3';
      this.etapaGrieta = 3;
      this.impactoActual = 3;
    });
    this.programar(tiempo(1640), () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'impulso-final';
    });
    this.programar(tiempo(1860), () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-4';
      this.etapaGrieta = 4;
      this.impactoActual = 4;
    });
    this.programar(tiempo(2380), () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'reposo';
      this.faseIntro = 'retrocediendo';
      this.posicionarEnPoster(false);
    });
    this.programar(tiempo(3120), () => {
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
      this.estiloMoe = {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        opacity: '1',
        transition: sinTransicion ? 'none' : ''
      };
      return;
    }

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
    this.timers.forEach((timer) => clearTimeout(timer));
    this.audioIntro?.nativeElement.pause();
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
