import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  FileText,
  Info,
  Landmark,
  MapPin,
  Menu,
  Moon,
  Mountain,
  Navigation,
  Play,
  RotateCcw,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Square,
  Sun,
  Volume2,
  VolumeX,
  Waves,
  Wind,
} from 'lucide-react';
import { LiveCurrentWeather, WeatherDayForecast } from '../data/santoDomingoData';
import {
  HydrologySummary,
  SCENARIO_PRESETS,
  ScenarioId,
  SimulationConditions,
} from '../sim/inamhi';
import { FloodSimulationResult } from '../sim/hydrology';
import { EvacuationRouteResult } from '../sim/routing';
import { CameraPresetId } from './TerrainViewport3D';

export type ActiveModalId = 'clima' | 'plan' | 'info' | null;

const CAMERA_OPTIONS: { id: CameraPresetId; label: string; Icon: typeof Eye }[] = [
  { id: 'panoramica', label: 'Panorámica', Icon: Eye },
  { id: 'zaracay', label: 'Zaracay', Icon: Landmark },
  { id: 'municipio', label: 'Municipio', Icon: Building2 },
  { id: 'puente', label: 'Puente', Icon: Navigation },
  { id: 'cenital', label: 'Cenital', Icon: Compass },
];

interface FloatingSimHudProps {
  conditions: SimulationConditions;
  targetScenarioId: ScenarioId;
  hydrology: HydrologySummary;
  flood: FloodSimulationResult;
  weatherDays: (WeatherDayForecast & { inamhi: HydrologySummary['inamhi'] })[];
  liveWeather?: LiveCurrentWeather | null;
  useLiveWeatherAtmo?: boolean;
  selectedWeatherDayIdx: number | null;
  isDefaultPoint: boolean;
  selectedPoint: { row: number; col: number; label: string };
  route: EvacuationRouteResult;
  cameraPreset: CameraPresetId;
  autoTourActive: boolean;
  tourStopInfo: { label: string; subtitle: string } | null;
  dockExpanded: boolean;
  soundEnabled: boolean;
  hasPlan: boolean;
  isGenerating: boolean;
  onToggleDock: () => void;
  onToggleSound: () => void;
  onToggleAutoTour: () => void;
  onSelectCameraPreset: (preset: CameraPresetId) => void;
  onOpenBomboliView?: () => void;
  onSelectScenario: (id: Exclude<ScenarioId, 'inamhi_vivo'>) => void;
  onSelectWeatherDay: (dayIdx: number) => void;
  onUpdateConditions: (patch: Partial<SimulationConditions>) => void;
  onResetDefaultPoint: () => void;
  onOpenModal: (modal: Exclude<ActiveModalId, null>) => void;
  onOpenAndroidApp: () => void;
  onGenerateAndOpenPlan: () => void;
  autoShowcaseActive?: boolean;
  onToggleAutoShowcase?: () => void;
}

export function FloatingSimHud({
  conditions,
  targetScenarioId,
  hydrology,
  flood,
  weatherDays,
  liveWeather = null,
  useLiveWeatherAtmo = false,
  selectedWeatherDayIdx,
  isDefaultPoint,
  selectedPoint,
  route,
  cameraPreset,
  autoTourActive,
  tourStopInfo,
  dockExpanded,
  soundEnabled,
  hasPlan,
  isGenerating,
  onToggleDock,
  onToggleSound,
  onToggleAutoTour,
  onSelectCameraPreset,
  onOpenBomboliView,
  onSelectScenario,
  onSelectWeatherDay,
  onUpdateConditions,
  onResetDefaultPoint,
  onOpenModal,
  onOpenAndroidApp,
  onGenerateAndOpenPlan,
  autoShowcaseActive = false,
  onToggleAutoShowcase,
}: FloatingSimHudProps) {
  const displayRainMm = Math.round(conditions.rain24hMm);
  const isRaining = conditions.rain24hMm > 10;
  const [openMenu, setOpenMenu] = useState<'vistas' | 'menu' | null>(null);
  const [activeControlTab, setActiveControlTab] = useState<'rio' | 'clima' | 'ruta'>('rio');
  const topRightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (topRightRef.current && !topRightRef.current.contains(ev.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const activeCamera =
    CAMERA_OPTIONS.find((opt) => opt.id === cameraPreset) ?? CAMERA_OPTIONS[0];
  const ActiveCameraIcon = activeCamera.Icon;

  const glassSurface =
    'bg-white/70 backdrop-blur-2xl backdrop-saturate-[190%] border border-white/65 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(255,255,255,0.28)]';
  const glassPopover =
    'bg-white/82 backdrop-blur-2xl backdrop-saturate-[190%] border border-white/70 shadow-[0_20px_48px_-10px_rgba(15,23,42,0.26),inset_0_1px_0_rgba(255,255,255,0.92)]';

  return (
    <>
      {/* Centered Unified Floating iOS 27 Liquid Glass Top Navbar */}
      <header className="pointer-events-none absolute top-3.5 left-3 right-3 z-30 flex flex-col items-center gap-2">
        <div
          ref={topRightRef}
          className={`pointer-events-auto relative inline-flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full max-w-full ${glassSurface}`}
        >
          {/* Brand & Live Weather / Río Pove Stage */}
          <div className="flex items-center gap-2 pl-1 pr-1.5">
            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-b from-[#0A84FF] to-[#0066D6] text-white shadow-[0_4px_12px_rgba(0,122,255,0.32),inset_0_1px_0_rgba(255,255,255,0.4)] shrink-0">
              <Waves className="w-3.5 h-3.5 text-white" aria-hidden="true" />
            </div>
            <h1 className="font-display text-xs sm:text-[13.5px] font-semibold tracking-[-0.02em] text-[#0B1220] leading-none flex items-center gap-1.5 whitespace-nowrap">
              <span>Barrio Zaracay</span>
              <span className="text-slate-900/25 font-normal">·</span>
              <span className="text-[#0066D6]">Río Pove</span>
            </h1>
            <span className="hidden md:block h-4 w-px bg-slate-900/12" aria-hidden="true" />
            <div className="hidden md:flex items-center gap-2 text-[11.5px] font-mono-tabular text-slate-800 whitespace-nowrap">
              <span
                className="inline-flex items-center gap-1 font-sans font-medium text-[#0B1220]"
                title={
                  useLiveWeatherAtmo && liveWeather
                    ? `${liveWeather.weatherLabel} · Viento ${Math.round(liveWeather.windSpeedKmh)} km/h`
                    : undefined
                }
              >
                {isRaining ? (
                  <CloudRain className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
                ) : useLiveWeatherAtmo && liveWeather && !liveWeather.isDay ? (
                  <Moon className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                ) : useLiveWeatherAtmo && liveWeather && liveWeather.cloudCoverPct >= 60 ? (
                  <Cloud className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                )}
                {useLiveWeatherAtmo && liveWeather
                  ? `${Math.round(liveWeather.temperatureC)}°C · ${displayRainMm} mm`
                  : `${displayRainMm} mm`}
              </span>
              {useLiveWeatherAtmo && liveWeather && (
                <span
                  className="hidden 2xl:inline-flex items-center gap-1 text-slate-700 font-medium"
                  title={liveWeather.weatherLabel}
                >
                  <Wind className="w-3 h-3 text-slate-500" aria-hidden="true" />
                  {Math.round(liveWeather.windSpeedKmh)} km/h
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[#0066D6] font-semibold">
                <Droplets className="w-3 h-3" aria-hidden="true" />
                +{hydrology.riverRiseM.toFixed(2)} m
              </span>
            </div>
          </div>

          <span className="hidden sm:block h-4 w-px bg-slate-900/12" aria-hidden="true" />

          {/* Action Cluster: Tour + App y QR + Vistas + Sonido + Menú */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onToggleAutoTour();
                setOpenMenu(null);
              }}
              aria-pressed={autoTourActive}
              aria-label={autoTourActive ? 'Detener recorrido automático' : 'Iniciar recorrido automático'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.97] ${
                autoTourActive
                  ? 'bg-[#007AFF] text-white shadow-[0_4px_14px_rgba(0,122,255,0.34)] hover:bg-[#0066D6]'
                  : 'text-[#0B1220] hover:bg-white/70'
              }`}
            >
              {autoTourActive ? (
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 fill-current text-[#007AFF]" aria-hidden="true" />
              )}
              <span>{autoTourActive ? 'Pausar' : 'Tour'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenAndroidApp();
                setOpenMenu(null);
              }}
              aria-label="Abrir App móvil y códigos QR"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-[#007AFF]/14 text-[#0055B3] hover:bg-[#007AFF]/22 border border-[#007AFF]/20 transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.97]"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
              <span>App y QR</span>
            </button>

            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === 'vistas' ? null : 'vistas'))}
              aria-expanded={openMenu === 'vistas'}
              aria-haspopup="menu"
              aria-label="Vistas de cámara"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.97] ${
                openMenu === 'vistas'
                  ? 'bg-[#0B1220] text-white shadow-sm'
                  : 'text-[#0B1220] hover:bg-white/70'
              }`}
            >
              <ActiveCameraIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeCamera.label}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
              title={soundEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-all duration-150 cursor-pointer active:scale-[0.96] ${
                soundEnabled
                  ? 'bg-[#007AFF]/14 text-[#0066D6] border border-[#007AFF]/20 hover:bg-[#007AFF]/22'
                  : 'text-slate-700 hover:text-[#0B1220] hover:bg-white/70'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#007AFF]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === 'menu' ? null : 'menu'))}
              aria-expanded={openMenu === 'menu'}
              aria-haspopup="menu"
              aria-label="Abrir menú"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.97] ${
                openMenu === 'menu'
                  ? 'bg-[#0B1220] text-white shadow-sm'
                  : 'text-[#0B1220] hover:bg-white/70'
              }`}
            >
              <Menu className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Menú</span>
            </button>
          </div>

          {/* Vistas Liquid Glass Popover */}
          {openMenu === 'vistas' && (
            <div
              role="menu"
              aria-label="Vistas de cámara 3D"
              className={`absolute right-2 top-full mt-2 w-52 rounded-[22px] p-1.5 z-40 ${glassPopover}`}
            >
              {CAMERA_OPTIONS.map(({ id, label, Icon }) => {
                const isActive = cameraPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectCameraPreset(id);
                      setOpenMenu(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-2xl transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#007AFF] text-white font-semibold shadow-xs'
                        : 'text-[#0B1220] hover:bg-black/[0.06]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    {isActive && <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />}
                  </button>
                );
              })}
              {onOpenBomboliView && (
                <>
                  <div className="my-1 mx-2 border-t border-slate-900/10" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenBomboliView();
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-2xl text-emerald-800 hover:bg-emerald-500/12 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mountain className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Vista General</span>
                    </span>
                    <span className="text-[10.5px] text-emerald-700/80">Bombolí</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Herramientas / Menú Liquid Glass Popover */}
          {openMenu === 'menu' && (
            <div
              role="menu"
              aria-label="Herramientas del mapa 3D"
              className={`absolute right-2 top-full mt-2 w-60 rounded-[22px] p-1.5 z-40 space-y-0.5 ${glassPopover}`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenModal('clima');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#0B1220] hover:bg-black/[0.06] rounded-2xl transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
                  <span>Clima y parámetros</span>
                </span>
                <span className="text-[10.5px] font-medium text-slate-600">
                  {hydrology.inamhi.label}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onGenerateAndOpenPlan();
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#0B1220] hover:bg-black/[0.06] rounded-2xl transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{hasPlan ? 'Ver Plan de evacuación' : 'Plan de evacuación'}</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenAndroidApp();
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#0B1220] hover:bg-black/[0.06] rounded-2xl transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
                  <span>App Móvil (PWA y QR)</span>
                </span>
                <span className="text-[10.5px] font-medium text-emerald-700">PWA</span>
              </button>

              {onToggleAutoShowcase && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleAutoShowcase();
                    setOpenMenu(null);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold rounded-2xl transition-colors cursor-pointer ${
                    autoShowcaseActive
                      ? 'bg-[#007AFF] text-white'
                      : 'text-[#0B1220] hover:bg-black/[0.06]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {autoShowcaseActive ? (
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current text-[#007AFF]" aria-hidden="true" />
                    )}
                    <span>{autoShowcaseActive ? 'Detener recorrido guiado' : 'Recorrido guiado'}</span>
                  </span>
                </button>
              )}

              <div className="my-1 mx-2 border-t border-slate-900/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenModal('info');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-black/[0.06] rounded-2xl transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Metodología y fuentes</span>
              </button>
            </div>
          )}
        </div>

        {/* Floating Auto-Tour Landmark Caption in dark Liquid Glass */}
        {autoTourActive && tourStopInfo && !autoShowcaseActive && (
          <div
            data-testid="tour-caption"
            className="hidden md:flex pointer-events-auto items-center gap-2.5 px-4 py-1.5 bg-slate-950/55 backdrop-blur-2xl backdrop-saturate-[180%] text-white border border-white/25 rounded-full shadow-[0_12px_32px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.35)]"
          >
            <Navigation className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <div className="leading-tight">
              <p className="text-xs font-semibold text-white whitespace-nowrap">
                {tourStopInfo.label}
              </p>
              <p className="text-[10.5px] text-white/75 whitespace-nowrap max-w-[280px] truncate">
                {tourStopInfo.subtitle}
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Bottom-Right iOS 27 Liquid Glass Collapsible & Sectioned Controls Sheet */}
      <div className="pointer-events-none absolute bottom-4 right-4 z-30 flex flex-col items-end">
        {!dockExpanded ? (
          <button
            type="button"
            onClick={onToggleDock}
            className={`pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full text-xs font-semibold text-[#0B1220] hover:bg-white/85 active:scale-[0.97] transition-all duration-150 cursor-pointer ${glassSurface}`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
            <span>Controles</span>
            <span className="inline-flex items-center gap-1 text-[#0066D6] font-mono-tabular">
              <Waves className="w-3 h-3" aria-hidden="true" />
              +{hydrology.riverRiseM.toFixed(2)} m
            </span>
            <ChevronUp className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
          </button>
        ) : (
          <section
            aria-label="Controles del mapa 3D"
            className={`pointer-events-auto w-[min(352px,calc(100vw-2rem))] rounded-[28px] overflow-hidden ${glassSurface}`}
          >
            {/* Internal iOS 27 Segmented Liquid Glass Navbar */}
            <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2.5 border-b border-slate-900/[0.07]">
              <nav
                aria-label="Secciones de control"
                role="tablist"
                className="flex-1 grid grid-cols-3 gap-0.5 p-1 bg-slate-900/[0.07] rounded-full"
              >
                {(
                  [
                    { id: 'rio', label: 'Río', Icon: Waves },
                    { id: 'clima', label: 'Clima', Icon: CloudRain },
                    { id: 'ruta', label: 'Ruta', Icon: Route },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const isActive = activeControlTab === id;
                  const showFloodAlertDot = id === 'ruta' && route.isStartFlooded;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveControlTab(id)}
                      className={`relative inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-semibold rounded-full transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-white/95 text-[#0B1220] shadow-[0_2px_8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,1)]'
                          : 'text-slate-700 hover:text-[#0B1220]'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive
                            ? id === 'rio'
                              ? 'text-[#007AFF]'
                              : id === 'clima'
                                ? 'text-sky-600'
                                : 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                      {showFloodAlertDot && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={onToggleDock}
                aria-label="Ocultar controles"
                title="Ocultar controles"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/55 hover:bg-white/85 border border-white/60 text-slate-600 hover:text-[#0B1220] transition-colors shrink-0 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Section Body */}
            <div className="p-3.5">
              {/* TAB 1: Río Pove & Lluvia 24h */}
              {activeControlTab === 'rio' && (
                <div role="tabpanel" aria-label="Nivel del Río Pove" className="space-y-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11.5px] font-semibold tracking-[-0.01em] text-slate-700">
                        Nivel del Río Pove
                      </p>
                      <span className="text-[11px] font-semibold text-[#0066D6] font-mono-tabular">
                        {hydrology.inamhi.label} · +{hydrology.riverRiseM.toFixed(2)} m
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-0.5 p-1 bg-slate-900/[0.07] rounded-full">
                      {(['normal', 'nino_moderado', 'nino_fuerte'] as const).map((id) => {
                        const active = targetScenarioId === id;
                        const Icon =
                          id === 'normal'
                            ? Sun
                            : id === 'nino_moderado'
                              ? CloudRain
                              : CloudLightning;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onSelectScenario(id)}
                            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium rounded-full transition-all duration-150 whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-white/95 text-[#0B1220] shadow-[0_2px_8px_rgba(15,23,42,0.12)] font-semibold'
                                : 'text-slate-700 hover:text-[#0B1220]'
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                id === 'normal'
                                  ? 'text-amber-500'
                                  : id === 'nino_moderado'
                                    ? 'text-[#007AFF]'
                                    : 'text-rose-600'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{SCENARIO_PRESETS[id].shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/55 border border-white/70 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <label
                        htmlFor="dock-rain-slider"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0B1220]"
                      >
                        <Droplets className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
                        <span>Lluvia 24h</span>
                      </label>
                      <span className="font-mono-tabular font-bold text-[#0B1220]">
                        {displayRainMm} mm
                      </span>
                    </div>
                    <input
                      id="dock-rain-slider"
                      type="range"
                      min={0}
                      max={120}
                      step={1}
                      value={displayRainMm}
                      onChange={(e) =>
                        onUpdateConditions({
                          scenarioId: 'inamhi_vivo',
                          rain24hMm: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#007AFF] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-900/[0.07] text-[10.5px] font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Waves className="w-3 h-3 text-amber-800" aria-hidden="true" />
                      <span>Río Pove</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular">
                      <Building2 className="w-3 h-3 text-rose-600" aria-hidden="true" />
                      <span>
                        {flood.floodedPercent > 0
                          ? `${flood.floodedPercent.toFixed(0)}% ribera`
                          : 'Sin desborde'}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Navigation className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                      <span>Ruta segura</span>
                    </span>
                  </div>
                </div>
              )}

              {/* TAB 2: Pronóstico 72h INAMHI & Parámetros */}
              {activeControlTab === 'clima' && (
                <div role="tabpanel" aria-label="Pronóstico 72 horas INAMHI" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11.5px] font-semibold tracking-[-0.01em] text-slate-700">
                      Pronóstico 72h · INAMHI
                    </p>
                    {liveWeather && (
                      <span className="text-[11px] font-semibold text-[#0B1220] font-mono-tabular">
                        {Math.round(liveWeather.temperatureC)}°C · {Math.round(liveWeather.windSpeedKmh)} km/h
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {weatherDays.map((day, idx) => {
                      const isSelected =
                        selectedWeatherDayIdx === idx && conditions.scenarioId === 'inamhi_vivo';
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => onSelectWeatherDay(idx)}
                          className={`flex flex-col items-center gap-0.5 px-2 py-2.5 text-[11px] rounded-2xl border transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                            isSelected
                              ? 'border-[#007AFF]/50 bg-[#007AFF]/14 text-[#004A99] font-semibold shadow-xs'
                              : 'border-white/70 bg-white/55 text-[#0B1220] hover:bg-white/80'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-600">
                            <CalendarDays className="w-3 h-3 text-slate-500" aria-hidden="true" />
                            <span>{day.label.split(' ')[0]}</span>
                          </span>
                          <span className="font-mono-tabular font-bold text-[#0066D6]">
                            {day.precipitationMm.toFixed(0)} mm
                          </span>
                          <span className="text-[9.5px] text-slate-600 truncate max-w-full">
                            {day.inamhi.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenModal('clima')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11.5px] font-semibold text-[#0B1220] bg-white/65 hover:bg-white/90 border border-white/75 rounded-full transition-all duration-150 cursor-pointer active:scale-[0.98]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#007AFF]" aria-hidden="true" />
                    <span>Ajustar parámetros detallados</span>
                  </button>
                </div>
              )}

              {/* TAB 3: Ruta Segura y Plan de Evacuación */}
              {activeControlTab === 'ruta' && (
                <div role="tabpanel" aria-label="Ruta segura y evacuación" className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B1220] min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#007AFF] shrink-0" aria-hidden="true" />
                      <span className="truncate">{selectedPoint.label}</span>
                    </span>
                    {!isDefaultPoint && (
                      <button
                        type="button"
                        onClick={onResetDefaultPoint}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0066D6] hover:text-[#004A99] shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Ribera</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono-tabular">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        route.isStartFlooded ? 'text-rose-700' : 'text-emerald-800'
                      }`}
                    >
                      {route.isStartFlooded ? (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {route.isStartFlooded
                        ? `Inundado ${route.startDepthM.toFixed(2)} m`
                        : 'Zona seca'}
                    </span>
                    <span className="text-slate-900/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700">
                      <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                      <span>{route.distanceM} m · {route.walkMinutes} min</span>
                    </span>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-600/20 flex items-start gap-2 text-[11.5px]">
                    <Route className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-medium text-emerald-800">Punto seguro cercano</p>
                      <p className="font-semibold text-[#0B1220] truncate">
                        {route.targetShelter?.name ?? 'N/D'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onGenerateAndOpenPlan}
                    disabled={isGenerating}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] disabled:bg-[#007AFF]/50 rounded-full shadow-[0_8px_20px_rgba(0,122,255,0.34),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-150 active:scale-[0.98] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isGenerating ? 'Calculando plan...' : 'Generar Plan de Evacuación'}</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
