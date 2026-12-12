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
  @ViewChild('audioVoz') audioVoz?: ElementRef<HTMLAudioElement>;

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
  mostrarTituloComercial = false;
  estiloMoe: Record<string, string> = {};

  private timers: ReturnType<typeof setTimeout>[] = [];
  private audioCtx: AudioContext | null = null;
  private desbloquearAudioBound = () => this.desbloquearAudio();

  constructor(
    private readonly authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    ['/moe-guardia.png', '/moe-golpe-1.png', '/moe-golpe-2.png', '/vidrio-roto.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.desbloquearAudioBound, { once: true });
      window.addEventListener('keydown', this.desbloquearAudioBound, { once: true });
    }
  }

  ngAfterViewInit(): void {
    this.posicionarEnPoster(true);
    this.iniciarAudioContext();
    this.programarAnimacion();
  }

  private iniciarAudioContext(): void {
    if (typeof window === 'undefined' || this.audioCtx) {
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
    }
  }

  private desbloquearAudio(): void {
    this.iniciarAudioContext();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
  }

  private reproducirGolpe(intensidad: 1 | 2 | 3 | 4): void {
    this.iniciarAudioContext();
    const ctx = this.audioCtx;
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const ahora = ctx.currentTime;
    const volumenBase = 0.42 + intensidad * 0.12;

    const osc = ctx.createOscillator();
    const gainGolpe = ctx.createGain();
    osc.type = intensidad === 4 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(145 + intensidad * 12, ahora);
    osc.frequency.exponentialRampToValueAtTime(34, ahora + (intensidad === 4 ? 0.22 : 0.13));

    gainGolpe.gain.setValueAtTime(volumenBase, ahora);
    gainGolpe.gain.exponentialRampToValueAtTime(0.001, ahora + (intensidad === 4 ? 0.26 : 0.15));

    osc.connect(gainGolpe);
    gainGolpe.connect(ctx.destination);
    osc.start(ahora);
    osc.stop(ahora + (intensidad === 4 ? 0.27 : 0.16));

    const duracionRuido = intensidad === 4 ? 0.42 : 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duracionRuido);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const decaimiento = Math.pow(1 - i / bufferSize, intensidad === 4 ? 1.4 : 2.5);
      data[i] = (Math.random() * 2 - 1) * decaimiento;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filtro = ctx.createBiquadFilter();
    filtro.type = intensidad === 4 ? 'highpass' : 'bandpass';
    filtro.frequency.setValueAtTime(intensidad === 4 ? 1800 : 950 + intensidad * 300, ahora);
    filtro.Q.setValueAtTime(intensidad === 4 ? 0.8 : 1.5, ahora);

    const gainRuido = ctx.createGain();
    gainRuido.gain.setValueAtTime(volumenBase * (intensidad === 4 ? 0.85 : 0.55), ahora);
    gainRuido.gain.exponentialRampToValueAtTime(0.001, ahora + duracionRuido);

    noise.connect(filtro);
    filtro.connect(gainRuido);
    gainRuido.connect(ctx.destination);
    noise.start(ahora);
    noise.stop(ahora + duracionRuido);
  }

  private reproducirVozComercial(): void {
    const audio = this.audioVoz?.nativeElement;
    if (!audio) {
      return;
    }
    audio.volume = 0.95;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  }

  private programarAnimacion(): void {
    this.programar(40, () => this.posicionarEnCentro());

    this.programar(360, () => {
      this.faseIntro = 'golpeando';
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-1';
      this.etapaGrieta = 1;
      this.impactoActual = 1;
      this.reproducirGolpe(1);
    });
    this.programar(540, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });

    this.programar(670, () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-2';
      this.etapaGrieta = 2;
      this.impactoActual = 2;
      this.reproducirGolpe(2);
    });
    this.programar(850, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'guardia-prep';
    });

    this.programar(980, () => {
      this.frameActual = 'golpe1';
      this.poseGolpe = 'golpe-3';
      this.etapaGrieta = 3;
      this.impactoActual = 3;
      this.reproducirGolpe(3);
    });
    this.programar(1170, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'impulso-final';
    });

    this.programar(1330, () => {
      this.frameActual = 'golpe2';
      this.poseGolpe = 'golpe-4';
      this.etapaGrieta = 4;
      this.impactoActual = 4;
      this.reproducirGolpe(4);
    });

    this.programar(1760, () => {
      this.frameActual = 'guardia';
      this.poseGolpe = 'reposo';
      this.faseIntro = 'retrocediendo';
      this.mostrarTituloComercial = true;
      this.posicionarEnPoster(false);
      this.reproducirVozComercial();
    });

    this.programar(2360, () => {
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
      const ancho = rect.width * 0.96;
      const alto = rect.height * 0.87;
      this.estiloMoe = {
        left: `${rect.left + rect.width * 0.02}px`,
        top: `${rect.top + rect.height * 0.13}px`,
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
    this.audioVoz?.nativeElement.pause();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.desbloquearAudioBound);
      window.removeEventListener('keydown', this.desbloquearAudioBound);
    }
  }

  async iniciarSesion(): Promise<void> {
    const correo = this.usuario.trim();
    const regexCorreoCom = /^[^\s@]+@[^\s@]+\.com$/i;

    if (!correo || !this.contrasena) {
      this.mensajeError = 'Por favor, completa ambos campos.';
      return;
    }

    if (!regexCorreoCom.test(correo)) {
      this.mensajeError = 'Ingresa un correo válido con "@" y ".com".';
      return;
    }

    this.cargando = true;
    this.mensajeError = '';

    const response = await this.authService.login(correo, this.contrasena);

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
