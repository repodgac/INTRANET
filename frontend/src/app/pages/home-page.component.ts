import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { DownloadItem } from '../core/models';
import { AnalyticsService } from '../core/services/analytics.service';

const downloadedDocsKey = 'dgac_downloaded_docs';

interface FeaturedLink {
  id: string | number;
  title: string;
  url: string;
  description: string;
  previewLabel: string;
  previewTone: string;
  imagePath?: string;
}

interface PendingPdfItem {
  id: string;
  title: string;
  description: string;
  area: string;
  filePath: string;
  publishedAt?: string;
}

interface PublicLinkResponse {
  id: number;
  title: string;
  description: string | null;
  url: string;
}

interface BulletinItem {
  title: string;
  description: string;
  imagePath: string;
  imageAlt: string;
  publishedAt: string;
  publishedLabel: string;
  isNew: boolean;
}

const bulletins: BulletinItem[] = [
  {
    title: 'Radar cibernético · Boletín No. 22',
    description: 'Conoce por dónde puede entrar el malware y cómo proteger tu equipo.',
    imagePath: 'branding/boletin-cultura-ciberseguridad.png',
    imageAlt: 'Radar cibernético, boletín número 22 sobre las vías de entrada del malware y cómo prevenirlo',
    publishedAt: '2026-12-08',
    publishedLabel: 'Publicado el 8 de diciembre de 2026',
    isNew: true
  },
  {
    title: 'Radar cibernético',
    description: 'Protege tu información confidencial en Internet.',
    imagePath: 'branding/radar-cibernetico-boletin-19.png',
    imageAlt: 'Radar cibernético, boletín número 19 sobre protección de información confidencial',
    publishedAt: '2026-11-17',
    publishedLabel: 'Publicado el 17 de noviembre de 2026',
    isNew: false
  },
  {
    title: '¿Cómo presentar una denuncia en el CIV?',
    description: 'Conoce los canales de atención de la Unidad de Asuntos de Probidad.',
    imagePath: 'branding/civ-denuncias.png',
    imageAlt: 'Afiche informativo sobre cómo presentar una denuncia en el CIV',
    publishedAt: '2026-11-11',
    publishedLabel: 'Publicado el 11 de noviembre de 2026',
    isNew: false
  }
];

const staticDownloads: DownloadItem[] = [
  {
    id: 'solicitud-usuario',
    title: 'Solicitud de usuario',
    description: 'Formulario de alta o habilitación de usuario institucional.',
    filePath: '/forms/solicitud-usuario.docx',
    fileType: 'DOCX'
  },
  {
    id: 'correo-institucional',
    title: 'Solicitud de correo institucional',
    description: 'Formulario para la asignación de cuenta de correo institucional.',
    filePath: '/forms/correo-institucional.docx',
    fileType: 'DOCX'
  },
  {
    id: 'acceso-internet',
    title: 'Solicitud de acceso a internet',
    description: 'Formulario para la gestión de accesos a internet.',
    filePath: '/forms/acceso-internet.docx',
    fileType: 'DOCX'
  },
  {
    id: 'tv-proyector',
    title: 'Solicitud de TV y proyector',
    description: 'Solicitud de equipo audiovisual para actividades institucionales.',
    filePath: '/forms/tv-proyector.xlsx',
    fileType: 'XLSX'
  },
  {
    id: 'usuario-sistema-dgac',
    title: 'Solicitud de usuario del sistema DGAC',
    description: 'Formulario para la asignación de acceso a sistemas institucionales.',
    filePath: '/forms/usuario-sistema-dgac.docx',
    fileType: 'DOCX'
  },
  {
    id: 'solicitud-carpeta-compartida',
    title: 'Solicitud de carpeta compartida',
    description: 'Solicitud para la habilitación de acceso a carpeta compartida institucional.',
    filePath: '/forms/solicitud-carpeta-compartida.docx',
    fileType: 'DOCX'
  }
];

const staticSpecs: PendingPdfItem[] = [
  {
    id: 'computadora-escritorio',
    title: 'Computadora de escritorio',
    description: 'Especificaciones técnicas para equipo de cómputo de escritorio institucional.',
    area: 'Equipo',
    filePath: '/specs/computadora-escritorio.pdf',
    publishedAt: '2026-12-09'
  },
  {
    id: 'computadora-portatil',
    title: 'Computadora portátil',
    description: 'Documento con requerimientos y características para computadora portátil.',
    area: 'Movilidad',
    filePath: '/specs/computadora-portatil.pdf',
    publishedAt: '2026-06-24'
  },
  {
    id: 'escaner',
    title: 'Escáner',
    description: 'Ficha de especificaciones para equipo de digitalización y escaneo institucional.',
    area: 'Periférico',
    filePath: '/specs/escaner.pdf',
    publishedAt: '2026-06-24'
  },
  {
    id: 'ups',
    title: 'UPS',
    description: 'Especificaciones técnicas para sistema de respaldo y protección eléctrica.',
    area: 'Energía',
    filePath: '/specs/ups.pdf',
    publishedAt: '2026-06-24'
  }
];

function sortSpecsNewestFirst(items: PendingPdfItem[]) {
  return [...items].sort((left, right) => {
    const leftTime = left.publishedAt ? Date.parse(left.publishedAt) : 0;
    const rightTime = right.publishedAt ? Date.parse(right.publishedAt) : 0;

    return rightTime - leftTime;
  });
}

function applyBundledSpecMetadata(item: PendingPdfItem) {
  const normalizedTitle = item.title.trim().toLocaleLowerCase('es-GT');
  const bundledSpec = staticSpecs.find(
    (candidate) =>
      candidate.id === item.id ||
      candidate.title.trim().toLocaleLowerCase('es-GT') === normalizedTitle
  );

  return {
    ...item,
    filePath: bundledSpec?.filePath || item.filePath,
    publishedAt: bundledSpec?.publishedAt || item.publishedAt
  };
}

const featuredLinks: FeaturedLink[] = [
  {
    id: 'portal-interno',
    title: 'Dirección General de Aeronáutica Civil',
    url: 'https://dgac.gob.gt/',
    description: 'Portal institucional oficial de la DGAC.',
    previewLabel: 'Sitio DGAC',
    previewTone: 'local',
    imagePath: 'branding/dgac-header.png'
  },
  {
    id: 'tramites-dgac',
    title: 'Portal de trámites DGAC',
    url: 'https://tramites.dgac.gob.gt/auth',
    description: 'Acceso para gestionar y autenticar trámites institucionales.',
    previewLabel: 'Trámites DGAC',
    previewTone: 'tramites',
    imagePath: 'branding/dgac-header.png'
  },
  {
    id: 'sistema-interno-dgac',
    title: 'Sistema interno DGAC',
    url: 'http://172.16.0.126/',
    description: 'Acceso al sistema interno institucional para trámites, oficios y gestiones administrativas.',
    previewLabel: 'Sistema interno DGAC',
    previewTone: 'dgac',
    imagePath: 'branding/dgac-oficial.jpeg'
  },
  {
    id: 'ministerio-civ',
    title: 'Ministerio de Comunicaciones, Infraestructura y Vivienda',
    url: 'https://www.civ.gob.gt/web/guest/inicio',
    description: 'Sitio oficial del ministerio para consultas, información y publicaciones.',
    previewLabel: 'Portal CIV',
    previewTone: 'ministry',
    imagePath: 'branding/mciv-oficial.png'
  },
  {
    id: 'radio-tgw',
    title: 'Radio TGW en linea',
    url: 'https://radiotgw.gob.gt/radio-tgw-en-linea/',
    description: 'Acceso directo a la señal en línea de Radio TGW.',
    previewLabel: 'TGW en linea',
    previewTone: 'radio',
    imagePath: 'branding/tgw-linea.png'
  }
];

const linkPresentationMap: Record<string, Pick<FeaturedLink, 'previewLabel' | 'previewTone' | 'imagePath'>> = {
  'https://dgac.gob.gt/': {
    previewLabel: 'Sitio DGAC',
    previewTone: 'local',
    imagePath: 'branding/dgac-header.png'
  },
  'https://tramites.dgac.gob.gt/auth': {
    previewLabel: 'Trámites DGAC',
    previewTone: 'tramites',
    imagePath: 'branding/dgac-header.png'
  },
  'https://www.civ.gob.gt/web/guest/inicio': {
    previewLabel: 'Portal CIV',
    previewTone: 'ministry',
    imagePath: 'branding/mciv-oficial.png'
  },
  'http://172.16.0.126/': {
    previewLabel: 'Intranet DGAC',
    previewTone: 'dgac',
    imagePath: 'branding/dgac-oficial.jpeg'
  },
  'https://radiotgw.gob.gt/radio-tgw-en-linea/': {
    previewLabel: 'TGW en linea',
    previewTone: 'radio',
    imagePath: 'branding/tgw-linea.png'
  }
};

@Component({
  selector: 'app-home-page',
  imports: [CommonModule],
  template: `
    <main class="shell">
      <header class="topbar" id="inicio">
        <div class="logo-single">
          <img src="branding/dgac-header.png" alt="Dirección General de Aeronáutica Civil" />
        </div>
      </header>

      <section *ngIf="showCyberAwareness" class="cyber-notice" aria-labelledby="cyber-notice-title">
        <div class="cyber-notice-copy">
          <p class="cyber-notice-label">
            <span class="cyber-notice-label-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m3 8.5 9-4 9 4-9 4-9-4Zm4 2.1V15c2.7 2 7.3 2 10 0v-4.4M20 9v5" />
              </svg>
            </span>
            Programa de concientización en ciberseguridad
          </p>
          <h2 id="cyber-notice-title">Aprende a identificar el phishing</h2>
          <p>
            Reconoce correos sospechosos, protege tu información y pon a prueba lo aprendido en
            esta capacitación interactiva.
          </p>
          <a
            class="cyber-notice-action"
            href="https://sistemaconcientizaciondgac.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Iniciar capacitación
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
          </a>
        </div>
        <a
          class="cyber-notice-art"
          href="https://sistemaconcientizaciondgac.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir capacitación para aprender a identificar el phishing"
        >
          <img
            src="branding/phishing-awareness.png"
            alt="Ilustración de un correo electrónico bajo revisión de seguridad"
          />
        </a>
      </section>

      <section class="civ-notice" aria-labelledby="civ-notice-title">
        <header class="bulletin-meta">
          <p class="civ-notice-label">
            <span class="civ-notice-label-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 13v-2l11-4v10L4 13Zm11-3 4-2v8l-4-2M6 14l1 5h3l-1-5" /></svg>
            </span>
            Boletines informativos
          </p>
          <div class="bulletin-meta-right">
            <time [attr.datetime]="activeBulletin().publishedAt">{{ activeBulletin().publishedLabel }}</time>
            <span class="bulletin-counter">{{ activeBulletinIndex() + 1 }} / {{ bulletins.length }}</span>
          </div>
        </header>

        <div class="bulletin-stage">
          <div class="civ-notice-copy">
          <div class="bulletin-watermark" aria-hidden="true">
            <img src="branding/emblema-aeronautico.png" alt="" />
          </div>
          <span *ngIf="activeBulletin().isNew" class="bulletin-new"><span aria-hidden="true"></span>Nuevo</span>
          <h1 id="civ-notice-title">{{ activeBulletin().title }}</h1>
          <p>{{ activeBulletin().description }}</p>
          <button type="button" class="civ-notice-action" (click)="openBulletin()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.75 12s3.25-5 9.25-5 9.25 5 9.25 5-3.25 5-9.25 5-9.25-5-9.25-5Zm9.25-2.25A2.25 2.25 0 1 0 12 14.25a2.25 2.25 0 0 0 0-4.5Z" /></svg>
            Leer boletín
          </button>
          </div>

          <div class="bulletin-visual">
            <button type="button" class="civ-poster" (click)="openBulletin()" [attr.aria-label]="'Leer ' + activeBulletin().title">
              <img [src]="activeBulletin().imagePath" [alt]="activeBulletin().imageAlt" />
              <span>Vista previa</span>
            </button>

            <nav class="bulletin-slider-nav" aria-label="Cambiar boletín">
              <button type="button" class="bulletin-arrow" (click)="previousBulletin()" aria-label="Boletín anterior">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>
              <div class="bulletin-pagination">
                <button
                  *ngFor="let bulletin of bulletins; let index = index"
                  type="button"
                  [class.active]="index === activeBulletinIndex()"
                  (click)="selectBulletin(index)"
                  [attr.aria-label]="'Mostrar boletín ' + (index + 1)"
                  [attr.aria-current]="index === activeBulletinIndex() ? 'true' : null"
                ></button>
              </div>
              <button type="button" class="bulletin-arrow" (click)="nextBulletin()" aria-label="Boletín siguiente">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>
            </nav>
          </div>
        </div>
      </section>

      <div *ngIf="bulletinOpen()" class="bulletin-modal-backdrop">
        <section
          class="bulletin-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulletin-modal-title"
        >
          <header class="bulletin-modal-header">
            <div>
              <span>Boletín informativo</span>
              <h2 id="bulletin-modal-title">{{ activeBulletin().title }}</h2>
              <time [attr.datetime]="activeBulletin().publishedAt">{{ activeBulletin().publishedLabel }}</time>
            </div>
            <button type="button" class="bulletin-close" (click)="closeBulletin()" autofocus>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
              Cerrar
            </button>
          </header>
          <div class="bulletin-modal-body">
            <img [src]="activeBulletin().imagePath" [alt]="activeBulletin().imageAlt" />
          </div>
        </section>
      </div>

      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">Portal interno institucional</p>
          <h1>Consulta y descarga de documentos</h1>
          <p class="summary">
            Acceda a formularios, documentos operativos y enlaces institucionales de la Dirección
            General de Aeronáutica Civil.
          </p>

          <div class="hero-actions">
            <a class="hero-button primary" href="#formularios">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 4.75h5.5l3.75 3.75v10.75H8zm5.5 0v3.75h3.75M10 12h4m-4 3h4" />
              </svg>
              <span>Ver formularios</span>
            </a>
            <a class="hero-button secondary" href="#enlaces">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9.75 14.25 14.25 9.75" />
                <path d="M10.5 7.25h-1.75a4 4 0 1 0 0 8h1.75" />
                <path d="M13.5 7.25h1.75a4 4 0 1 1 0 8H13.5" />
              </svg>
              <span>Accesos directos</span>
            </a>
            <a class="hero-button secondary" href="#documentos-pdf">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 4.75h5.5l3.75 3.75v10.75H8zm5.5 0v3.75h3.75M10 12h4m-4 3h4" />
              </svg>
              <span>Ver especificaciones</span>
            </a>
          </div>
        </div>

        <div class="hero-art" aria-hidden="true">
          <div class="hero-art-glow"></div>
          <div class="hero-doc hero-doc-left">
            <span class="hero-doc-badge">DOCX</span>
            <span class="hero-doc-line"></span>
            <span class="hero-doc-line short"></span>
            <span class="hero-doc-line"></span>
          </div>
          <div class="hero-doc hero-doc-right">
            <span class="hero-doc-badge pdf">PDF</span>
            <span class="hero-doc-line"></span>
            <span class="hero-doc-line short"></span>
            <span class="hero-doc-line"></span>
          </div>
          <div class="hero-folder">
            <div class="hero-folder-top"></div>
          </div>
          <div class="hero-cloud">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path
                d="M21 48h22a11 11 0 0 0 1.2-22A15 15 0 0 0 15 28a10 10 0 0 0 6 20Z"
                fill="currentColor"
              />
              <path
                d="M32 20v17m0 0 6-6m-6 6-6-6"
                fill="none"
                stroke="#2b63d9"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="3.5"
              />
            </svg>
          </div>
          <div class="hero-dots"></div>
        </div>
      </section>

      <section class="panel downloads-panel" id="formularios">
        <div class="section-header">
          <div class="section-heading">
            <div class="section-icon blue">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 4.75h5.5l3.75 3.75v10.75H8zm5.5 0v3.75h3.75M10 12h4m-4 3h4" />
              </svg>
            </div>
            <div>
              <p class="section-tag">Formularios descargables</p>
              <h2>Descarga de Formularios</h2>
            </div>
          </div>

          <button class="section-action blue" type="button" (click)="toggleDownloadHistory()">
            Ver formularios descargados
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6.75 15 12l-6 5.25" />
            </svg>
          </button>
        </div>

        <div class="downloads-rail" (wheel)="onDownloadsWheel($event)" *ngIf="downloads().length; else noForms">
          <a
            class="resource-card"
            *ngFor="let item of downloads()"
            [href]="item.filePath"
            download
            target="_blank"
            rel="noopener noreferrer"
            (click)="registerDownload(item)"
          >
            <div class="resource-card-top">
              <div class="resource-icon blue" [attr.aria-label]="'Icono de ' + item.title">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <ng-container [ngSwitch]="iconFor(item.id)">
                    <path
                      *ngSwitchCase="'user'"
                      d="M12 12a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Zm-6.25 7.5a6.25 6.25 0 1 1 12.5 0"
                    />
                    <path
                      *ngSwitchCase="'mail'"
                      d="M4.75 7.25h14.5v9.5H4.75zm0 .5 7.25 5 7.25-5"
                    />
                    <path
                      *ngSwitchCase="'wifi'"
                      d="M4.75 9.5a11 11 0 0 1 14.5 0M7.5 12.25a7 7 0 0 1 9 0M10 15a3.2 3.2 0 0 1 4 0M12 18.25h.01"
                    />
                    <path
                      *ngSwitchCase="'display'"
                      d="M4.75 6.75h14.5v8.5H4.75zm4.5 12.5h5.5M12 15.25v4"
                    />
                    <path
                      *ngSwitchCase="'database'"
                      d="M6 8.25c0-1.8 2.7-3.25 6-3.25s6 1.45 6 3.25-2.7 3.25-6 3.25-6-1.45-6-3.25Zm0 3.75c0 1.8 2.7 3.25 6 3.25s6-1.45 6-3.25m-12 3.75c0 1.8 2.7 3.25 6 3.25s6-1.45 6-3.25"
                    />
                    <path
                      *ngSwitchCase="'folder'"
                      d="M4.75 8.25h5l1.5 1.75h8v6.75H4.75z"
                    />
                    <path
                      *ngSwitchDefault
                      d="M8 4.75h5.5l3.75 3.75v10.75H8zm5.5 0v3.75h3.75M10 12h4m-4 3h4"
                    />
                  </ng-container>
                </svg>
              </div>
              <span class="file-badge">{{ item.fileType || 'PDF' }}</span>
            </div>

            <div class="resource-copy">
              <strong>{{ item.title }}</strong>
              <p>{{ item.description || 'Formulario institucional disponible para descarga.' }}</p>
            </div>

            <div class="resource-action blue">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 4.75v9.75m0 0 3.75-3.75M12 14.5l-3.75-3.75M6 18.25h12" />
              </svg>
              <span>Descargar archivo</span>
            </div>
          </a>
        </div>

        <ng-template #noForms>
          <div class="history-empty">
            <strong>Sin formularios publicados</strong>
            <p>Agregue documentos activos en la base de datos para habilitar descargas reales.</p>
          </div>
        </ng-template>
      </section>

      <section class="download-history" id="descargados" *ngIf="showDownloadHistory()">
        <div class="history-copy">
          <p class="section-tag">Actividad local</p>
          <h2>Documentos descargados</h2>
          <p>Tus documentos descargados estaran visibles mientras permanezcas dentro del sitio.</p>
        </div>

        <div class="history-list" *ngIf="downloadHistory().length; else emptyHistory">
          <article class="history-item" *ngFor="let item of downloadHistory()">
            <div>
              <strong>{{ item.title }}</strong>
              <p>{{ item.fileType }} descargado {{ item.downloadedAt }}</p>
            </div>
            <a [href]="item.filePath" download target="_blank" rel="noopener noreferrer">
              Descargar nuevamente
            </a>
          </article>
        </div>

        <ng-template #emptyHistory>
          <div class="history-empty">
            <strong>Sin descargas registradas</strong>
            <p>Los documentos descargados aparecerán aquí mientras la sesión permanezca activa.</p>
          </div>
        </ng-template>
      </section>

      <section class="panel specs-panel" id="documentos-pdf">
        <div class="section-header">
          <div class="section-heading">
            <div class="section-icon green">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 4.75h5.5l3.75 3.75v10.75H8zm5.5 0v3.75h3.75M10 12h4m-4 3h4" />
              </svg>
            </div>
            <div>
              <p class="section-tag green-text">Documentos descargables de especificaciones</p>
              <h2>Especificaciones técnicas de equipos de cómputo</h2>
            </div>
          </div>

        </div>

        <div class="card-grid" *ngIf="pendingPdfItems().length; else noSpecs">
          <a
            class="resource-card"
            *ngFor="let item of pendingPdfItems()"
            [href]="item.filePath"
            target="_blank"
            rel="noopener noreferrer"
            (click)="registerPdfOpen(item)"
          >
            <div class="resource-card-top">
              <div class="resource-icon green" [attr.aria-label]="'Icono de ' + item.title">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <ng-container [ngSwitch]="specIconFor(item.id)">
                    <path
                      *ngSwitchCase="'laptop'"
                      d="M6 8.25h12v7.5H6zm-1.25 9h14.5"
                    />
                    <path
                      *ngSwitchCase="'server'"
                      d="M6 6.75h12v4.5H6zm0 6h12v4.5H6zm2.25-3h.01m0 6h.01m7.49-6h.01m0 6h.01"
                    />
                    <path
                      *ngSwitchCase="'clipboard'"
                      d="M9 6.75h6m-5-2h4a1 1 0 0 1 1 1v2H9v-2a1 1 0 0 1 1-1Zm-2 3h8.5v11.5H7.5z"
                    />
                    <path
                      *ngSwitchCase="'shield'"
                      d="M12 5.25 17 7v4.25c0 3.25-2.2 6.2-5 7.5-2.8-1.3-5-4.25-5-7.5V7z"
                    />
                    <path
                      *ngSwitchDefault
                      d="M12 8.25v2.5m0 2.5v2.5m3.03-6.78-1.77 1.02m-2.52 4.54-1.77 1.02m6.06-.01-1.77-1.02m-2.52-4.54-1.77-1.02m6.29 3.29h-2.5m-2.5 0H8.5"
                    />
                  </ng-container>
                </svg>
              </div>
              <span class="file-badge">PDF</span>
            </div>

            <div class="resource-copy">
              <strong>{{ item.title }}</strong>
              <time
                *ngIf="item.publishedAt"
                class="resource-published-date"
                [attr.datetime]="item.publishedAt"
              >
                Publicado el {{ formatPublishedDate(item.publishedAt) }}
              </time>
              <p>{{ item.description }}</p>
            </div>

            <div class="resource-action green">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.75 12c1.75-3 4.25-4.5 7.25-4.5S17.5 9 19.25 12c-1.75 3-4.25 4.5-7.25 4.5S6.5 15 4.75 12Z" />
                <path d="M12 10.25a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5Z" />
              </svg>
              <span>Ver especificación</span>
            </div>
          </a>
        </div>

        <ng-template #noSpecs>
          <div class="history-empty">
            <strong>Sin especificaciones publicadas</strong>
            <p>Las especificaciones aparecerán aquí cuando existan documentos PDF activos.</p>
          </div>
        </ng-template>
      </section>

      <section class="panel links-panel" id="enlaces">
        <div class="section-header">
          <div class="section-heading">
            <div class="section-icon violet">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 6.75h10v10.5H7zm2.5 3h5m-5 3h5" />
              </svg>
            </div>
            <div>
              <p class="section-tag violet-text">Enlaces institucionales</p>
              <h2>Accesos Directos</h2>
            </div>
          </div>
        </div>

        <div class="card-grid">
          <a class="link-card" *ngFor="let link of links()" [href]="link.url" target="_blank" rel="noopener noreferrer">
            <div class="link-preview" [attr.data-tone]="link.previewTone">
              <img *ngIf="link.imagePath" [src]="link.imagePath" [alt]="link.title" />
              <span class="link-preview-label" *ngIf="!link.imagePath">{{ link.previewLabel }}</span>
            </div>

            <div class="link-body">
              <strong>{{ link.title }}</strong>
              <p>{{ link.description }}</p>
            </div>

            <div class="link-action">
              <span>Ingresar</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 8h8v8m0-8-9 9" />
              </svg>
            </div>
          </a>
        </div>
      </section>

      <footer class="footer">
        <div class="footer-side">
          <div class="footer-mark">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4.75 17 7v4.25c0 3.25-2.2 6.2-5 7.5-2.8-1.3-5-4.25-5-7.5V7z" />
            </svg>
          </div>
          <div>
            <strong>Dirección General de Aeronáutica Civil</strong>
            <p>Unidad De Tecnologías de la Información</p>
          </div>
        </div>

        <div class="footer-side footer-side-right">
          <strong>Portal Interno Institucional DGAC</strong>
          <p>Version 1.0.0</p>
          <a class="admin-entry" href="/admin/login">Acceso administrativo</a>
        </div>
      </footer>
    </main>
  `
})
export class HomePageComponent {
  private readonly http = inject(HttpClient);
  private readonly analytics = inject(AnalyticsService);
  private readonly railTargets = new WeakMap<HTMLElement, number>();
  private readonly railFrames = new WeakMap<HTMLElement, number>();
  protected readonly downloads = signal<DownloadItem[]>(staticDownloads);
  protected readonly links = signal(featuredLinks);
  protected readonly pendingPdfItems = signal<PendingPdfItem[]>(sortSpecsNewestFirst(staticSpecs));
  protected readonly showDownloadHistory = signal(false);
  protected readonly downloadHistory = signal<Array<DownloadItem & { downloadedAt: string }>>(this.readDownloadedDocs());
  protected readonly showCyberAwareness = false;
  protected readonly bulletinOpen = signal(true);
  protected readonly bulletins = bulletins;
  protected readonly activeBulletinIndex = signal(0);
  protected readonly activeBulletin = computed(() => this.bulletins[this.activeBulletinIndex()]);

  constructor() {
    this.analytics.trackVisit(window.location.pathname);
    void this.loadPortalData();
  }

  protected openBulletin() {
    this.bulletinOpen.set(true);
  }

  protected closeBulletin() {
    this.bulletinOpen.set(false);
  }

  protected nextBulletin() {
    this.activeBulletinIndex.update((index) => (index + 1) % this.bulletins.length);
  }

  protected previousBulletin() {
    this.activeBulletinIndex.update((index) => (index - 1 + this.bulletins.length) % this.bulletins.length);
  }

  protected selectBulletin(index: number) {
    this.activeBulletinIndex.set(index);
  }

  protected async loadPortalData() {
    const [downloadsResult, specsResult, linksResult] = await Promise.allSettled([
      firstValueFrom(this.http.get<DownloadItem[]>('/api/public/forms')),
      firstValueFrom(
        this.http.get<Array<Omit<PendingPdfItem, 'area'> & { area?: string | null }>>('/api/public/specs')
      ),
      firstValueFrom(this.http.get<PublicLinkResponse[]>('/api/public/links'))
    ]);

    if (downloadsResult.status === 'fulfilled' && downloadsResult.value.length) {
      this.downloads.set(downloadsResult.value);
    }

    if (specsResult.status === 'fulfilled' && specsResult.value.length) {
      this.pendingPdfItems.set(
        sortSpecsNewestFirst(
          specsResult.value.map((item) =>
            applyBundledSpecMetadata({
              ...item,
              area: item.area || 'General'
            })
          )
        )
      );
    }

    if (linksResult.status === 'fulfilled' && linksResult.value.length) {
      this.links.set(
        linksResult.value.map((link) => {
            const presentation = linkPresentationMap[link.url];

            return {
              id: link.id,
              title: link.title,
              url: link.url,
              description: link.description || 'Enlace institucional disponible.',
              previewLabel: presentation?.previewLabel || link.title,
              previewTone: presentation?.previewTone || 'local',
              imagePath: presentation?.imagePath
            };
          })
      );
    }
  }

  protected onDownloadsWheel(event: WheelEvent) {
    const rail = event.currentTarget as HTMLElement | null;
    if (!rail) {
      return;
    }

    event.preventDefault();
    const nextTarget = (this.railTargets.get(rail) ?? rail.scrollLeft) + event.deltaY * 1.15;
    const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);

    this.railTargets.set(rail, Math.max(0, Math.min(nextTarget, maxScroll)));

    if (this.railFrames.has(rail)) {
      return;
    }

    const animate = () => {
      const target = this.railTargets.get(rail) ?? rail.scrollLeft;
      const distance = target - rail.scrollLeft;

      if (Math.abs(distance) < 0.8) {
        rail.scrollLeft = target;
        this.railFrames.delete(rail);
        return;
      }

      rail.scrollLeft += distance * 0.18;
      this.railFrames.set(rail, requestAnimationFrame(animate));
    };

    this.railFrames.set(rail, requestAnimationFrame(animate));
  }

  protected iconFor(itemId: string) {
    const iconMap: Record<string, string> = {
      'solicitud-usuario': 'user',
      'correo-institucional': 'mail',
      'acceso-internet': 'wifi',
      'tv-proyector': 'display',
      'usuario-sistema-dgac': 'database',
      'solicitud-carpeta-compartida': 'folder'
    };

    return iconMap[itemId] ?? 'document';
  }

  protected specIconFor(itemId: string) {
    const iconMap: Record<string, string> = {
      'computadora-escritorio': 'laptop',
      'computadora-portatil': 'clipboard',
      'escaner': 'server',
      ups: 'shield'
    };

    return iconMap[itemId] ?? 'document';
  }

  protected registerDownload(item: DownloadItem) {
    const downloadedAt = new Date().toLocaleString('es-GT', {
      dateStyle: 'short',
      timeStyle: 'short'
    });

    const next = [
      { ...item, downloadedAt },
      ...this.downloadHistory().filter((entry) => entry.filePath !== item.filePath)
    ].slice(0, 8);

    this.downloadHistory.set(next);
    sessionStorage.setItem(downloadedDocsKey, JSON.stringify(next));
    this.analytics.trackDownload({
      documentId: item.id,
      title: item.title,
      filePath: item.filePath,
      fileType: item.fileType || 'FILE',
      area: 'Formularios'
    });
  }

  protected toggleDownloadHistory() {
    this.showDownloadHistory.update((value) => !value);
  }

  protected registerPdfOpen(item: PendingPdfItem) {
    this.analytics.trackDownload({
      documentId: item.id,
      title: item.title,
      filePath: item.filePath,
      fileType: 'PDF',
      area: item.area
    });
  }

  protected formatPublishedDate(value: string) {
    const normalizedValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value;
    const date = new Date(normalizedValue);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat('es-GT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Guatemala'
    }).format(date);
  }

  private readDownloadedDocs(): Array<DownloadItem & { downloadedAt: string }> {
    const raw = sessionStorage.getItem(downloadedDocsKey);

    if (!raw) {
      return [];
    }

    try {
      return JSON.parse(raw) as Array<DownloadItem & { downloadedAt: string }>;
    } catch {
      return [];
    }
  }
}
