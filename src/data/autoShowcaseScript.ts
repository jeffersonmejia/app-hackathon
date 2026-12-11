import type { CameraPresetId } from '../components/TerrainViewport3D';
import type { MobileAlertSeverity } from './mobileAlertData';
import type { ScenarioId, SimulationConditions } from '../sim/inamhi';

export type ShowcaseMobileTab = 'inicio' | 'mapa' | 'alertas' | 'ajustes';

export interface AutoShowcaseAction {
  cameraPreset?: CameraPresetId;
  autoTour?: boolean;
  scenarioId?: Exclude<ScenarioId, 'inamhi_vivo'>;
  customConditions?: Partial<SimulationConditions>;
  openMobileApp?: boolean;
  mobileTab?: ShowcaseMobileTab;
  mobileSubTabAtHalf?: ShowcaseMobileTab;
  mobileSeverity?: MobileAlertSeverity | null;
  ensureRadarOpen?: boolean;
}

export interface AutoShowcaseChapter {
  id: string;
  index: number;
  startSec: number;
  durationSec: number;
  endSec: number;
  kicker: string;
  title: string;
  body: string;
  highlight: string;
  source: string;
  action: AutoShowcaseAction;
}

/** Idle delay on Cerro Bombolí before launching the 5-minute automatic showcase */
export const AUTO_IDLE_START_SEC = 7;

/** Exact duration of the automated presentation mode: 5 minutes (300 seconds) */
export const AUTO_SHOWCASE_TOTAL_SEC = 300;

interface RawChapterDef {
  id: string;
  durationSec: number;
  kicker: string;
  title: string;
  body: string;
  highlight: string;
  source: string;
  action: AutoShowcaseAction;
}

const RAW_CHAPTERS: RawChapterDef[] = [
  {
    id: 'bomboli_zaracay',
    durationSec: 22,
    kicker: 'Del Bombolí a Zaracay',
    title: 'Más allá del pronóstico: mitigar a tiempo',
    body: 'El INAMHI ya pronostica las lluvias en Santo Domingo; nuestro propósito es ayudar al Municipio y a las familias a contener y mitigar antes del desbordamiento. Descendemos desde los 620 m del Cerro Bombolí hacia el Parque Zaracay y el cauce del Río Pove.',
    highlight: '620 a 550 m s. n. m. · De alerta pasiva a contención temprana',
    source:
      'Instituto Nacional de Meteorología e Hidrología. (2024). Boletín de umbrales de precipitación para la Región Litoral. INAMHI Ecuador.',
    action: {
      scenarioId: 'normal',
      cameraPreset: 'zaracay',
      autoTour: false,
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'hidrografia_pove',
    durationSec: 26,
    kicker: 'Hidrografía del Río Pove',
    title: 'Cómo cruza y conecta el Río Pove en Santo Domingo',
    body: 'El Río Pove atraviesa el corazón urbano de este a oeste por sectores consolidados como Zaracay, confluye en el Río Chigüilpe en territorio Tsáchila y drena hacia la macrocuenca del Río Esmeraldas rumbo al Pacífico. Al estrangularse puentes y alcantarillas, el caudal represa y anega las riberas.',
    highlight: 'Río Pove → Río Chigüilpe → Macrocuenca del Río Esmeraldas',
    source:
      'Ministerio del Ambiente, Agua y Transición Ecológica. (2023). Mapa hidrográfico de la demarcación Esmeraldas: Subcuenca Toachi–Chigüilpe–Pove. MAATE.',
    action: {
      cameraPreset: 'cenital',
      autoTour: false,
      customConditions: {
        rain24hMm: 14,
        soilSaturationPct: 48,
        culvertBlockagePct: 14,
        upstreamInflowPct: 16,
      },
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'nino_moderado',
    durationSec: 26,
    kicker: 'Escenario El Niño Moderado',
    title: 'Suelo saturado y alcantarillas obstruidas',
    body: 'Bajo El Niño Moderado con +1.7 m de crecida, el suelo volcánico-arcilloso de Santo Domingo pierde absorción y los ductos con sedimentos colapsan. El radar inferior marca en rojo el corredor de riesgo y traza rutas peatonales secas hacia refugios en cota alta sin cruzar el río.',
    highlight: 'Lluvia 46 mm/24 h · Saturación 78% · Obstrucción ductos 35%',
    source:
      'Empresa Pública Municipal de Agua Potable y Alcantarillado de Santo Domingo. (2024). Plan de mantenimiento pluvial y alcantarillado cantonal. EPMAPA-SD.',
    action: {
      scenarioId: 'nino_moderado',
      cameraPreset: 'puente',
      autoTour: false,
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'nino_fuerte',
    durationSec: 26,
    kicker: 'Escenario El Niño Fuerte',
    title: 'Por qué Santo Domingo no puede esperar a la crecida',
    body: 'Con lluvias extremas sobre 70 mm en 24 horas y ductos tapados al 55%, el Pove sube casi +3 m, golpea los estribos de los puentes e invade viviendas de la ribera. Contener este impacto exige obras adaptadas al suelo local, mantenimiento preventivo y alerta comunitaria.',
    highlight: '86 mm/24 h · Crecida +2.9 m · Riesgo de socavamiento en puentes',
    source:
      'Secretaría Nacional de Gestión de Riesgos. (2024). Informe de situación ante lluvias intensas en Santo Domingo de los Tsáchilas. SNGR Ecuador.',
    action: {
      scenarioId: 'nino_fuerte',
      cameraPreset: 'panoramica',
      autoTour: false,
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'materiales_contencion',
    durationSec: 28,
    kicker: 'Material que sí funciona',
    title: 'Gaviones triple torsión PVC frente a hormigón rígido',
    body: 'En los suelos arcillosos expansivos y húmedos de Santo Domingo, los muros rígidos de hormigón ciclópeo se agrietan y vuelcan por presión hidrostática. La contención efectiva usa gaviones de malla hexagonal triple torsión galvanizada con recubrimiento PVC sobre geotextil no tejido y piedra bola local: drenan solos y se adaptan al terreno.',
    highlight: 'Gavión PVC: $80–$115/m³ · Hormigón ciclópeo: $130–$175/m³',
    source:
      'ASTM International. (2022). Standard specification for double-twisted hexagonal mesh gabions and revet mattresses, ASTM A975-22. ASTM.',
    action: {
      cameraPreset: 'puente',
      autoTour: false,
      customConditions: {
        rain24hMm: 44,
        soilSaturationPct: 74,
        culvertBlockagePct: 32,
        upstreamInflowPct: 30,
      },
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'desagues_municipio',
    durationSec: 26,
    kicker: 'Mecanismos de desagüe municipal',
    title: 'Cuatro medidas concretas para el GAD y EPMAPA-SD',
    body: 'Para evitar represamientos proponemos compuertas antirretorno tipo clapeta en descargas pluviales, rejillas autolimpiantes en sumideros, aliviaderos laterales hacia lagunas de laminación y zanjas de infiltración con adoquín permeable en Av. Quito. Despejar ductos del 55% al 8% reduce el pico de crecida al instante.',
    highlight: 'Despejar ductos de 55% a 8% baja el nivel hasta 0.65 m',
    source:
      'GAD Municipal de Santo Domingo & EPMAPA-SD. (2024). Lineamientos de drenaje urbano sostenible y control de reflujo pluvial. Santo Domingo.',
    action: {
      cameraPreset: 'municipio',
      autoTour: false,
      customConditions: {
        rain24hMm: 44,
        soilSaturationPct: 68,
        culvertBlockagePct: 8,
        upstreamInflowPct: 24,
      },
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'referentes_europa_asia',
    durationSec: 24,
    kicker: 'Países Bajos y Singapur',
    title: 'Dar espacio al río y crear plazas inundables',
    body: 'Países Bajos con Room for the River y las Waterplazas de Róterdam demostró que las canchas-estanque que retienen agua en tormenta son más rentables que subir diques. Singapur en el parque Bishan-Ang Mo Kio reemplazó un canal de hormigón por un río-parque natural que absorbe crecidas y eleva la plusvalía entre 10% y 30%.',
    highlight: 'Róterdam: plazas-estanque · Singapur: +88% ribera verde permeable',
    source:
      'Rijkswaterstaat. (2019). Room for the River: Safer river areas in the Netherlands. Ministry of Infrastructure and Water Management.',
    action: {
      cameraPreset: 'zaracay',
      autoTour: false,
      customConditions: {
        rain24hMm: 18,
        soilSaturationPct: 52,
        culvertBlockagePct: 10,
        upstreamInflowPct: 14,
      },
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'referentes_dinamarca_latam',
    durationSec: 24,
    kicker: 'Copenhague, Tokio y Medellín',
    title: 'Soluciones inteligentes frente a megaobras impagables',
    body: 'Mientras Tokio destinó $2.000M USD a los túneles subterráneos G-Cans, Copenhague ahorró más de $200M USD eligiendo canales verdes superficiales en su Cloudburst Plan. En Latinoamérica, Medellín con el SIATA probó que sensores limnimétricos en quebradas y alerta temprana salvan vidas con costos sostenibles.',
    highlight: 'Copenhague: -$200M vs. obra gris · SIATA Medellín: $5–$9M/año',
    source:
      'City of Copenhagen & HOFOR. (2015). Cloudburst Management Plan: Socio-economic cost-benefit evaluation. Ramboll.',
    action: {
      autoTour: true,
      scenarioId: 'normal',
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'presupuesto_santo_domingo',
    durationSec: 26,
    kicker: 'Presupuesto en 3 fases',
    title: 'Cómo Santo Domingo marca la diferencia en Ecuador',
    body: 'Con $2.4M a $3.8M USD cofinanciables entre GAD, EPMAPA y BDE, Santo Domingo se convierte en referente nacional: Fase 1 de $350K en sensores de nivel y app ciudadana; Fase 2 de $1.2M en 10.000 m³ de gaviones PVC, clapetas y colectores; Fase 3 de $1.6M en un parque lineal inundable sobre la ribera del Pove.',
    highlight: 'Inversión escalonada $2.4–$3.8M · Retorno 4:1 en daños evitados',
    source:
      'Programa de las Naciones Unidas para el Desarrollo & Banco Interamericano de Desarrollo. (2023). Retorno económico de los sistemas de alerta temprana en América Latina. PNUD.',
    action: {
      autoTour: false,
      cameraPreset: 'municipio',
      scenarioId: 'normal',
      openMobileApp: false,
      ensureRadarOpen: true,
    },
  },
  {
    id: 'app_movil_intro',
    durationSec: 26,
    kicker: 'App Ciudadana PWA',
    title: 'Alerta temprana en el celular, ligera y sin internet',
    body: 'La contención física se multiplica con la App Móvil PWA para cada vecino de Zaracay. Se abre al escanear el código QR sin cuenta ni descargas pesadas, guarda el mapa del barrio sin conexión y traduce los umbrales del INAMHI y el nivel del Río Pove en guías claras para toda la familia.',
    highlight: 'Instalable en iOS y Android · Modo sin conexión · Acceso por QR',
    source:
      'Área Metropolitana del Valle de Aburrá. (2024). Sistema de Alerta Temprana de Medellín y el Valle de Aburrá: Apropiación social del riesgo. SIATA.',
    action: {
      autoTour: false,
      openMobileApp: true,
      mobileTab: 'inicio',
      mobileSeverity: 'AMARILLA',
    },
  },
  {
    id: 'app_movil_rutas_alertas',
    durationSec: 26,
    kicker: 'Mapa 2D, puentes y SMS',
    title: 'Evacuación segura sin cruzar puentes cerrados',
    body: 'En la pestaña Mapa, el vecino ubica su vivienda, verifica el estado de cada puente del Río Pove y sigue la ruta peatonal más corta hacia un refugio alto en su mismo margen. En Alertas, recibe avisos escalonados, registro SMS preventivo sin internet y enlace directo al ECU 911.',
    highlight: 'Rutas de 2 a 5 min a pie · Registro SMS preventivo · Enlace ECU 911',
    source:
      'Secretaría Nacional de Gestión de Riesgos. (2024). Protocolo comunitario de evacuación y puntos de encuentro ante inundaciones urbanas. SNGR Ecuador.',
    action: {
      autoTour: false,
      openMobileApp: true,
      mobileTab: 'mapa',
      mobileSubTabAtHalf: 'alertas',
      mobileSeverity: 'NARANJA',
    },
  },
  {
    id: 'cierre_resiliencia',
    durationSec: 20,
    kicker: 'Santo Domingo resiliente',
    title: 'Si actuamos a tiempo, Santo Domingo no se inunda',
    body: 'Uniendo gaviones flexibles PVC, desagües con clapetas, parques inundables inspirados en Róterdam y Singapur, más alerta ciudadana en tiempo real, el GAD Municipal pasa de atender emergencias a prevenirlas. Volviendo al Mirador del Cerro Bombolí.',
    highlight: 'Ingeniería local · Prevención municipal · Comunidad conectada',
    source:
      "PUB, Singapore's National Water Agency. (2022). Active, Beautiful, Clean Waters Design Guidelines: Bishan-Ang Mo Kio Park. PUB Singapore.",
    action: {
      autoTour: false,
      openMobileApp: false,
      scenarioId: 'normal',
      cameraPreset: 'panoramica',
      ensureRadarOpen: true,
    },
  },
];

let cursor = 0;
export const AUTO_SHOWCASE_CHAPTERS: AutoShowcaseChapter[] = RAW_CHAPTERS.map((raw, idx) => {
  const startSec = cursor;
  const endSec = cursor + raw.durationSec;
  cursor = endSec;
  return {
    ...raw,
    index: idx,
    startSec,
    endSec,
  };
});

export function getShowcaseChapterAt(elapsedSec: number): {
  chapter: AutoShowcaseChapter;
  chapterElapsedSec: number;
  chapterProgress: number;
  inSecondHalf: boolean;
} {
  const clamped = Math.max(0, Math.min(AUTO_SHOWCASE_TOTAL_SEC - 0.001, elapsedSec));
  for (let i = 0; i < AUTO_SHOWCASE_CHAPTERS.length; i++) {
    const ch = AUTO_SHOWCASE_CHAPTERS[i];
    if (clamped >= ch.startSec && clamped < ch.endSec) {
      const chapterElapsedSec = clamped - ch.startSec;
      const chapterProgress = ch.durationSec > 0 ? chapterElapsedSec / ch.durationSec : 1;
      return {
        chapter: ch,
        chapterElapsedSec,
        chapterProgress,
        inSecondHalf: chapterProgress >= 0.5,
      };
    }
  }
  const last = AUTO_SHOWCASE_CHAPTERS[AUTO_SHOWCASE_CHAPTERS.length - 1];
  return {
    chapter: last,
    chapterElapsedSec: last.durationSec,
    chapterProgress: 1,
    inSecondHalf: true,
  };
}

export function formatShowcaseClock(totalSec: number): string {
  const safe = Math.max(0, Math.min(AUTO_SHOWCASE_TOTAL_SEC, Math.floor(totalSec)));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
