import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CACHED_WEATHER_FORECAST,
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
  getScenarioFloodResult,
  gridToLatLon,
  latLonToGrid,
} from './sim/hydrology';
import { findSafeEvacuationRoute } from './sim/routing';
import { ZaracayAmbientAudio } from './sim/ambientAudio';
import { CameraPresetId, TerrainViewport3D } from './components/TerrainViewport3D';
import { ActiveModalId, FloatingSimHud } from './components/FloatingSimHud';
import { EvacuationPlanData, SimModals } from './components/SimModals';
import {
  DriveFileItem,
  deleteDriveFile,
  getCachedDriveToken,
  initDriveAuth,
  listDriveFiles,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadTextReportToDrive,
} from './services/googleDrive';

type WeatherDayWithInamhi = WeatherDayForecast & {
  inamhi: ReturnType<typeof classifyInamhiLitoral>;
};

export default function App() {
  const terrain = useMemo(() => buildSantoDomingoTerrain(), []);

  const [conditions, setConditions] = useState<SimulationConditions>(
    SCENARIO_PRESETS.nino_moderado.conditions,
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('panoramica');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModalId>(null);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const audioRef = useRef<ZaracayAmbientAudio | null>(null);
  const cameraZoneRef = useRef<{ x: number; z: number }>({ x: 0, z: -0.5 });
  const latestAudioStateRef = useRef({ rain24hMm: conditions.rain24hMm, riverRiseM: 2.0 });

  const [weatherDays, setWeatherDays] = useState<WeatherDayWithInamhi[]>(() =>
    CACHED_WEATHER_FORECAST.map((d) => ({
      ...d,
      inamhi: classifyInamhiLitoral(d.precipitationMm),
    })),
  );
  const [weatherSource, setWeatherSource] = useState<'live' | 'cache'>('cache');
  const [selectedWeatherDayIdx, setSelectedWeatherDayIdx] = useState<number | null>(null);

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

  // Google Drive integration state (OAuth token remains strictly in-memory inside googleDrive.ts)
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveUserName, setDriveUserName] = useState<string | null>(null);
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveStatusMessage, setDriveStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user) => {
        setDriveConnected(true);
        setDriveUserName(user.displayName);
        setDriveUserEmail(user.email);
      },
      () => {
        setDriveConnected(false);
        setDriveUserName(null);
        setDriveUserEmail(null);
        setDriveFiles([]);
      },
    );
    return unsubscribe;
  }, []);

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
          days?: WeatherDayWithInamhi[];
        }) => {
          if (!active || !data.days || data.days.length === 0) return;
          setWeatherDays(data.days);
          setWeatherSource(data.source ?? 'cache');
        },
      )
      .catch(() => {
        // Keep pre-cached forecast silently
      });
    return () => {
      active = false;
    };
  }, []);

  const hydrology = useMemo(() => computeHydrologySummary(conditions), [conditions]);
  latestAudioStateRef.current = {
    rain24hMm: conditions.rain24hMm,
    riverRiseM: hydrology.riverRiseM,
  };

  useEffect(() => {
    audioRef.current?.update({
      rain24hMm: conditions.rain24hMm,
      riverRiseM: hydrology.riverRiseM,
      cameraPos: cameraZoneRef.current,
    });
  }, [conditions.rain24hMm, hydrology.riverRiseM]);

  const flood = useMemo(() => {
    const cacheKey =
      conditions.scenarioId !== 'inamhi_vivo' ? conditions.scenarioId : undefined;
    return getScenarioFloodResult(terrain, hydrology.riverRiseM, cacheKey);
  }, [terrain, conditions.scenarioId, hydrology.riverRiseM]);

  const route = useMemo(
    () =>
      findSafeEvacuationRoute(
        terrain,
        flood,
        selectedPoint.row,
        selectedPoint.col,
        SHELTERS,
      ),
    [terrain, flood, selectedPoint.row, selectedPoint.col],
  );

  const handleToggleSound = () => {
    const next = !soundEnabled;
    const actual = audioRef.current?.setEnabled(next) ?? false;
    setSoundEnabled(actual);
    if (actual) {
      audioRef.current?.update({
        rain24hMm: conditions.rain24hMm,
        riverRiseM: hydrology.riverRiseM,
        cameraPos: cameraZoneRef.current,
      });
    }
  };

  const handleSelectScenario = (id: Exclude<ScenarioId, 'inamhi_vivo'>) => {
    setConditions(SCENARIO_PRESETS[id].conditions);
    setSelectedWeatherDayIdx(null);
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleSelectWeatherDay = (dayIdx: number) => {
    const day = weatherDays[dayIdx];
    if (!day) return;
    setSelectedWeatherDayIdx(dayIdx);
    setConditions(
      buildConditionsFromWeatherDay(
        day.precipitationMm,
        day.soilMoisturePct,
        conditions.culvertBlockagePct,
        conditions.upstreamInflowPct,
      ),
    );
    setEvacuationPlan(null);
    setPlanError(null);
  };

  const handleUpdateConditions = (patch: Partial<SimulationConditions>) => {
    setConditions((prev) => ({ ...prev, ...patch }));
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
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleGeneratePlan = async () => {
    setActiveModal('plan');
    setIsGenerating(true);
    setPlanError(null);

    const scenarioLabel =
      conditions.scenarioId === 'inamhi_vivo'
        ? selectedWeatherDayIdx !== null
          ? `Pronóstico INAMHI (${weatherDays[selectedWeatherDayIdx]?.label})`
          : 'Condiciones Hidrometeorológicas Personalizadas'
        : SCENARIO_PRESETS[conditions.scenarioId].label;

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
          shelterName: route.targetShelter?.name ?? 'Punto seguro en cota alta',
          shelterAddress: route.targetShelter?.addressNote ?? 'Santo Domingo',
          distanceM: route.distanceM,
          walkMinutes: route.walkMinutes,
          streetsUsed: route.streetsUsed,
          upcomingSummary,
        }),
      });

      const payload = (await response.json()) as {
        plan?: EvacuationPlanData;
        error?: string;
      };

      if (!response.ok || !payload.plan) {
        throw new Error(payload.error || 'Error al generar el plan de evacuación.');
      }

      setEvacuationPlan(payload.plan);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : 'No se pudo generar el plan de evacuación.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefreshDriveFiles = async (tokenOverride?: string) => {
    const token = tokenOverride ?? getCachedDriveToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    setDriveLoading(true);
    setDriveError(null);
    try {
      const files = await listDriveFiles(token, 15);
      setDriveFiles(files);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'No se pudo cargar la lista de Google Drive.',
      );
    } finally {
      setDriveLoading(false);
    }
  };

  const handleSignInDrive = async () => {
    setDriveLoading(true);
    setDriveError(null);
    setDriveStatusMessage(null);
    try {
      const { user, accessToken } = await signInWithGoogleDrive();
      setDriveConnected(true);
      setDriveUserName(user.displayName);
      setDriveUserEmail(user.email);
      await handleRefreshDriveFiles(accessToken);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google Drive.',
      );
    } finally {
      setDriveLoading(false);
    }
  };

  const handleSignOutDrive = async () => {
    setDriveError(null);
    setDriveStatusMessage(null);
    await signOutGoogleDrive();
    setDriveConnected(false);
    setDriveUserName(null);
    setDriveUserEmail(null);
    setDriveFiles([]);
  };

  const handleSaveReportToDrive = async () => {
    const token = getCachedDriveToken();
    if (!token) {
      setActiveModal('drive');
      return;
    }
    setDriveUploading(true);
    setDriveError(null);
    setDriveStatusMessage(null);
    try {
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const fileName = `Reporte-Zaracay-Rio-Pove-${stamp}.txt`;
      const lines = [
        'GEMELO DIGITAL DEL BARRIO - BARRIO ZARACAY Y RÍO POVE (SANTO DOMINGO)',
        `Fecha de generación: ${new Date().toLocaleString('es-EC')}`,
        `Ubicación evaluada: ${selectedPoint.label} (${selectedPoint.lat.toFixed(5)}, ${selectedPoint.lon.toFixed(5)})`,
        `Alerta INAMHI: ${hydrology.inamhi.label} (${hydrology.inamhi.rangeLabel})`,
        `Lluvia 24h: ${conditions.rain24hMm} mm | Nivel Río Pove: +${hydrology.riverRiseM.toFixed(2)} m`,
        `Área anegada: ${flood.floodedPercent.toFixed(1)}% | Lámina máxima: ${flood.maxDepthM.toFixed(2)} m`,
        `Refugio asignado: ${route.targetShelter?.name ?? 'Cota alta'} (${route.distanceM} m, ${route.walkMinutes} min a pie)`,
        `Vías sugeridas: ${route.streetsUsed.join(' -> ')}`,
      ];
      if (evacuationPlan) {
        lines.push(
          '',
          `NIVEL DE URGENCIA: ${evacuationPlan.urgencyLevel}`,
          evacuationPlan.summary,
          '',
          'PASOS DE EVACUACIÓN:',
          ...evacuationPlan.steps.map((s, i) => `${i + 1}. ${s}`),
          '',
          `PRONÓSTICO PRÓXIMO: ${evacuationPlan.climateOutlook}`,
          `RECOMENDACIÓN CLAVE: ${evacuationPlan.safetyTip}`,
        );
      }
      const created = await uploadTextReportToDrive(token, fileName, lines.join('\n'));
      setDriveStatusMessage(`Guardado en Google Drive: ${created.name}`);
      await handleRefreshDriveFiles(token);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'No se pudo subir el reporte a Google Drive.',
      );
    } finally {
      setDriveUploading(false);
    }
  };

  const handleDeleteDriveFile = async (fileId: string) => {
    const token = getCachedDriveToken();
    if (!token) {
      setDriveConnected(false);
      return;
    }
    setDriveError(null);
    setDriveStatusMessage(null);
    try {
      await deleteDriveFile(token, fileId);
      setDriveFiles((prev) => prev.filter((f) => f.id !== fileId));
      setDriveStatusMessage('Archivo eliminado correctamente de Google Drive.');
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'No se pudo eliminar el archivo de Google Drive.',
      );
    }
  };

  return (
    <main
      id="simulador"
      data-scenario={conditions.scenarioId}
      data-river-rise={hydrology.riverRiseM.toFixed(2)}
      data-rain-mm={conditions.rain24hMm}
      data-camera-preset={cameraPreset}
      data-sound-enabled={soundEnabled ? 'true' : 'false'}
      className="relative w-screen h-screen overflow-hidden bg-slate-900 select-none"
    >
      <TerrainViewport3D
        terrain={terrain}
        flood={flood}
        riverRiseM={hydrology.riverRiseM}
        rain24hMm={conditions.rain24hMm}
        shelters={SHELTERS}
        selectedPoint={selectedPoint}
        route={route}
        onSelectCell={handleSelectCell}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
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

      <FloatingSimHud
        conditions={conditions}
        hydrology={hydrology}
        flood={flood}
        weatherDays={weatherDays}
        selectedWeatherDayIdx={selectedWeatherDayIdx}
        isDefaultPoint={isDefaultPoint}
        selectedPoint={selectedPoint}
        route={route}
        cameraPreset={cameraPreset}
        dockExpanded={dockExpanded}
        soundEnabled={soundEnabled}
        driveConnected={driveConnected}
        hasPlan={Boolean(evacuationPlan)}
        isGenerating={isGenerating}
        onToggleDock={() => setDockExpanded((v) => !v)}
        onToggleSound={handleToggleSound}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectScenario={handleSelectScenario}
        onSelectWeatherDay={handleSelectWeatherDay}
        onUpdateConditions={handleUpdateConditions}
        onResetDefaultPoint={handleResetDefaultPoint}
        onOpenModal={(m) => {
          setDriveStatusMessage(null);
          setActiveModal(m);
        }}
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
        selectedWeatherDayIdx={selectedWeatherDayIdx}
        selectedLabel={selectedPoint.label}
        selectedCoords={{ lat: selectedPoint.lat, lon: selectedPoint.lon }}
        route={route}
        plan={evacuationPlan}
        error={planError}
        isGenerating={isGenerating}
        driveConnected={driveConnected}
        driveUserName={driveUserName}
        driveUserEmail={driveUserEmail}
        driveFiles={driveFiles}
        driveLoading={driveLoading}
        driveUploading={driveUploading}
        driveError={driveError}
        driveStatusMessage={driveStatusMessage}
        onSelectScenario={handleSelectScenario}
        onSelectWeatherDay={handleSelectWeatherDay}
        onUpdateConditions={handleUpdateConditions}
        onGeneratePlan={handleGeneratePlan}
        onSignInDrive={handleSignInDrive}
        onSignOutDrive={handleSignOutDrive}
        onRefreshDriveFiles={() => void handleRefreshDriveFiles()}
        onSaveReportToDrive={() => void handleSaveReportToDrive()}
        onDeleteDriveFile={handleDeleteDriveFile}
        onOpenDriveModal={() => setActiveModal('drive')}
      />
    </main>
  );
}
