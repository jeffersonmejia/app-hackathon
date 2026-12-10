import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BellRing, CloudRain, ExternalLink, MapPin, RefreshCw, ShieldAlert, ShieldCheck, Waves } from 'lucide-react';
import {
  CACHED_WEATHER_FORECAST,
  SHELTERS,
  WeatherDayForecast,
  ZARACAY_DEFAULT_POINT,
} from '../data/santoDomingoData';
import { buildConditionsFromWeatherDay, classifyInamhiLitoral, computeHydrologySummary } from '../sim/inamhi';
import { buildSantoDomingoTerrain, estimateHydraulicGeometry, latLonToGrid, runBathtubFloodFill } from '../sim/hydrology';
import { findSafeEvacuationRoute } from '../sim/routing';

type ForecastDay = WeatherDayForecast & { inamhi?: ReturnType<typeof classifyInamhiLitoral> };
type ForecastPayload = { source?: 'live' | 'cache'; days?: ForecastDay[]; updatedAt?: string };

function assessForecast(day: ForecastDay | undefined) {
  if (!day) return { level: 'sin_datos' as const, title: 'Sin pronóstico disponible', color: 'slate' as const, message: 'Consulta las fuentes oficiales para revisar las condiciones actuales.' };
  const rain = day.precipitationMm;
  const probability = day.probabilityPct;
  const saturation = day.soilMoisturePct;
  const peakHourMm = Math.max(0, ...(day.hourlyPrecipitationMm ?? [0]));
  if (rain >= 70 || (rain >= 45 && probability >= 70 && saturation >= 80) || (rain >= 35 && saturation >= 90 && probability >= 70)) {
    return { level: 'alto' as const, title: 'Atención preventiva alta', color: 'rose' as const, message: 'El pronóstico combina lluvia intensa con alta probabilidad o suelo muy húmedo. Ten listo tu plan y mantente atento a las autoridades.' };
  }
  if (rain >= 30 || (rain >= 20 && probability >= 60 && saturation >= 75) || peakHourMm >= 15) {
    return { level: 'preparacion' as const, title: 'Prepárate', color: 'amber' as const, message: 'Señal preventiva del prototipo: organiza documentos, contactos y una ruta hacia terreno alto.' };
  }
  if (rain >= 10 || (rain >= 5 && probability >= 50) || (saturation >= 80 && rain >= 5)) {
    return { level: 'vigilancia' as const, title: 'Mantente atento', color: 'sky' as const, message: 'Revisa de nuevo el pronóstico y evita permanecer junto a ríos o quebradas si la lluvia aumenta.' };
  }
  return { level: 'normal' as const, title: 'Sin señal preventiva en este pronóstico', color: 'emerald' as const, message: 'Esto no garantiza que no exista peligro local. Atiende cambios del clima y avisos oficiales.' };
}

function formatTime(value: string | null | undefined) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' }).format(new Date(value));
}

export function WeatherMonitor({ onHome, onSimulator }: { onHome: () => void; onSimulator: () => void }) {
  const [terrain, setTerrain] = useState(() => buildSantoDomingoTerrain());
  const [forecast, setForecast] = useState<ForecastPayload>(() => ({
    source: 'cache',
    days: CACHED_WEATHER_FORECAST.map((d) => ({ ...d, inamhi: classifyInamhiLitoral(d.precipitationMm) })),
  }));
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(
    () => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const previousAlertRankRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/elevation', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('DEM no disponible')))
      .then((data: { rows?: number; cols?: number; elevations?: number[] }) => {
        if (!active || data.rows !== 24 || data.cols !== 24 || !Array.isArray(data.elevations) || data.elevations.length !== 576) return;
        if (data.elevations.some((value) => !Number.isFinite(value))) return;
        setTerrain(buildSantoDomingoTerrain(data as { rows: number; cols: number; elevations: number[] }));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    let timer = 0;
    const refresh = async () => {
      if (active) setIsRefreshing(true);
      try {
        const response = await fetch('/api/weather', { cache: 'no-store' });
        if (!response.ok) throw new Error('Pronóstico no disponible');
        const data = (await response.json()) as ForecastPayload;
        if (active && data.days?.length) {
          setForecast(data);
          setCheckedAt(new Date().toISOString());
          setRefreshError(false);
        }
      } catch {
        if (active) setRefreshError(true);
      } finally {
        if (active) setIsRefreshing(false);
      }
    };
    void refresh();
    timer = window.setInterval(() => void refresh(), 15 * 60 * 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibilityChange); };
  }, []);

  const day = forecast.days?.[0];
  const live = forecast.source === 'live' && Boolean(checkedAt) && Date.now() - new Date(checkedAt!).getTime() < 30 * 60 * 1000;
  const assessment = useMemo(() => live ? assessForecast(day) : assessForecast(undefined), [day, live]);
  const alertRank = assessment.level === 'alto' ? 3 : assessment.level === 'preparacion' ? 2 : 0;

  const sendBrowserAlert = (title: string, body: string) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const notification = new Notification(title, { body, tag: 'zaracay-preventive-alert' });
    notification.onclick = () => window.focus();
  };

  useEffect(() => {
    if (!live) {
      previousAlertRankRef.current = null;
      return;
    }
    const previousRank = previousAlertRankRef.current;
    if (previousRank !== null ? alertRank > previousRank : alertRank >= 2) {
      if (alertRank < 2 || notificationPermission !== 'granted') {
        previousAlertRankRef.current = alertRank;
        return;
      }
      sendBrowserAlert(
        `Zaracay · ${assessment.title}`,
        `${day?.precipitationMm ?? 0} mm de lluvia pronosticada. Abre el monitoreo para revisar las acciones y la ruta candidata.`,
      );
    }
    previousAlertRankRef.current = alertRank;
  }, [alertRank, assessment.title, day?.precipitationMm, live, notificationPermission]);

  const enableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted' && live && alertRank >= 2) {
        sendBrowserAlert(
          `Zaracay · ${assessment.title}`,
          `${day?.precipitationMm ?? 0} mm de lluvia pronosticada. Abre el monitoreo para revisar las acciones y la ruta candidata.`,
        );
      }
    } catch {
      setNotificationPermission('denied');
    }
  };
  const routePlan = useMemo(() => {
    if (!live || !day) return null;
    const geometry = estimateHydraulicGeometry(terrain);
    const conditions = buildConditionsFromWeatherDay(day.precipitationMm, day.soilMoisturePct, 25, 25, day.hourlyPrecipitationMm);
    const hydrology = computeHydrologySummary(conditions, geometry);
    const flood = runBathtubFloodFill(terrain, hydrology.riverRiseM);
    const start = latLonToGrid(ZARACAY_DEFAULT_POINT.lat, ZARACAY_DEFAULT_POINT.lon, terrain.bounds, terrain.rows, terrain.cols);
    const route = findSafeEvacuationRoute(terrain, flood, start.row, start.col, SHELTERS);
    return { route, hydrology };
  }, [day, live, terrain]);

  const earliestRainHour = useMemo(() => {
    const hours = day?.hourlyPrecipitationMm ?? [];
    const index = hours.findIndex((mm) => mm >= 5);
    if (index < 0) return null;
    const forecastTime = day?.hourlyForecastTimes?.[index];
    return forecastTime
      ? new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' }).format(new Date(forecastTime))
      : null;
  }, [day]);

  const colorClasses = {
    rose: 'border-rose-300 bg-rose-50 text-rose-950',
    amber: 'border-amber-300 bg-amber-50 text-amber-950',
    sky: 'border-sky-300 bg-sky-50 text-sky-950',
    emerald: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    slate: 'border-slate-300 bg-slate-50 text-slate-900',
  }[assessment.color];
  const shouldShowRoute = assessment.level === 'alto' || assessment.level === 'preparacion';
  const nextAction = assessment.level === 'alto'
    ? ['Prepara mochila, medicinas y documentos; mantén el teléfono cargado.', 'Identifica una salida hacia terreno alto y avisa a tu familia.', 'Si hay desborde, agua subiendo rápidamente o una orden oficial, aléjate del cauce y sigue a las autoridades; llama al 911 ante peligro inmediato.']
    : assessment.level === 'preparacion'
      ? ['Acuerda con tu familia dónde reunirse y cómo comunicarse.', 'Guarda documentos, agua, linterna y medicinas en un lugar accesible.', 'Revisa otra vez el pronóstico y las alertas oficiales; evacúa cuando lo indiquen las autoridades o si la zona presenta peligro inmediato.']
      : ['Mantén el teléfono cargado y revisa cambios del pronóstico.', 'No te acerques al cauce para observar una crecida.', 'Consulta el nivel oficial de alerta antes de decidir una evacuación.'];

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-[#071521] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-300 text-slate-950"><Waves className="h-5 w-5" /></div>
            <div><p className="font-display font-bold">Monitoreo preventivo</p><p className="text-xs text-slate-400">Río Pove · Santo Domingo</p></div>
          </div>
          <div className="flex gap-2">
            <button onClick={onHome} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"><ArrowLeft className="mr-1 inline h-4 w-4" /> Inicio</button>
            <button onClick={onSimulator} className="rounded-lg bg-cyan-300 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-200">Simulador 3D</button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-5 px-5 py-7 sm:px-8">
        <section className={`rounded-2xl border p-5 sm:p-7 ${colorClasses}`}>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex max-w-3xl gap-4">
              <div className="mt-1"><ShieldAlert className="h-8 w-8" /></div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold">{assessment.title}</h1>
                  {!live && <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold">SIN DATOS EN VIVO</span>}
                  {live && <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold">SEÑAL AUTOMÁTICA · PROTOTIPO</span>}
                </div>
                <p className="mt-2 leading-relaxed">{assessment.message}</p>
              </div>
            </div>
            <div className="min-w-44 rounded-xl bg-white/75 px-4 py-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Pronóstico próximo 24 h</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{live ? `${day?.precipitationMm ?? 0} mm` : 'No disponible'}</p>
              {live && <p className="text-xs">Probabilidad máx. {day?.probabilityPct ?? 0}%</p>}
            </div>
          </div>
        </section>

        {!live && <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>La app no pudo confirmar un pronóstico reciente.</strong> {refreshError ? 'Falló la consulta automática.' : 'Los datos de respaldo sirven solo para demostración.'} Por seguridad, no genera una alerta de riesgo con información guardada. Revisa <a className="font-bold underline" href="https://servicios.inamhi.gob.ec/alertas/" target="_blank" rel="noreferrer">las alertas oficiales del INAMHI</a>.
        </section>}

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Ventana de preparación</p><h2 className="mt-1 font-display text-xl font-bold">Qué hacer ahora</h2></div>
              <BellRing className="h-6 w-6 text-cyan-700" />
            </div>
            <ol className="mt-5 space-y-3">
              {nextAction.map((item, index) => <li key={item} className="flex gap-3 text-sm leading-relaxed"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold">{index + 1}</span><span>{item}</span></li>)}
            </ol>
            {live && shouldShowRoute && routePlan?.route.targetShelter && <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="flex items-center gap-2 text-sm font-bold"><MapPin className="h-4 w-4 text-cyan-700" /> Ruta candidata de preparación desde {ZARACAY_DEFAULT_POINT.name}</p>
              <p className="mt-2 text-sm">Hacia <strong>{routePlan.route.targetShelter.name}</strong> · {routePlan.route.distanceM} m · aprox. {routePlan.route.walkMinutes} min caminando.</p>
              <p className="mt-1 text-xs text-slate-600">Vías modeladas: {routePlan.route.streetsUsed.join(' → ') || 'Salida hacia terreno alto'}.</p>
              <p className="mt-3 text-xs font-semibold text-amber-900">Ruta ilustrativa del prototipo: no cruza el río y evita destinos cercanos a puentes mapeados. Confirma calle y destino con las autoridades; nunca cruces agua en movimiento.</p>
            </div>}
            {live && shouldShowRoute && routePlan && !routePlan.route.targetShelter && <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">No se encontró una ruta candidata sin cruzar el río o pasar por sitios demasiado próximos a puentes. No uses el modelo para improvisar un cruce; consulta al COE/GAD sobre una ruta oficial.</p>}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Pronóstico consultado</p><h2 className="mt-1 font-display text-xl font-bold">Próximos días</h2></div><CloudRain className="h-6 w-6 text-cyan-700" /></div>
            <div className="mt-4 space-y-2">
              {(live ? forecast.days ?? [] : []).map((item) => <div key={item.date} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-3 text-sm"><div><p className="font-semibold">{item.label}</p><p className="text-xs text-slate-500">Prob. lluvia {item.probabilityPct}% · humedad de suelo modelada {item.soilMoisturePct}%</p></div><p className="font-display text-lg font-extrabold">{item.precipitationMm} <span className="text-xs font-medium">mm</span></p></div>)}
              {!live && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No se muestran pronósticos guardados como si fueran actuales.</p>}
            </div>
            {live && <div className="mt-4 flex items-center gap-2 rounded-lg bg-cyan-50 px-3 py-2 text-xs text-cyan-950"><ShieldCheck className="h-4 w-4 shrink-0" />{earliestRainHour ? `Posible hora de lluvia ≥5 mm: alrededor de las ${earliestRainHour}.` : 'No aparece una hora con lluvia ≥5 mm en el perfil horario consultado.'}</div>}
          </section>
        </div>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
          <div><p className="font-semibold">{live ? 'Pronóstico actualizado desde Open-Meteo' : 'Pronóstico en espera de una consulta en vivo'}</p><p className="mt-1 text-xs text-slate-500">Consulta automática cada 15 minutos mientras esta pantalla está abierta. {checkedAt ? `Última consulta ${formatTime(checkedAt)}.` : 'Aún no se ha confirmado la consulta.'}</p></div>
          <div className="flex flex-wrap gap-2">
            {notificationPermission === 'default' && <button onClick={() => void enableBrowserAlerts()} className="rounded-lg border border-cyan-700 px-3 py-2 font-semibold text-cyan-900 hover:bg-cyan-50"><BellRing className="mr-1 inline h-4 w-4" /> Activar alarmas</button>}
            {notificationPermission === 'granted' && <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"><BellRing className="mr-1 inline h-4 w-4" /> Alarmas activadas</span>}
            {notificationPermission === 'denied' && <span className="self-center text-xs text-slate-500">Permiso bloqueado en el navegador</span>}
            {notificationPermission === 'unsupported' && <span className="self-center text-xs text-slate-500">Este navegador no admite alarmas web</span>}
            <button onClick={() => { setIsRefreshing(true); fetch('/api/weather', { cache: 'no-store' }).then(async (r) => { if (!r.ok) throw new Error(); const d = await r.json() as ForecastPayload; setForecast(d); setCheckedAt(new Date().toISOString()); setRefreshError(false); }).catch(() => setRefreshError(true)).finally(() => setIsRefreshing(false)); }} disabled={isRefreshing} className="rounded-lg border border-slate-300 px-3 py-2 font-semibold hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`mr-1 inline h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} /> Actualizar</button>
            <a href="https://servicios.inamhi.gob.ec/alertas/" target="_blank" rel="noreferrer" className="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white hover:bg-slate-700">Alertas INAMHI <ExternalLink className="ml-1 inline h-3.5 w-3.5" /></a>
          </div>
        </section>

        <p className="pb-5 text-xs leading-relaxed text-slate-500">La señal preventiva combina lluvia pronosticada, probabilidad, saturación modelada y máximos horarios con umbrales de demostración, no oficiales. Open-Meteo entrega un pronóstico modelado, no una observación local ni una alerta oficial. Las alarmas web requieren permiso, la pantalla abierta y el navegador activo; no son notificaciones push si cierras la app. Ante emergencia llama al ECU 911 y sigue únicamente las instrucciones de las autoridades.</p>
      </div>
    </main>
  );
}
