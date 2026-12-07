import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  chevronForward,
  cubeOutline,
  documentTextOutline,
  heartOutline,
  logOutOutline,
  megaphoneOutline,
  personCircleOutline,
  pencilOutline,
  receiptOutline,
  shieldCheckmarkOutline,
  storefrontOutline,
  trashOutline,
} from 'ionicons/icons';

import { AuthService } from '../../core/auth/auth.service';
import { LegalService } from '../../core/legal/legal.service';
import { MiEmprendimientoService } from '../../core/services/mi-emprendimiento.service';
import { EditarPerfilModal } from './editar-perfil.modal';

const SOPORTE_CORREO = 'soporte@plataformamapeo.ec';

@Component({
  selector: 'app-perfil',
  templateUrl: 'perfil.page.html',
  imports: [RouterLink, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar],
})
export class PerfilPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly legal = inject(LegalService);
  private readonly miEmprendimiento = inject(MiEmprendimientoService);
  private readonly modalCtrl = inject(ModalController);
  private readonly toast = inject(ToastController);

  protected readonly confirmarEliminar = signal(false);

  protected readonly rolTexto = computed(() => {
    const rol = this.auth.currentUser()?.rol ?? '';
    if (rol === 'consumidor') return 'Consumidor';
    if (rol === 'emprendedor') return 'Emprendedor';
    return rol ? rol.charAt(0).toUpperCase() + rol.slice(1) : '';
  });
  protected readonly esConsumidor = computed(() => this.auth.currentUser()?.rol === 'consumidor');
  protected readonly esEmprendedor = computed(() => this.auth.currentUser()?.rol === 'emprendedor');

  protected readonly accesosCuenta: { icono: string; titulo: string; ruta: string }[] = [
    { icono: 'bag-handle-outline', titulo: 'Mis pedidos', ruta: '/perfil/pedidos' },
    { icono: 'heart-outline', titulo: 'Favoritos', ruta: '/perfil/favoritos' },
    { icono: 'megaphone-outline', titulo: 'Mis reportes', ruta: '/perfil/reportes' },
  ];

  protected readonly mailtoEliminar = computed(() => {
    const u = this.auth.currentUser();
    const cuerpo = `Hola, quiero eliminar mi cuenta y mis datos personales.\n\nTeléfono: ${u?.telefono ?? ''}\nNombre: ${u ? `${u.nombres} ${u.apellidos}` : ''}`;
    return `mailto:${SOPORTE_CORREO}?subject=${encodeURIComponent('Solicitud de eliminación de cuenta')}&body=${encodeURIComponent(cuerpo)}`;
  });

  constructor() {
    addIcons({
      bagHandleOutline,
      chevronForward,
      cubeOutline,
      documentTextOutline,
      heartOutline,
      logOutOutline,
      megaphoneOutline,
      personCircleOutline,
      pencilOutline,
      receiptOutline,
      shieldCheckmarkOutline,
      storefrontOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    this.legal.load();
    if (this.auth.isAuthenticated() && !this.auth.currentUser()) {
      this.auth.loadProfile().subscribe({ error: () => undefined });
    }
  }

  protected async editarPerfil(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: EditarPerfilModal,
      cssClass: 'app-sheet',
      breakpoints: [0, 0.9],
      initialBreakpoint: 0.9,
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'guardado') {
      const t = await this.toast.create({ message: 'Perfil actualizado', duration: 2000, position: 'top' });
      await t.present();
    }
  }

  protected cerrarSesion(): void {
    this.miEmprendimiento.clear();
    this.auth.logout();
  }

  protected tipoIcono(tipo: string): string {
    return tipo.toLowerCase().includes('priv') ? 'shield-checkmark-outline' : 'document-text-outline';
  }
}

