import {
  AlertTriangle,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  FileText,
  HardDrive,
  Info,
  Landmark,
  MapPin,
  Navigation,
  RotateCcw,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { WeatherDayForecast } from '../data/santoDomingoData';
import {
  HydrologySummary,
  SCENARIO_PRESETS,
  ScenarioId,
  SimulationConditions,
} from '../sim/inamhi';
import { FloodSimulationResult } from '../sim/hydrology';
import { EvacuationRouteResult } from '../sim/routing';
import { CameraPresetId } from './TerrainViewport3D';

export type ActiveModalId = 'clima' | 'plan' | 'drive' | 'info' | null;

const CAMERA_OPTIONS: { id: CameraPresetId; label: string; Icon: typeof Eye }[] = [
  { id: 'panoramica', label: 'Panorámica', Icon: Eye },
  { id: 'zaracay', label: 'Zaracay', Icon: Landmark },
  { id: 'municipio', label: 'Municipio', Icon: Building2 },
  { id: 'puente', label: 'Puente', Icon: Navigation },
  { id: 'cenital', label: 'Cenital', Icon: Compass },
];

interface FloatingSimHudProps {
  conditions: SimulationConditions;
  hydrology: HydrologySummary;
  flood: FloodSimulationResult;
  weatherDays: (WeatherDayForecast & { inamhi: HydrologySummary['inamhi'] })[];
  selectedWeatherDayIdx: number | null;
  isDefaultPoint: boolean;
  selectedPoint: { row: number; col: number; label: string };
  route: EvacuationRouteResult;
  cameraPreset: CameraPresetId;
  dockExpanded: boolean;
  soundEnabled: boolean;
  driveConnected: boolean;
  hasPlan: boolean;
  isGenerating: boolean;
  onToggleDock: () => void;
  onToggleSound: () => void;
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
  hydrology,
  flood,
  weatherDays,
  selectedWeatherDayIdx,
  isDefaultPoint,
  selectedPoint,
  route,
  cameraPreset,
  dockExpanded,
  soundEnabled,
  driveConnected,
  hasPlan,
  isGenerating,
  onToggleDock,
  onToggleSound,
  onSelectCameraPreset,
  onSelectScenario,
  onSelectWeatherDay,
  onUpdateConditions,
  onResetDefaultPoint,
  onOpenModal,
  onGenerateAndOpenPlan,
}: FloatingSimHudProps) {
  const isRaining = conditions.rain24hMm > 10;

  return (
    <>
      {/* Top Floating Bar inside 3D Simulator (zero backdrop-blur over WebGL) */}
      <header className="pointer-events-none absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 bg-white/95 border border-slate-200 rounded-xl shadow-md">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 text-white shrink-0">
            <Waves className="w-4 h-4 text-sky-300" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-sm font-bold text-slate-900 leading-tight flex items-center gap-1.5">
              <span>Barrio Zaracay</span>
              <span className="text-slate-300 font-normal">|</span>
              <span className="text-blue-700">Río Pove</span>
            </h1>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-600 font-mono-tabular mt-0.5">
              <span className="inline-flex items-center gap-1 font-sans font-semibold text-slate-800">
                {isRaining ? (
                  <CloudRain className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                )}
                {conditions.rain24hMm} mm
              </span>
              <span className="inline-flex items-center gap-1 text-slate-700">
                <Droplets className="w-3 h-3 text-blue-600" aria-hidden="true" />
                +{hydrology.riverRiseM.toFixed(2)} m
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 font-sans font-medium text-slate-700">
                <AlertTriangle className="w-3 h-3 text-amber-600" aria-hidden="true" />
                {hydrology.inamhi.label}
              </span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Camera presets */}
          <div
            className="hidden md:inline-flex items-center gap-1 p-1 bg-white/95 border border-slate-200 rounded-xl shadow-md"
            role="group"
            aria-label="Vistas de cámara 3D"
          >
            {CAMERA_OPTIONS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCameraPreset(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  cameraPreset === id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Sound + Modal Triggers */}
          <div className="inline-flex items-center gap-1 p-1 bg-white/95 border border-slate-200 rounded-xl shadow-md">
            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Silenciar sonido ambiental' : 'Activar sonido ambiental'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                soundEnabled
                  ? 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Sonido</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('clima')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Clima</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('plan')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                hasPlan
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>{hasPlan ? 'Ver Plan' : 'Plan'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('drive')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                driveConnected
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'text-slate-800 hover:bg-slate-100'
              }`}
            >
              <HardDrive
                className={`w-3.5 h-3.5 ${driveConnected ? 'text-emerald-700' : 'text-blue-700'}`}
                aria-hidden="true"
              />
              <span>Drive</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('info')}
              aria-label="Metodología y fuentes"
              className="inline-flex items-center justify-center p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Info className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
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
                +{hydrology.riverRiseM.toFixed(2)} m ({flood.floodedPercent.toFixed(1)}%)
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
                  const active = conditions.scenarioId === id;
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
                  value={conditions.rain24hMm}
                  onChange={(e) =>
                    onUpdateConditions({
                      scenarioId: 'inamhi_vivo',
                      rain24hMm: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <span className="text-xs font-mono-tabular font-semibold text-slate-900 w-12 text-right">
                  {conditions.rain24hMm}mm
                </span>
              </div>
            </div>

            {/* Mobile camera presets row */}
            <div className="flex md:hidden items-center gap-1 overflow-x-auto pb-0.5">
              {CAMERA_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectCameraPreset(id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap cursor-pointer ${
                    cameraPreset === id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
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
                    ? `Inundado ${route.startDepthM.toFixed(2)} m`
                    : 'Zona seca'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600 truncate">
                  <Route className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <strong className="text-slate-900">{route.targetShelter?.name ?? 'N/D'}</strong>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-500">
                    <span>({route.distanceM} m,</span>
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{route.walkMinutes} min)</span>
                  </span>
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
                    <span>Ruta segura</span>
                  </span>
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
