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
  Navigation,
  Play,
  RotateCcw,
  Route,
  ShieldCheck,
  SlidersHorizontal,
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

export type ActiveModalId = 'clima' | 'plan' | 'info' | 'prevencion' | null;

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
  onSelectScenario: (id: Exclude<ScenarioId, 'inamhi_vivo'>) => void;
  onSelectWeatherDay: (dayIdx: number) => void;
  onUpdateConditions: (patch: Partial<SimulationConditions>) => void;
  onResetDefaultPoint: () => void;
  onOpenModal: (modal: Exclude<ActiveModalId, null>) => void;
  onGenerateAndOpenPlan: () => void;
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
  onSelectScenario,
  onSelectWeatherDay,
  onUpdateConditions,
  onResetDefaultPoint,
  onOpenModal,
  onGenerateAndOpenPlan,
}: FloatingSimHudProps) {
  const displayRainMm = Math.round(conditions.rain24hMm);
  const isRaining = conditions.rain24hMm > 10;
  const [openMenu, setOpenMenu] = useState<'vistas' | 'menu' | null>(null);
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

  return (
    <>
      {/* Minimal Top Floating Bar (zero backdrop-blur over WebGL, maximized 3D view) */}
      <header className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2">
        {/* Compact single-row location & live river status pill */}
        <div className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 bg-white/95 border border-slate-200 rounded-xl shadow-sm">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white shrink-0">
            <Waves className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xs sm:text-sm font-bold text-slate-900 leading-none flex items-center gap-1.5 whitespace-nowrap">
            <span>Barrio Zaracay</span>
            <span className="text-slate-300 font-normal">|</span>
            <span className="text-blue-700">Río Pove</span>
          </h1>
          <span className="hidden sm:block h-3.5 w-px bg-slate-200" aria-hidden="true" />
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono-tabular text-slate-700 whitespace-nowrap">
            <span
              className="inline-flex items-center gap-1 font-sans font-semibold text-slate-800"
              title={
                useLiveWeatherAtmo && liveWeather
                  ? `${liveWeather.weatherLabel} · Viento ${Math.round(liveWeather.windSpeedKmh)} km/h`
                  : undefined
              }
            >
              {isRaining ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              ) : useLiveWeatherAtmo && liveWeather && !liveWeather.isDay ? (
                <Moon className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
              ) : useLiveWeatherAtmo && liveWeather && liveWeather.cloudCoverPct >= 60 ? (
                <Cloud className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              )}
              {useLiveWeatherAtmo && liveWeather
                ? `${Math.round(liveWeather.temperatureC)}°C · ${displayRainMm} mm`
                : `${displayRainMm} mm`}
            </span>
            {useLiveWeatherAtmo && liveWeather && (
              <span
                className="hidden 2xl:inline-flex items-center gap-1 text-slate-600 font-medium"
                title={liveWeather.weatherLabel}
              >
                <Wind className="w-3 h-3 text-slate-400" aria-hidden="true" />
                {Math.round(liveWeather.windSpeedKmh)} km/h
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
              <Droplets className="w-3 h-3" aria-hidden="true" />
              Tirante aprox. {hydrology.riverRiseM.toFixed(2)} m
            </span>
          </div>
        </div>

        {/* Floating Auto-Tour Landmark Caption (only visible while guided tour is running) */}
        {autoTourActive && tourStopInfo && (
          <div
            data-testid="tour-caption"
            className="hidden md:flex pointer-events-auto items-center gap-2 px-3 py-1.5 bg-slate-900/95 text-white border border-slate-700 rounded-xl shadow-md"
          >
            <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <div className="leading-tight">
              <p className="text-xs font-semibold text-white whitespace-nowrap">
                {tourStopInfo.label}
              </p>
              <p className="text-[10px] text-slate-300 whitespace-nowrap max-w-[260px] truncate">
                {tourStopInfo.subtitle}
              </p>
            </div>
          </div>
        )}

        {/* Clean top-right cluster: Auto Tour + Vistas dropdown + Sonido + Menú */}
        <div ref={topRightRef} className="pointer-events-auto relative flex items-center">
          <div className="inline-flex items-center gap-1 p-1 bg-white/95 border border-slate-200 rounded-xl shadow-sm">
            {/* Automatic Guided Tour toggle starting at Edificio Municipal */}
            <button
              type="button"
              onClick={() => {
                onToggleAutoTour();
                setOpenMenu(null);
              }}
              aria-pressed={autoTourActive}
              aria-label={autoTourActive ? 'Detener recorrido automático' : 'Iniciar recorrido automático'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                autoTourActive
                  ? 'bg-blue-700 text-white hover:bg-blue-800'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              {autoTourActive ? (
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 fill-current text-blue-700" aria-hidden="true" />
              )}
              <span>{autoTourActive ? 'Pausar' : 'Tour'}</span>
            </button>

            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

            {/* Vistas dropdown trigger */}
            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === 'vistas' ? null : 'vistas'))}
              aria-expanded={openMenu === 'vistas'}
              aria-haspopup="menu"
              aria-label="Vistas de cámara"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                openMenu === 'vistas'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              <ActiveCameraIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeCamera.label}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
            </button>

            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

            {/* Sound icon toggle */}
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
              title={soundEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
              className={`inline-flex items-center justify-center p-1.5 rounded-lg transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-sky-700" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Menú dropdown trigger */}
            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === 'menu' ? null : 'menu'))}
              aria-expanded={openMenu === 'menu'}
              aria-haspopup="menu"
              aria-label="Abrir menú"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                openMenu === 'menu'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Menu className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Menú</span>
            </button>
          </div>

          {/* Vistas Popover */}
          {openMenu === 'vistas' && (
            <div
              role="menu"
              aria-label="Vistas de cámara 3D"
              className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-40"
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
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    {isActive && <Check className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Herramientas / Menú Popover */}
          {openMenu === 'menu' && (
            <div
              role="menu"
              aria-label="Herramientas del simulador"
              className="absolute right-0 top-full mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-40 space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenModal('clima');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Clima y parámetros</span>
                </span>
                <span className="text-[10px] font-medium text-slate-500">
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
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{hasPlan ? 'Ver Plan de evacuación' : 'Plan de evacuación'}</span>
                </span>
              </button>

              <div className="my-1 border-t border-slate-100" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenModal('prevencion');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Centro de prevención</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onOpenModal('info');
                  setOpenMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Metodología y fuentes</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Bottom Collapsible Control Dock inside 3D Simulator */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-30 flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 bg-white/95 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ocultar controles</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Controles</span>
              <span className="inline-flex items-center gap-1 text-blue-700 font-mono-tabular">
                <Waves className="w-3 h-3" aria-hidden="true" />
                {hydrology.riverRiseM.toFixed(2)} m · {flood.floodedPercent.toFixed(1)}% visual
              </span>
            </>
          )}
        </button>

        {dockExpanded && (
          <section
            aria-label="Controles rápidos del simulador 3D"
            className="pointer-events-auto w-full max-w-5xl bg-white/95 border border-slate-200 rounded-xl shadow-lg p-3 space-y-2.5"
          >
            {/* Row 1: Scenarios + Open-Meteo 72h Quick Chips + Real-time Rain Slider */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 ${
                          id === 'normal'
                            ? 'text-amber-500'
                            : id === 'nino_moderado'
                              ? 'text-sky-600'
                              : 'text-rose-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{SCENARIO_PRESETS[id].shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* 72h Weather chips */}
              <div className="inline-flex items-center gap-1.5">
                {weatherDays.map((day, idx) => {
                  const isSelected =
                    selectedWeatherDayIdx === idx && conditions.scenarioId === 'inamhi_vivo';
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => onSelectWeatherDay(idx)}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <CalendarDays className="w-3 h-3 text-slate-400" aria-hidden="true" />
                      <span>{day.label.split(' ')[0]}</span>
                      <span className="font-mono-tabular font-semibold text-blue-700">
                        {day.precipitationMm.toFixed(0)}mm
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick real-time rain slider */}
              <div className="flex items-center gap-2 min-w-[180px] flex-1 max-w-[235px]">
                <label
                  htmlFor="dock-rain-slider"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 whitespace-nowrap"
                >
                  <Droplets className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  <span>Lluvia</span>
                </label>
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
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <span className="text-xs font-mono-tabular font-semibold text-slate-900 w-12 text-right">
                  {displayRainMm}mm
                </span>
              </div>
            </div>

            {/* Row 2: Selected Point Telemetry + Legend + Primary Plan CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900 truncate max-w-[230px]">
                  <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                  <span className="truncate">{selectedPoint.label}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold font-mono-tabular ${
                    route.isStartFlooded
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {route.isStartFlooded ? (
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  )}
                  {route.isStartFlooded
                    ? `Agua modelada ${route.startDepthM.toFixed(2)} m`
                    : 'Sin agua modelada'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                  <Route className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <strong className="text-slate-900">{route.targetShelter?.name ?? 'Ruta no verificada'}</strong>
                  {route.targetShelter && <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-500">
                    <span>({route.distanceM} m,</span>
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{route.walkMinutes} min)</span>
                  </span>}
                </span>
                {!isDefaultPoint && (
                  <button
                    type="button"
                    onClick={onResetDefaultPoint}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Ribera</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <div className="hidden lg:flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Waves className="w-3 h-3 text-teal-700" aria-hidden="true" />
                    <span>Río Pove</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-rose-600" aria-hidden="true" />
                    <span>Afectados</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Navigation className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                    <span>{route.targetShelter ? 'Ruta candidata' : 'Sin ruta verificada'}</span>
                  </span>
                  <span className="text-amber-800">Marcadores ámbar: sitios candidatos, no refugios confirmados</span>
                </div>

                <button
                  type="button"
                  onClick={onGenerateAndOpenPlan}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isGenerating ? 'Calculando plan...' : 'Generar Plan'}</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
