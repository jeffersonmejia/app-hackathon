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
  Info,
  MapPin,
  Mountain,
  PhoneCall,
  ListChecks,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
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
  weatherUpdatedAt: string | null;
  elevationStatus: 'loading' | 'copernicus' | 'offline';
  elevationUpdatedAt: string | null;
  selectedWeatherDayIdx: number | null;
  selectedLabel: string;
  selectedCoords: { lat: number; lon: number };
  route: EvacuationRouteResult;
  plan: EvacuationPlanData | null;
  error: string | null;
  isGenerating: boolean;
  onSelectScenario: (id: Exclude<ScenarioId, 'inamhi_vivo'>) => void;
  onSelectWeatherDay: (dayIdx: number) => void;
  onUpdateConditions: (patch: Partial<SimulationConditions>) => void;
  onGeneratePlan: () => void;
}

export function SimModals({
  activeModal,
  onClose,
  conditions,
  hydrology,
  flood,
  weatherDays,
  weatherSource,
  weatherUpdatedAt,
  elevationStatus,
  elevationUpdatedAt,
  selectedWeatherDayIdx,
  selectedLabel,
  selectedCoords,
  route,
  plan,
  error,
  isGenerating,
  onSelectScenario,
  onSelectWeatherDay,
  onUpdateConditions,
  onGeneratePlan,
}: SimModalsProps) {
  const readinessItems = [
    ['family-plan', 'Acordar con mi familia dónde reunirnos y cómo comunicarnos.'],
    ['safe-route', 'Identificar una ruta y un punto seguro con las autoridades locales.'],
    ['go-bag', 'Preparar agua, alimentos, linterna, radio, botiquín y medicinas necesarias.'],
    ['documents', 'Guardar documentos y contactos importantes en una funda protegida.'],
    ['drains', 'Mantener limpios los desagües cercanos sin ingresar al cauce ni exponerse.'],
    ['official-info', 'Consultar alertas oficiales antes de tomar decisiones de evacuación.'],
  ] as const;
  const [completedReadinessItems, setCompletedReadinessItems] = useState<string[]>(() => {
    try {
      const stored = window.localStorage.getItem('zaracay-readiness-checklist-v1');
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'zaracay-readiness-checklist-v1',
        JSON.stringify(completedReadinessItems),
      );
    } catch {
      // The checklist remains usable for this session when browser storage is unavailable.
    }
  }, [completedReadinessItems]);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const handleExportTxt = () => {
    if (!plan) return;
    const content = [
      'GEMELO DIGITAL DEL BARRIO - BARRIO ZARACAY Y RÍO POVE (SANTO DOMINGO)',
      `Ubicación evaluada: ${selectedLabel}`,
      `Rango de lluvia orientativo del prototipo: ${hydrology.inamhi.label} (${hydrology.inamhi.rangeLabel})`,
      `Tirante normal aproximado del cauce: ${hydrology.riverRiseM.toFixed(2)} m`,
      route.targetShelter && route.path.length > 0
        ? `Destino candidato (verificar con GAD/COE): ${route.targetShelter.name} (${route.distanceM} m, ${route.walkMinutes} min a pie)`
        : 'Ruta no verificada: confirmar destino y recorrido con COE/GAD; el prototipo no recomienda cruzar el río ni puentes.',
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
      ? 'Escenario: afectación alta'
      : plan?.urgencyLevel === 'PREVENTIVO'
        ? 'Escenario: precaución'
        : 'Escenario: sin agua modelada';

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
                {activeModal === 'info' && <Info className="w-4 h-4 text-slate-700" aria-hidden="true" />}
                {activeModal === 'prevencion' && <ListChecks className="w-4 h-4 text-blue-700" aria-hidden="true" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {activeModal === 'clima' && 'Condiciones INAMHI y Parámetros Hidrológicos'}
                {activeModal === 'plan' && 'Plan de Evacuación Personalizado'}
                {activeModal === 'info' && 'Metodología y Fuentes del Gemelo 3D'}
                {activeModal === 'prevencion' && 'Centro de Prevención · El Niño'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                {activeModal === 'clima' &&
                  `Pronóstico Open-Meteo (${weatherSource === 'live' ? 'en vivo' : 'caché local'}); rangos del prototipo, no alertas oficiales`}
                {activeModal === 'plan' && (
                  <>
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {selectedLabel} ({selectedCoords.lat.toFixed(5)}, {selectedCoords.lon.toFixed(5)})
                    </span>
                  </>
                )}
                {activeModal === 'prevencion' &&
                  'Fuentes oficiales, preparación familiar y riesgos por lluvias'}
                {activeModal === 'info' && 'Zona del prototipo: Barrio Zaracay y ribera del Río Pove'}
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
                <p className="leading-snug font-medium">
                  Categoría orientativa calculada por este prototipo; no es una alerta oficial del INAMHI.
                </p>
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
                    Tirante aprox.
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    {hydrology.riverRiseM.toFixed(2)} m
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-600" aria-hidden="true" />
                    Agua visible (prototipo)
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    {flood.floodedPercent.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Mountain className="w-3 h-3 text-slate-600" aria-hidden="true" />
                    Máx. lámina visual
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">
                    {flood.maxDepthM.toFixed(2)} m
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center bg-white border border-slate-200 rounded-xl p-3">
                <div>
                  <div className="text-[11px] text-slate-500">Escorrentía efectiva</div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">{hydrology.effectiveRainMm.toFixed(1)} mm</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Volumen estimado</div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">{hydrology.runoffVolumeM3.toLocaleString('es-EC')} m³</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Caudal pico aprox.</div>
                  <div className="text-sm font-bold font-mono-tabular text-slate-900">{hydrology.peakDischargeM3s.toFixed(2)} m³/s</div>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Método simplificado: lluvia efectiva por curva SCS-CN según saturación estimada; caudal y tirante por Manning; el agua se propaga conectada sobre el DEM. La lluvia horaria se toma del pronóstico cuando está disponible; el control manual supone lluvia uniforme en 24 h. El área usada es solo el corredor modelado, no la cuenca completa. Tipo de suelo/cobertura, ancho del cauce, rugosidad y obstrucciones no están medidos localmente, por lo que esto es un escenario educativo, no un pronóstico ni una alerta.
              </p>
              <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-900">
                La extensión y profundidad del agua que ves en 3D se amplifican intencionalmente para comunicar el impacto posible en el prototipo. Las rutas y el estado del punto seleccionado usan el cálculo hidrológico sin esa amplificación.
              </p>
            </>
          )}

          {activeModal === 'plan' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    Resultado del escenario
                  </div>
                  <div
                    className={`font-semibold mt-0.5 ${
                      route.isStartFlooded ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {route.isStartFlooded
                      ? `Agua modelada (${route.startDepthM.toFixed(2)} m)`
                      : 'Sin agua modelada'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Mountain className="w-3 h-3" aria-hidden="true" />
                    Cota del modelo
                  </div>
                  <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                    {route.startElevationM.toFixed(1)} m s.n.m.
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-700" aria-hidden="true" />
                    Destino candidato
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5 truncate">
                    {route.targetShelter?.name ?? 'Sin ruta candidata disponible'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-700" aria-hidden="true" />
                    Ruta candidata
                  </div>
                  <div className={`font-mono-tabular font-semibold mt-0.5 ${route.targetShelter ? 'text-slate-700' : 'text-rose-700'}`}>
                    {route.targetShelter ? `${route.distanceM} m (${route.walkMinutes} min)` : 'No calculable'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Route className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    {route.targetShelter ? 'Vías candidatas (verificar): ' : 'El modelo no recomienda cruzar puentes ni el río. Consulta la ruta oficial.'}{' '}
                    {route.targetShelter && <span className="font-medium text-slate-800">{route.streetsUsed.join(' → ')}</span>}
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
                    onClick={onGeneratePlan}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isGenerating ? 'Actualizando plan...' : plan ? 'Actualizar Plan' : 'Generar Plan'}
                    </span>
                  </button>
                </div>
              </div>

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
                        {hydrology.inamhi.label} (tirante aprox. {hydrology.riverRiseM.toFixed(2)} m)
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
                        <span>Perspectiva de lluvia (datos del escenario)</span>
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

          {activeModal === 'prevencion' && (
            <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
                <h3 className="font-semibold text-blue-950 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  Consulta primero las fuentes oficiales
                </h3>
                <p>
                  Esta app no recibe ni emite alertas oficiales automáticamente. Abre estos canales para
                  consultar el estado y la hora del último aviso antes de decidir una evacuación.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {[
                    ['Alertas meteorológicas e hidrológicas · INAMHI', 'https://servicios.inamhi.gob.ec/alertas/'],
                    ['Seguimiento de El Niño · INAMHI / ERFEN', 'https://servicios.inamhi.gob.ec/fenomeno-el-nino/'],
                    ['Eventos y SITREP · SNGR', 'https://www.gestionderiesgos.gob.ec/sitrep-eventos-de-lluvias-por-alerta-roja/'],
                    ['Visor y pronósticos · INAMHI', 'https://servicios.inamhi.gob.ec/'],
                  ].map(([label, href]) => (
                    <a
                      key={href}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 font-medium text-blue-800 hover:bg-blue-100"
                    >
                      <span>{label}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">Estado de datos utilizados</h3>
                  <span className="text-[11px] text-slate-500">
                    Pronóstico consultado:{' '}
                    {weatherUpdatedAt
                      ? new Intl.DateTimeFormat('es-EC', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: 'America/Guayaquil',
                        }).format(new Date(weatherUpdatedAt))
                      : 'hora no disponible'}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <strong>Pronóstico:</strong>{' '}
                    {weatherSource === 'live'
                      ? 'Open-Meteo en vivo para el punto de referencia; no equivale a una alerta oficial ni a un pluviómetro local.'
                      : 'caché de demostración; puede estar desactualizada.'}
                  </li>
                  <li>
                    <strong>Elevación:</strong>{' '}
                    {elevationStatus === 'copernicus'
                      ? `Copernicus GLO-90 vía Open-Meteo (aprox. 90 m); la interpolación de la malla no agrega detalle${elevationUpdatedAt ? `; consultado ${new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' }).format(new Date(elevationUpdatedAt))}` : ''}.`
                      : elevationStatus === 'loading'
                        ? 'cargando; el relieve mostrado temporalmente es de respaldo.'
                        : 'cuadrícula de respaldo sin verificación como medición real del barrio.'}
                  </li>
                  <li>
                    <strong>Resultado:</strong> la crecida, el área inundada y la ruta son escenarios calculados,
                    no pronósticos hidráulicos validados.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-emerald-950">Mi lista de preparación</h3>
                  <span className="text-[11px] font-semibold text-emerald-800">
                    {completedReadinessItems.filter((id) => readinessItems.some(([key]) => key === id)).length}/
                    {readinessItems.length} completadas
                  </span>
                </div>
                <p>
                  Las marcas se guardan en este navegador. No se envían a las autoridades ni reemplazan un plan familiar.
                </p>
                <div className="space-y-2 pt-1">
                  {readinessItems.map(([id, label]) => {
                    const checked = completedReadinessItems.includes(id);
                    return (
                      <label key={id} className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-white/80 p-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCompletedReadinessItems((previous) =>
                              checked ? previous.filter((item) => item !== id) : [...previous, id],
                            )
                          }
                          className="mt-0.5 accent-emerald-700"
                        />
                        <span className={checked ? 'text-slate-500 line-through' : 'text-slate-800'}>
                          {label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 space-y-2">
                  <h3 className="font-semibold text-sky-950">Inundación</h3>
                  <p>
                    Evita caminar, conducir o cruzar puentes con agua crecida. Aléjate de ríos y cables eléctricos
                    caídos. Sigue la ruta y las instrucciones emitidas por las autoridades.
                  </p>
                  <a className="inline-flex items-center gap-1 font-medium text-sky-800 underline" href="https://jovenes.gestionderiesgos.gob.ec/docs/plan-familiar/inundaciones.pdf" target="_blank" rel="noreferrer">
                    Guía oficial de inundaciones <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                  <h3 className="font-semibold text-amber-950">Deslizamientos y movimientos de masa</h3>
                  <p>
                    La app no calcula ni cartografía este peligro. La SNGR señala como signos posibles nuevas grietas,
                    deformaciones del terreno e inclinación de árboles o cercas. Aléjate de laderas inestables y avisa a las autoridades.
                  </p>
                  <a className="inline-flex items-center gap-1 font-medium text-amber-900 underline" href="https://www.gestionderiesgos.gob.ec/deslaves/" target="_blank" rel="noreferrer">
                    Guía oficial de deslaves <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950">
                <strong>Datos locales por validar:</strong> los refugios y rutas son candidatos cargados en el prototipo.
                Sus horarios, capacidad, accesibilidad y operación durante una emergencia deben confirmarse con el GAD/COE.
                El mapa no conoce cierres viales ni daños actuales. Emergencia: ECU 911.
              </div>
            </div>
          )}

          {activeModal === 'info' && (
            <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span>Representación urbana del prototipo</span>
                </h3>
                <p>
                  La escena representa un corredor del Barrio Zaracay (-0.258178° a -0.251311°,
                  -79.170227° a -79.160614°), con ortofoto estática, calles y puntos de interés
                  colocados en el prototipo. En línea se carga Copernicus GLO-90 vía Open-Meteo
                  (resolución aproximada de 90 m); la malla 48 × 48 interpola los datos y no agrega
                  resolución. Sin conexión se utiliza una cuadrícula de demostración no verificada.
                  Edificios, geometrías urbanas, recorridos, nombres y refugios son datos configurados
                  en el proyecto, no un catastro ni una red oficial actualizada.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Waves className="w-4 h-4 text-sky-700" aria-hidden="true" />
                  <span>Hidrología, Atmósfera y Plan de Evacuación</span>
                </h3>
                <p>
                  La inundación usa una propagación por celdas y una relación heurística entre lluvia,
                  saturación, obstrucción y aporte aguas arriba. Es un escenario ilustrativo, no un
                  modelo hidráulico calibrado con aforos o mediciones locales. Las categorías de lluvia
                  son rangos orientativos del prototipo, no alertas oficiales. Lluvia 3D, nubes, agua,
                  tráfico, árboles y puentes reaccionan visualmente al escenario.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-950 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                  <span>Uso preventivo y emergencias</span>
                </div>
                <p>
                  Herramienta de simulacro comunitario con rangos de lluvia de referencia para el Litoral y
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
