import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  CloudLightning,
  CloudRain,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  HardDrive,
  Info,
  LogOut,
  MapPin,
  Mountain,
  PhoneCall,
  RefreshCw,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Waves,
  X,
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
import { DriveFileItem } from '../services/googleDrive';
import { ActiveModalId } from './FloatingSimHud';

export interface EvacuationPlanData {
  urgencyLevel: 'ZONA_SEGURA' | 'PREVENTIVO' | 'EVACUACION_INMEDIATA' | string;
  summary: string;
  steps: string[];
  climateOutlook: string;
  safetyTip: string;
}

interface SimModalsProps {
  activeModal: ActiveModalId;
  onClose: () => void;
  conditions: SimulationConditions;
  hydrology: HydrologySummary;
  flood: FloodSimulationResult;
  weatherDays: (WeatherDayForecast & { inamhi: HydrologySummary['inamhi'] })[];
  weatherSource: 'live' | 'cache';
  selectedWeatherDayIdx: number | null;
  selectedLabel: string;
  selectedCoords: { lat: number; lon: number };
  route: EvacuationRouteResult;
  plan: EvacuationPlanData | null;
  error: string | null;
  isGenerating: boolean;
  driveConnected: boolean;
  driveUserName: string | null;
  driveUserEmail: string | null;
  driveFiles: DriveFileItem[];
  driveLoading: boolean;
  driveUploading: boolean;
  driveError: string | null;
  driveStatusMessage: string | null;
  onSelectScenario: (id: Exclude<ScenarioId, 'inamhi_vivo'>) => void;
  onSelectWeatherDay: (dayIdx: number) => void;
  onUpdateConditions: (patch: Partial<SimulationConditions>) => void;
  onGeneratePlan: () => void;
  onSignInDrive: () => void;
  onSignOutDrive: () => void;
  onRefreshDriveFiles: () => void;
  onSaveReportToDrive: () => void;
  onDeleteDriveFile: (fileId: string) => Promise<void>;
  onOpenDriveModal: () => void;
}

export function SimModals({
  activeModal,
  onClose,
  conditions,
  hydrology,
  flood,
  weatherDays,
  weatherSource,
  selectedWeatherDayIdx,
  selectedLabel,
  selectedCoords,
  route,
  plan,
  error,
  isGenerating,
  driveConnected,
  driveUserName,
  driveUserEmail,
  driveFiles,
  driveLoading,
  driveUploading,
  driveError,
  driveStatusMessage,
  onSelectScenario,
  onSelectWeatherDay,
  onUpdateConditions,
  onGeneratePlan,
  onSignInDrive,
  onSignOutDrive,
  onRefreshDriveFiles,
  onSaveReportToDrive,
  onDeleteDriveFile,
  onOpenDriveModal,
}: SimModalsProps) {
  const [pendingDeleteFile, setPendingDeleteFile] = useState<DriveFileItem | null>(null);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

  useEffect(() => {
    if (!activeModal) {
      setPendingDeleteFile(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const handleConfirmDeleteFile = async () => {
    if (!pendingDeleteFile) return;
    setIsDeletingFile(true);
    try {
      await onDeleteDriveFile(pendingDeleteFile.id);
      setPendingDeleteFile(null);
    } finally {
      setIsDeletingFile(false);
    }
  };

  const handleExportTxt = () => {
    if (!plan) return;
    const content = [
      'GEMELO DIGITAL DEL BARRIO - BARRIO ZARACAY Y RÍO POVE (SANTO DOMINGO)',
      `Ubicación evaluada: ${selectedLabel}`,
      `Alerta INAMHI: ${hydrology.inamhi.label} (${hydrology.inamhi.rangeLabel})`,
      `Nivel simulado del Río Pove: +${hydrology.riverRiseM.toFixed(2)} m`,
      `Refugio asignado: ${route.targetShelter?.name ?? 'N/D'} (${route.distanceM} m, ${route.walkMinutes} min a pie)`,
      '',
      `NIVEL DE URGENCIA: ${plan.urgencyLevel}`,
      plan.summary,
      '',
      'PASOS DE EVACUACIÓN:',
      ...plan.steps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `PRONÓSTICO PRÓXIMO: ${plan.climateOutlook}`,
      `RECOMENDACIÓN CLAVE: ${plan.safetyTip}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plan-evacuacion-zaracay-rio-pove.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const urgencyStyle =
    plan?.urgencyLevel === 'EVACUACION_INMEDIATA'
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : plan?.urgencyLevel === 'PREVENTIVO'
        ? 'text-amber-700 bg-amber-50 border-amber-200'
        : 'text-emerald-700 bg-emerald-50 border-emerald-200';

  const urgencyLabel =
    plan?.urgencyLevel === 'EVACUACION_INMEDIATA'
      ? 'Evacuación inmediata'
      : plan?.urgencyLevel === 'PREVENTIVO'
        ? 'Alerta preventiva'
        : 'Zona segura';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-4 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 text-blue-700 shrink-0">
              {activeModal === 'clima' && <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />}
              {activeModal === 'plan' && <FileText className="w-4 h-4 text-emerald-700" aria-hidden="true" />}
              {activeModal === 'drive' && <HardDrive className="w-4 h-4 text-blue-700" aria-hidden="true" />}
              {activeModal === 'info' && <Info className="w-4 h-4 text-slate-700" aria-hidden="true" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {activeModal === 'clima' && 'Condiciones INAMHI y Parámetros Hidrológicos'}
                {activeModal === 'plan' && 'Plan de Evacuación Personalizado'}
                {activeModal === 'drive' && 'Google Drive - Reportes de Barrio Zaracay'}
                {activeModal === 'info' && 'Metodología y Fuentes del Gemelo 3D'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                {activeModal === 'clima' &&
                  `Pronóstico Open-Meteo (${weatherSource === 'live' ? 'en vivo' : 'caché local'}) y escala Región Litoral`}
                {activeModal === 'plan' && (
                  <>
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {selectedLabel} ({selectedCoords.lat.toFixed(5)}, {selectedCoords.lon.toFixed(5)})
                    </span>
                  </>
                )}
                {activeModal === 'drive' &&
                  (driveConnected
                    ? `Conectado como ${driveUserEmail ?? driveUserName ?? 'cuenta de Google'}`
                    : 'Guarda y consulta tus planes de evacuación en tu Google Drive')}
                {activeModal === 'info' && 'Zona única calibrada: Barrio Zaracay y Ribera del Río Pove'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5">
          {activeModal === 'clima' && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Escenario Base</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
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
                        className={`inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm font-semibold'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{SCENARIO_PRESETS[id].shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  <span>Pronóstico 72h Santo Domingo</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {weatherDays.map((day, idx) => {
                    const isSelected =
                      selectedWeatherDayIdx === idx && conditions.scenarioId === 'inamhi_vivo';
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => onSelectWeatherDay(idx)}
                        className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-600">{day.label}</div>
                        <div className="text-sm font-bold font-mono-tabular text-slate-900 mt-0.5 flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                          <span>{day.precipitationMm.toFixed(1)} mm</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-1">
                          <span>Suelo {day.soilMoisturePct}%</span>
                          <span className="font-medium text-slate-700">
                            {day.inamhi.label.replace(' INAMHI', '')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${hydrology.inamhi.badgeClasses}`}>
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Nivel {hydrology.inamhi.label}
                  </span>
                  <span className="font-mono-tabular">{hydrology.inamhi.rangeLabel}</span>
                </div>
                <p className="leading-snug opacity-90">{hydrology.inamhi.advisory}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="modal-rain" className="font-medium text-slate-700">
                      Lluvia 24h (clima y lluvia 3D)
                    </label>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {conditions.rain24hMm} mm
                    </span>
                  </div>
                  <input
                    id="modal-rain"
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
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="modal-soil" className="font-medium text-slate-700">
                      Saturación suelo (C={hydrology.runoffCoeff.toFixed(2)})
                    </label>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {conditions.soilSaturationPct}%
                    </span>
                  </div>
                  <input
                    id="modal-soil"
                    type="range"
                    min={20}
                    max={95}
                    step={1}
                    value={conditions.soilSaturationPct}
                    onChange={(e) =>
                      onUpdateConditions({
                        scenarioId: 'inamhi_vivo',
                        soilSaturationPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="modal-blockage" className="font-medium text-slate-700">
                      Palizada en ductos
                    </label>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {conditions.culvertBlockagePct}%
                    </span>
                  </div>
                  <input
                    id="modal-blockage"
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={conditions.culvertBlockagePct}
                    onChange={(e) =>
                      onUpdateConditions({
                        scenarioId: 'inamhi_vivo',
                        culvertBlockagePct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="modal-upstream" className="font-medium text-slate-700">
                      Aporte estribaciones
                    </label>
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {conditions.upstreamInflowPct}%
                    </span>
                  </div>
                  <input
                    id="modal-upstream"
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={conditions.upstreamInflowPct}
                    onChange={(e) =>
                      onUpdateConditions({
                        scenarioId: 'inamhi_vivo',
                        upstreamInflowPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Waves className="w-3 h-3 text-blue-600" aria-hidden="true" />
                    Nivel cauce
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    +{hydrology.riverRiseM.toFixed(2)} m
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-600" aria-hidden="true" />
                    Área anegada
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    {flood.floodedPercent.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Mountain className="w-3 h-3 text-slate-600" aria-hidden="true" />
                    Máx. lámina
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    {flood.maxDepthM.toFixed(2)} m
                  </div>
                </div>
              </div>
            </>
          )}

          {activeModal === 'plan' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    Estado
                  </div>
                  <div
                    className={`font-semibold mt-0.5 ${
                      route.isStartFlooded ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {route.isStartFlooded
                      ? `Inundado (${route.startDepthM.toFixed(2)} m)`
                      : 'Zona seca'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Mountain className="w-3 h-3" aria-hidden="true" />
                    Cota DEM
                  </div>
                  <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                    {route.startElevationM.toFixed(1)} m s.n.m.
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                    Refugio asignado
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5 truncate">
                    {route.targetShelter?.name ?? 'Cota alta'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-700" aria-hidden="true" />
                    Ruta segura
                  </div>
                  <div className="font-mono-tabular font-semibold text-emerald-700 mt-0.5">
                    {route.distanceM} m ({route.walkMinutes} min)
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    Vías sugeridas:{' '}
                    <span className="font-medium text-slate-800">{route.streetsUsed.join(' → ')}</span>
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {plan && (
                    <button
                      type="button"
                      onClick={handleExportTxt}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Exportar .TXT</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={driveConnected ? onSaveReportToDrive : onOpenDriveModal}
                    disabled={driveUploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {driveUploading
                        ? 'Guardando...'
                        : driveConnected
                          ? 'Guardar en Drive'
                          : 'Conectar Drive'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onGeneratePlan}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isGenerating ? 'Generando plan...' : plan ? 'Actualizar Plan' : 'Generar Plan'}
                    </span>
                  </button>
                </div>
              </div>
              {driveStatusMessage && activeModal === 'plan' && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{driveStatusMessage}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 break-words"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {isGenerating && !plan && (
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600 flex items-center gap-2.5">
                  <Route className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>
                    Evaluando cota en Barrio Zaracay, lámina del Río Pove, condiciones INAMHI y ruta
                    peatonal más segura...
                  </span>
                </div>
              )}

              {plan && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border ${urgencyStyle}`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {urgencyLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-slate-600">
                        <Waves className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        {hydrology.inamhi.label} (+{hydrology.riverRiseM.toFixed(2)} m)
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">{plan.summary}</p>
                    <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside">
                      {plan.steps.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5">
                      <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <CloudRain className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        <span>Perspectiva INAMHI (48–72h)</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{plan.climateOutlook}</p>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5">
                      <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Acción de Autoprotección</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{plan.safetyTip}</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {activeModal === 'drive' && (
            <div className="space-y-4">
              {!driveConnected ? (
                <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
                    <HardDrive className="w-6 h-6 text-blue-700" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Conecta tu cuenta de Google Drive
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Guarda los reportes de simulación hidrológica y planes de evacuación del Barrio
                      Zaracay directamente en tu Google Drive y gestiona tus documentos guardados.
                    </p>
                  </div>

                  {/* Official Google-styled Sign in with Google button */}
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={onSignInDrive}
                      disabled={driveLoading}
                      className="inline-flex items-center gap-3 px-5 py-2.5 bg-white hover:bg-slate-50 active:bg-slate-100 text-[#1f1f1f] text-sm font-medium rounded-full border border-[#747775] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                      <span>{driveLoading ? 'Conectando...' : 'Sign in with Google'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">
                        {driveUserName ?? 'Cuenta de Google conectada'}
                      </div>
                      {driveUserEmail && <div className="text-slate-500">{driveUserEmail}</div>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onSaveReportToDrive}
                        disabled={driveUploading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {driveUploading ? 'Subiendo...' : 'Guardar reporte actual en Drive'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={onRefreshDriveFiles}
                        disabled={driveLoading}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Actualizar</span>
                      </button>
                      <button
                        type="button"
                        onClick={onSignOutDrive}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Salir</span>
                      </button>
                    </div>
                  </div>

                  {/* Explicit confirmation box before deleting a Drive file */}
                  {pendingDeleteFile && (
                    <div
                      role="alertdialog"
                      aria-label="Confirmar eliminación de archivo"
                      className="p-4 rounded-xl border border-rose-200 bg-rose-50 space-y-3"
                    >
                      <div className="flex items-start gap-2.5 text-xs text-rose-900">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <div className="font-semibold">Confirmar eliminación en Google Drive</div>
                          <p className="mt-0.5 text-rose-800">
                            ¿Eliminar definitivamente <strong>{pendingDeleteFile.name}</strong> de tu
                            Google Drive? Esta acción no se puede deshacer.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteFile(null)}
                          disabled={isDeletingFile}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmDeleteFile}
                          disabled={isDeletingFile}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 rounded-lg cursor-pointer"
                        >
                          {isDeletingFile ? 'Eliminando...' : 'Eliminar definitivamente'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Archivos recientes en Google Drive ({driveFiles.length})
                    </div>
                    {driveLoading ? (
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
                        Consultando archivos de Google Drive...
                      </div>
                    ) : driveFiles.length === 0 ? (
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
                        Aún no hay archivos recientes. Usa «Guardar reporte actual en Drive» para
                        respaldar el plan de evacuación de Barrio Zaracay.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                        {driveFiles.map((file) => (
                          <li
                            key={file.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-slate-50"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 truncate">{file.name}</div>
                              {file.modifiedTime && (
                                <div className="text-[11px] text-slate-500">
                                  Actualizado: {new Date(file.modifiedTime).toLocaleString('es-EC')}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {file.webViewLink && (
                                <a
                                  href={file.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Abrir ${file.name} en Google Drive`}
                                  className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setPendingDeleteFile(file)}
                                aria-label={`Eliminar ${file.name}`}
                                className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {driveStatusMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{driveStatusMessage}</span>
                </div>
              )}

              {driveError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 break-words"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{driveError}</span>
                </div>
              )}
            </div>
          )}

          {activeModal === 'info' && (
            <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Cartografía Real y Fidelidad Urbana</span>
                </h3>
                <p>
                  Ortofoto Esri World Imagery (Zoom 18) sobre elevaciones Copernicus DEM GLO-30 en
                  el corredor único del Barrio Zaracay (-0.2582° a -0.2513°, -79.1702° a -79.1606°),
                  con Edificio Municipal de Santo Domingo, Iglesia Matriz, Banco Pichincha, Parque y
                  Monumento a Joaquín Zaracay, Av. Quito, U.E. Marista Pío XII, nombres de calles
                  sobre el asfalto, semáforos sincronizados y puentes reales sobre el Río Pove.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Waves className="w-4 h-4 text-sky-700" aria-hidden="true" />
                  <span>Hidrología, Atmósfera y Respaldo en Drive</span>
                </h3>
                <p>
                  Propagación conectada desde el cauce del Río Pove modulada por lluvia 24h,
                  saturación del suelo, palizada en ductos y estribaciones. El cielo, sol, nubes
                  volumétricas, lluvia 3D, reflejos en asfalto mojado y el sonido ambiental responden
                  en tiempo real. Además puedes guardar tus planes en Google Drive.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-950 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                  <span>Uso preventivo y emergencias</span>
                </div>
                <p>
                  Herramienta de simulacro comunitario acoplada a la escala INAMHI Región Litoral y
                  Open-Meteo. En una emergencia real en Santo Domingo, comunícate con el{' '}
                  <strong>ECU 911</strong>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
