import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CACHED_WEATHER_FORECAST,
  LiveCurrentWeather,
  SHELTERS,
  WeatherDayForecast,
  ZARACAY_DEFAULT_POINT,
} from './data/santoDomingoData';
import {
  SCENARIO_PRESETS,
  ScenarioId,
  SimulationConditions,
  buildConditionsFromWeatherDay,
  classifyInamhiLitoral,
  computeHydrologySummary,
} from './sim/inamhi';
import {
  buildSantoDomingoTerrain,
  estimateHydraulicGeometry,
  getScenarioFloodResult,
  gridToLatLon,
  latLonToGrid,
  runBathtubFloodFill,
} from './sim/hydrology';
import { findSafeEvacuationRoute } from './sim/routing';
import { ZaracayAmbientAudio } from './sim/ambientAudio';
import { stepProgressiveConditions } from './sim/floodPhysics';
import { AUTO_TOUR_STOPS } from './sim/cameraTour';
import { CameraPresetId, TerrainViewport3D } from './components/TerrainViewport3D';
import { ActiveModalId, FloatingSimHud } from './components/FloatingSimHud';
import { EvacuationPlanData, SimModals } from './components/SimModals';
import { HomeScreen } from './components/HomeScreen';
import { WeatherMonitor } from './components/WeatherMonitor';

type WeatherDayWithInamhi = WeatherDayForecast & {
  inamhi: ReturnType<typeof classifyInamhiLitoral>;
};

type AppView = 'home' | 'monitor' | 'simulator';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  if (view === 'monitor') {
    return <WeatherMonitor onHome={() => setView('home')} onSimulator={() => setView('simulator')} />;
  }
  if (view === 'simulator') {
    return <SimulatorModule onHome={() => setView('home')} />;
  }
  return <HomeScreen onMonitor={() => setView('monitor')} onSimulator={() => setView('simulator')} />;
}

function SimulatorModule({ onHome }: { onHome: () => void }) {
  const [terrain, setTerrain] = useState(() => buildSantoDomingoTerrain());
  const [elevationStatus, setElevationStatus] = useState<'loading' | 'copernicus' | 'offline'>(
    'loading',
  );
  const [elevationUpdatedAt, setElevationUpdatedAt] = useState<string | null>(null);

  const [conditions, setConditions] = useState<SimulationConditions>(
    SCENARIO_PRESETS.normal.conditions,
  );
  const [targetConditions, setTargetConditions] = useState<SimulationConditions>(
    SCENARIO_PRESETS.normal.conditions,
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('panoramica');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [autoTourActive, setAutoTourActive] = useState(false);
  const [tourStopInfo, setTourStopInfo] = useState<{ label: string; subtitle: string } | null>(
    null,
  );
  const [activeModal, setActiveModal] = useState<ActiveModalId>(null);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const audioRef = useRef<ZaracayAmbientAudio | null>(null);
  const cameraZoneRef = useRef<{ x: number; z: number }>({ x: 0, z: -0.5 });
  const latestAudioStateRef = useRef({ rain24hMm: conditions.rain24hMm, riverRiseM: 0.93 });

  const [weatherDays, setWeatherDays] = useState<WeatherDayWithInamhi[]>(() =>
    CACHED_WEATHER_FORECAST.map((d) => ({
      ...d,
      inamhi: classifyInamhiLitoral(d.precipitationMm),
    })),
  );
  const [liveWeather, setLiveWeather] = useState<LiveCurrentWeather | null>(null);
  const [useLiveWeatherAtmo, setUseLiveWeatherAtmo] = useState(true);
  const [weatherSource, setWeatherSource] = useState<'live' | 'cache'>('cache');
  const [weatherUpdatedAt, setWeatherUpdatedAt] = useState<string | null>(null);
  const [selectedWeatherDayIdx, setSelectedWeatherDayIdx] = useState<number | null>(0);
  const userOverrodeWeatherRef = useRef(false);

  const defaultCell = useMemo(
    () => latLonToGrid(ZARACAY_DEFAULT_POINT.lat, ZARACAY_DEFAULT_POINT.lon, terrain.bounds),
    [terrain.bounds],
  );
  const [isDefaultPoint, setIsDefaultPoint] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState({
    row: defaultCell.row,
    col: defaultCell.col,
    lat: ZARACAY_DEFAULT_POINT.lat,
    lon: ZARACAY_DEFAULT_POINT.lon,
    label: ZARACAY_DEFAULT_POINT.name,
  });

  const [evacuationPlan, setEvacuationPlan] = useState<EvacuationPlanData | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const audio = new ZaracayAmbientAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/weather')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Weather fetch failed'))))
      .then(
        (data: {
          source?: 'live' | 'cache';
          current?: LiveCurrentWeather;
          days?: WeatherDayWithInamhi[];
          updatedAt?: string;
        }) => {
          if (!active || !data.days || data.days.length === 0) return;
          setWeatherDays(data.days);
          setWeatherSource(data.source ?? 'cache');
          setWeatherUpdatedAt(data.updatedAt ?? null);
          const hasLiveWeather = data.source === 'live' && Boolean(data.current);
          setLiveWeather(hasLiveWeather ? data.current! : null);
          setUseLiveWeatherAtmo(hasLiveWeather);

          // Only apply current weather to the simulation when the upstream source is live.
          if (hasLiveWeather && !userOverrodeWeatherRef.current) {
            const today = data.days[0];
            const liveRainMmHr = data.current!.precipitationMmHr;
            const effectiveRain24h =
              liveRainMmHr >= 0.2
                ? Math.max(today.precipitationMm, Math.min(85, 16 + liveRainMmHr * 6))
                : today.precipitationMm;
            const liveTodayConditions = buildConditionsFromWeatherDay(
              effectiveRain24h,
              today.soilMoisturePct,
              12,
              14,
              today.hourlyPrecipitationMm,
            );
            setConditions(liveTodayConditions);
            setTargetConditions(liveTodayConditions);
            setSelectedWeatherDayIdx(0);
          }
        },
      )
      .catch(() => {
        // Keep pre-cached forecast silently
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/elevation')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Elevation fetch failed'))))
      .then((data: { rows?: number; cols?: number; elevations?: number[]; fetchedAt?: string }) => {
        if (
          !active ||
          data.rows !== 24 ||
          data.cols !== 24 ||
          !Array.isArray(data.elevations) ||
          data.elevations.length !== 24 * 24 ||
          data.elevations.some((value) => !Number.isFinite(value))
        ) {
          if (active) setElevationStatus('offline');
          return;
        }
        setTerrain(
          buildSantoDomingoTerrain(
            data as { rows: number; cols: number; elevations: number[] },
          ),
        );
        setElevationUpdatedAt(data.fetchedAt ?? null);
        setElevationStatus('copernicus');
      })
      .catch(() => {
        if (active) setElevationStatus('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  const isRampingScenario =
    Math.abs(conditions.rain24hMm - targetConditions.rain24hMm) >= 0.05 ||
    Math.abs(conditions.soilSaturationPct - targetConditions.soilSaturationPct) >= 0.05 ||
    Math.abs(conditions.culvertBlockagePct - targetConditions.culvertBlockagePct) >= 0.05 ||
    Math.abs(conditions.upstreamInflowPct - targetConditions.upstreamInflowPct) >= 0.05;

  // Smoothly ramp precipitation, soil saturation, culvert blockage, and river surge over ~4.5s
  useEffect(() => {
    if (!isRampingScenario) return;
    let lastTickMs = performance.now();
    const timerId = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.2, Math.max(0.02, (now - lastTickMs) / 1000));
      lastTickMs = now;
      setConditions((prev) => {
        const { next } = stepProgressiveConditions(prev, targetConditions, dtSec, 4.5);
        return next;
      });
    }, 100);
    return () => window.clearInterval(timerId);
  }, [isRampingScenario, targetConditions]);

  const hydraulicGeometry = useMemo(() => estimateHydraulicGeometry(terrain), [terrain]);
  const hydrology = useMemo(
    () => computeHydrologySummary(conditions, hydraulicGeometry),
    [conditions, hydraulicGeometry],
  );
  // Quantize intermediate river stage steps during progressive storm ramps for smooth flood expansion without frame drops
  const floodQueryRiseM = isRampingScenario
    ? Math.round(hydrology.riverRiseM * 16) / 16
    : hydrology.riverRiseM;

  const hydraulicFlood = useMemo(() => {
    const cacheKey =
      !isRampingScenario && conditions.scenarioId !== 'inamhi_vivo'
        ? conditions.scenarioId
        : undefined;
    return getScenarioFloodResult(terrain, floodQueryRiseM, cacheKey, hydraulicGeometry);
  }, [terrain, hydraulicGeometry, conditions.scenarioId, floodQueryRiseM, isRampingScenario]);

  // The hackathon view deliberately amplifies overbank water for visual storytelling.
  // Hydrology values and route assessment continue to use the unamplified result above.
  const prototypeDisplayStageM = useMemo(() => {
    const physicalStage = hydrology.riverRiseM;
    const rain = conditions.rain24hMm;
    const visualSurge = rain <= 10
      ? 0
      : rain <= 38
        ? ((rain - 10) / 28) * 1.5
        : rain <= 86
          ? 1.5 + ((rain - 38) / 48) * 2.3
          : Math.min(2.8 + ((rain - 86) / 54) * 2.2, 5);
    return Math.min(6, Math.max(physicalStage, physicalStage * 3 + visualSurge));
  }, [conditions.rain24hMm, hydrology.riverRiseM]);

  latestAudioStateRef.current = {
    rain24hMm: conditions.rain24hMm,
    riverRiseM: prototypeDisplayStageM,
  };

  useEffect(() => {
    audioRef.current?.update({
      rain24hMm: conditions.rain24hMm,
      riverRiseM: prototypeDisplayStageM,
      cameraPos: cameraZoneRef.current,
    });
  }, [conditions.rain24hMm, prototypeDisplayStageM]);

  const flood = useMemo(
    () => runBathtubFloodFill(terrain, prototypeDisplayStageM),
    [terrain, prototypeDisplayStageM],
  );

  const route = useMemo(
    () =>
      findSafeEvacuationRoute(
        terrain,
        hydraulicFlood,
        selectedPoint.row,
        selectedPoint.col,
        SHELTERS,
      ),
    [terrain, hydraulicFlood, selectedPoint.row, selectedPoint.col],
  );

  const handleToggleSound = () => {
    const next = !soundEnabled;
    const actual = audioRef.current?.setEnabled(next) ?? false;
    setSoundEnabled(actual);
    if (actual) {
      audioRef.current?.update({
        rain24hMm: conditions.rain24hMm,
        riverRiseM: prototypeDisplayStageM,
        cameraPos: cameraZoneRef.current,
      });
    }
  };

  const handleSelectScenario = (id: Exclude<ScenarioId, 'inamhi_vivo'>) => {
    userOverrodeWeatherRef.current = true;
    setUseLiveWeatherAtmo(false);
    const nextTarget = SCENARIO_PRESETS[id].conditions;
    setTargetConditions(nextTarget);
    setConditions((prev) => ({ ...prev, scenarioId: id }));
    setSelectedWeatherDayIdx(null);
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleSelectWeatherDay = (dayIdx: number) => {
    const day = weatherDays[dayIdx];
    if (!day) return;
    userOverrodeWeatherRef.current = true;
    setUseLiveWeatherAtmo(dayIdx === 0 && Boolean(liveWeather));
    setSelectedWeatherDayIdx(dayIdx);
    const liveRainBoost =
      dayIdx === 0 && liveWeather && liveWeather.precipitationMmHr >= 0.2
        ? Math.max(day.precipitationMm, Math.min(85, 16 + liveWeather.precipitationMmHr * 6))
        : day.precipitationMm;
    const nextTarget = buildConditionsFromWeatherDay(
      liveRainBoost,
      day.soilMoisturePct,
      targetConditions.culvertBlockagePct,
      targetConditions.upstreamInflowPct,
      day.hourlyPrecipitationMm,
    );
    setTargetConditions(nextTarget);
    setConditions((prev) => ({ ...prev, scenarioId: 'inamhi_vivo' }));
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleUpdateConditions = (patch: Partial<SimulationConditions>) => {
    userOverrodeWeatherRef.current = true;
    setConditions((prev) => {
      const merged = { ...prev, ...patch };
      setTargetConditions(merged);
      return merged;
    });
    setSelectedWeatherDayIdx(null);
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleResetDefaultPoint = () => {
    setIsDefaultPoint(true);
    setSelectedPoint({
      row: defaultCell.row,
      col: defaultCell.col,
      lat: ZARACAY_DEFAULT_POINT.lat,
      lon: ZARACAY_DEFAULT_POINT.lon,
      label: ZARACAY_DEFAULT_POINT.name,
    });
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleSelectCell = (row: number, col: number) => {
    const { lat, lon } = gridToLatLon(row, col, terrain.bounds);
    const street = terrain.streetNames[row * terrain.cols + col];
    setIsDefaultPoint(false);
    setSelectedPoint({
      row,
      col,
      lat,
      lon,
      label: street ? `${street}` : `Zaracay (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
    });
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleSelectCameraPreset = (preset: CameraPresetId) => {
    setAutoTourActive(false);
    setTourStopInfo(null);
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleToggleAutoTour = () => {
    setAutoTourActive((prev) => {
      const next = !prev;
      if (next) {
        const firstStop = AUTO_TOUR_STOPS[0];
        setTourStopInfo({ label: firstStop.label, subtitle: firstStop.subtitle });
      } else {
        setTourStopInfo(null);
      }
      return next;
    });
  };

  const buildInstantEvacuationPlan = (scenarioLabel: string): EvacuationPlanData => {
    const routeAvailable = Boolean(route.targetShelter && route.path.length > 0);
    const shelterName = route.targetShelter?.name ?? 'destino por confirmar con las autoridades';
    const mainStreets = route.streetsUsed.length > 0 ? route.streetsUsed.join(' → ') : '';
    const urgencyLevel: EvacuationPlanData['urgencyLevel'] =
      !routeAvailable
        ? route.startDepthM >= 0.45
          ? 'EVACUACION_INMEDIATA'
          : 'PREVENTIVO'
        : route.startDepthM >= 0.45
        ? 'EVACUACION_INMEDIATA'
        : route.startDepthM >= 0.15 || hydrology.riverRiseM >= 2.2
          ? 'PREVENTIVO'
          : 'ZONA_SEGURA';

    const summary = !routeAvailable
      ? `El modelo no puede verificar una ruta peatonal segura desde ${selectedPoint.label} bajo ${scenarioLabel}. No cruces puentes ni el cauce por indicación del prototipo. Consulta la ruta de evacuación oficial con el COE/GAD y llama al ECU 911 ante peligro inmediato.`
      : route.startDepthM >= 0.15
        ? `El escenario muestra ${route.startDepthM.toFixed(2)} m de agua en ${selectedPoint.label}. El modelo encuentra una ruta candidata por ${mainStreets} hacia ${shelterName} (${route.distanceM} m; ${route.walkMinutes} min), pero no valida en terreno el estado de calles, puentes o destino. Sigue la indicación oficial de evacuación.`
        : `El escenario muestra ${selectedPoint.label} sin agua modelada (${route.startElevationM.toFixed(1)} m s.n.m.; tirante estimado del cauce ${hydrology.riverRiseM.toFixed(2)} m). Esto no confirma seguridad. Si las autoridades ordenan evacuar, considera la ruta candidata por ${mainStreets} hacia ${shelterName} (${route.walkMinutes} min) solo tras verificarla localmente.`;

    const steps = !routeAvailable
      ? [
          'No uses como destino un marcador del prototipo: son sitios candidatos, no refugios confirmados.',
          'No cruces puentes, el río ni calles inundadas; busca indicaciones del COE/GAD en un lugar protegido.',
          'Si hay agua subiendo, daños visibles o peligro inmediato, aléjate del cauce y llama al ECU 911.',
        ]
      : urgencyLevel === 'ZONA_SEGURA'
        ? [
            `Mantén preparada tu mochila de emergencia y vigila el cauce del Río Pove y los boletines INAMHI (${hydrology.inamhi.label}).`,
            `Reconoce la ruta candidata por ${mainStreets}; confirma que esté habilitada con las autoridades.`,
            `Si las autoridades ordenan evacuar, dirígete hacia ${shelterName} solo después de verificar la ruta y el destino.`,
          ]
        : [
            `Corta la energía eléctrica y el gas de tu vivienda y toma documentos personales, agua y linterna.`,
            `Si se dispone evacuar, usa solo una ruta confirmada por las autoridades; no cruces puentes o agua en movimiento.`,
            `El destino del modelo es candidato, no refugio confirmado: ${shelterName}.`,
            `Reporta novedades al ECU 911 y espera confirmación oficial del GAD Municipal de Santo Domingo antes de retornar.`,
          ];

    const climateOutlook = `Rango orientativo del prototipo (${hydrology.inamhi.rangeLabel}): ${conditions.rain24hMm} mm en 24h, saturación de suelo ${conditions.soilSaturationPct}% y obstrucción en ductos del ${conditions.culvertBlockagePct}%. Verifica alertas vigentes en INAMHI.`;
    const safetyTip =
      'Nunca intentes cruzar el Río Pove ni calles con agua por encima de los tobillos; ante cualquier emergencia en Santo Domingo llama de inmediato al ECU 911.';

    return {
      urgencyLevel,
      summary,
      steps,
      climateOutlook,
      safetyTip,
    };
  };

  const handleGeneratePlan = async () => {
    setActiveModal('plan');
    setPlanError(null);

    const scenarioLabel =
      conditions.scenarioId === 'inamhi_vivo'
        ? selectedWeatherDayIdx !== null
          ? `Pronóstico INAMHI (${weatherDays[selectedWeatherDayIdx]?.label})`
          : 'Condiciones Hidrometeorológicas Personalizadas'
        : SCENARIO_PRESETS[conditions.scenarioId].label;

    // Show accurate visual evacuation plan immediately on screen (no waiting or Drive required)
    setEvacuationPlan(buildInstantEvacuationPlan(scenarioLabel));
    if (!route.targetShelter || route.path.length === 0) {
      setIsGenerating(false);
      return;
    }
    setIsGenerating(true);

    const upcomingSummary = weatherDays
      .map((d) => `${d.label}: ${d.precipitationMm.toFixed(1)} mm (${d.inamhi.label})`)
      .join(' | ');

    try {
      const response = await fetch('/api/evacuation-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationLabel: selectedPoint.label,
          lat: selectedPoint.lat,
          lon: selectedPoint.lon,
          elevationM: route.startElevationM,
          depthM: route.startDepthM,
          scenarioLabel,
          riverRiseM: hydrology.riverRiseM,
          inamhiLabel: hydrology.inamhi.label,
          rain24hMm: conditions.rain24hMm,
          soilSaturationPct: conditions.soilSaturationPct,
          culvertBlockagePct: conditions.culvertBlockagePct,
          shelterName: route.targetShelter?.name ?? 'Sin destino verificado',
          shelterAddress: route.targetShelter?.addressNote ?? 'Santo Domingo',
          distanceM: route.distanceM,
          walkMinutes: route.walkMinutes,
          streetsUsed: route.streetsUsed,
          upcomingSummary,
        }),
      });

      const payload = (await response.json()) as {
        plan?: EvacuationPlanData;
      };

      if (response.ok && payload.plan) {
        setEvacuationPlan(payload.plan);
      }
    } catch {
      // Keep the instant hydrologic evacuation plan displayed cleanly on screen
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main
      id="simulador"
      data-scenario={targetConditions.scenarioId}
      data-river-rise={prototypeDisplayStageM.toFixed(2)}
      data-rain-mm={Math.round(conditions.rain24hMm)}
      data-ramping={isRampingScenario ? 'true' : 'false'}
      data-auto-tour={autoTourActive ? 'true' : 'false'}
      data-camera-preset={cameraPreset}
      data-sound-enabled={soundEnabled ? 'true' : 'false'}
      className="relative w-screen h-screen overflow-hidden bg-slate-900 select-none"
    >
      <button
        type="button"
        onClick={onHome}
        className="absolute top-3 right-3 z-40 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow hover:bg-white"
      >
        Inicio
      </button>
      <TerrainViewport3D
        terrain={terrain}
        flood={flood}
        riverRiseM={prototypeDisplayStageM}
        rain24hMm={conditions.rain24hMm}
        liveWeather={liveWeather}
        useLiveWeatherAtmo={useLiveWeatherAtmo}
        shelters={SHELTERS}
        selectedPoint={selectedPoint}
        route={route}
        onSelectCell={handleSelectCell}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        autoTourActive={autoTourActive}
        onStopAutoTour={() => {
          setAutoTourActive(false);
          setTourStopInfo(null);
        }}
        onTourStopChange={(stop) => {
          setTourStopInfo({ label: stop.label, subtitle: stop.subtitle });
        }}
        onCameraZoneChange={(pos) => {
          cameraZoneRef.current = pos;
          audioRef.current?.update({
            rain24hMm: latestAudioStateRef.current.rain24hMm,
            riverRiseM: latestAudioStateRef.current.riverRiseM,
            cameraPos: pos,
          });
        }}
        onThunderStrike={(intensity, delaySec) => {
          audioRef.current?.triggerThunderStrike(intensity, delaySec);
        }}
      />

      <div className="hidden lg:flex items-center absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/85 px-3 py-1.5 text-[11px] font-medium text-white/85 shadow-sm whitespace-nowrap">
        {elevationStatus === 'loading'
          ? 'Cargando elevación Copernicus…'
          : elevationStatus === 'copernicus'
            ? `Copernicus GLO-90 · ${terrain.minElevation.toFixed(0)}–${terrain.maxElevation.toFixed(0)} m s. n. m.`
            : 'Altitud aproximada · sin conexión'}
        {elevationStatus === 'copernicus' && (
          <a
            className="ml-2 text-cyan-300 underline underline-offset-2"
            href="https://open-meteo.com/en/docs/elevation-api"
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
          >
            fuente
          </a>
        )}
      </div>

      <FloatingSimHud
        conditions={conditions}
        targetScenarioId={targetConditions.scenarioId}
        hydrology={hydrology}
        flood={flood}
        weatherDays={weatherDays}
        liveWeather={liveWeather}
        useLiveWeatherAtmo={useLiveWeatherAtmo}
        selectedWeatherDayIdx={selectedWeatherDayIdx}
        isDefaultPoint={isDefaultPoint}
        selectedPoint={selectedPoint}
        route={route}
        cameraPreset={cameraPreset}
        autoTourActive={autoTourActive}
        tourStopInfo={tourStopInfo}
        dockExpanded={dockExpanded}
        soundEnabled={soundEnabled}
        hasPlan={Boolean(evacuationPlan)}
        isGenerating={isGenerating}
        onToggleDock={() => setDockExpanded((v) => !v)}
        onToggleSound={handleToggleSound}
        onToggleAutoTour={handleToggleAutoTour}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectScenario={handleSelectScenario}
        onSelectWeatherDay={handleSelectWeatherDay}
        onUpdateConditions={handleUpdateConditions}
        onResetDefaultPoint={handleResetDefaultPoint}
        onOpenModal={(m) => setActiveModal(m)}
        onGenerateAndOpenPlan={handleGeneratePlan}
      />

      <SimModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        conditions={conditions}
        hydrology={hydrology}
        flood={flood}
        weatherDays={weatherDays}
        weatherSource={weatherSource}
        weatherUpdatedAt={weatherUpdatedAt}
        elevationStatus={elevationStatus}
        elevationUpdatedAt={elevationUpdatedAt}
        selectedWeatherDayIdx={selectedWeatherDayIdx}
        selectedLabel={selectedPoint.label}
        selectedCoords={{ lat: selectedPoint.lat, lon: selectedPoint.lon }}
        route={route}
        plan={evacuationPlan}
        error={planError}
        isGenerating={isGenerating}
        onSelectScenario={handleSelectScenario}
        onSelectWeatherDay={handleSelectWeatherDay}
        onUpdateConditions={handleUpdateConditions}
        onGeneratePlan={handleGeneratePlan}
      />
    </main>
  );
}
